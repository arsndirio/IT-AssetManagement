import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface InvariantViolation {
  code: string;
  assetId: string;
  assetTag?: string;
  details: string;
}

export interface InvariantReport {
  databaseName: string;
  counts: {
    activeAssets: number;
    softDeletedAssets: number;
    activeAssignments: number;
    inProgressMaintenance: number;
  };
  violations: {
    invariant1_assignedStatusMismatch: InvariantViolation[];
    invariant1_holderWithoutAssignedStatus: InvariantViolation[];
    invariant2_maintenanceStatusMismatch: InvariantViolation[];
    duplicateActiveAssignments: InvariantViolation[];
    duplicateInProgressMaintenance: InvariantViolation[];
    orphanActiveAssignments: InvariantViolation[];
    orphanInProgressMaintenance: InvariantViolation[];
    softDeletedWithActiveLinks: InvariantViolation[];
  };
  totalViolations: number;
}

export async function checkDatabaseInvariants(client: PrismaClient): Promise<InvariantReport> {
  const dbRows = await client.$queryRawUnsafe<Array<{ db: string }>>('SELECT current_database() AS db');
  const databaseName = dbRows?.[0]?.db || 'unknown';

  const [allAssets, activeAssignments, inProgressMaint] = await Promise.all([
    client.asset.findMany({
      select: {
        id: true,
        assetTag: true,
        status: true,
        assignedToId: true,
        deletedAt: true,
      },
    }),
    client.assetAssignment.findMany({
      where: { returnedDate: null },
      select: { id: true, assetId: true, employeeId: true },
    }),
    client.maintenanceRecord.findMany({
      where: { status: 'IN_PROGRESS' },
      select: { id: true, assetId: true },
    }),
  ]);

  const activeAssets = allAssets.filter((a) => a.deletedAt === null);
  const deletedAssets = allAssets.filter((a) => a.deletedAt !== null);
  const assetById = new Map(allAssets.map((a) => [a.id, a]));

  const assignmentsByAsset = new Map<string, typeof activeAssignments>();
  for (const asg of activeAssignments) {
    const list = assignmentsByAsset.get(asg.assetId) || [];
    list.push(asg);
    assignmentsByAsset.set(asg.assetId, list);
  }

  const maintByAsset = new Map<string, typeof inProgressMaint>();
  for (const m of inProgressMaint) {
    const list = maintByAsset.get(m.assetId) || [];
    list.push(m);
    maintByAsset.set(m.assetId, list);
  }

  const invariant1_assignedStatusMismatch: InvariantViolation[] = [];
  const invariant1_holderWithoutAssignedStatus: InvariantViolation[] = [];
  const invariant2_maintenanceStatusMismatch: InvariantViolation[] = [];
  const duplicateActiveAssignments: InvariantViolation[] = [];
  const duplicateInProgressMaintenance: InvariantViolation[] = [];
  const orphanActiveAssignments: InvariantViolation[] = [];
  const orphanInProgressMaintenance: InvariantViolation[] = [];
  const softDeletedWithActiveLinks: InvariantViolation[] = [];

  // Invariant 1 & 2 pada aset aktif
  for (const asset of activeAssets) {
    const assetAssigns = assignmentsByAsset.get(asset.id) || [];
    const assetMaints = maintByAsset.get(asset.id) || [];

    if (asset.status === 'ASSIGNED') {
      if (!asset.assignedToId || assetAssigns.length !== 1 || assetAssigns[0].employeeId !== asset.assignedToId) {
        invariant1_assignedStatusMismatch.push({
          code: 'INV1_ASSIGNED_MISMATCH',
          assetId: asset.id,
          assetTag: asset.assetTag,
          details: `status=ASSIGNED tetapi assignedToId=${asset.assignedToId}, activeAssignments=${assetAssigns.length}`,
        });
      }
    } else {
      if (asset.assignedToId !== null) {
        invariant1_holderWithoutAssignedStatus.push({
          code: 'INV1_HOLDER_NON_ASSIGNED',
          assetId: asset.id,
          assetTag: asset.assetTag,
          details: `status=${asset.status} tetapi assignedToId=${asset.assignedToId} (wajib null)`,
        });
      }
      if (assetAssigns.length > 0) {
        invariant1_assignedStatusMismatch.push({
          code: 'INV1_NON_ASSIGNED_WITH_ACTIVE_ASSIGNMENT',
          assetId: asset.id,
          assetTag: asset.assetTag,
          details: `status=${asset.status} tetapi masih memiliki ${assetAssigns.length} assignment aktif`,
        });
      }
    }

    if (asset.status === 'UNDER_MAINTENANCE') {
      if (assetMaints.length !== 1) {
        invariant2_maintenanceStatusMismatch.push({
          code: 'INV2_MAINTENANCE_COUNT_MISMATCH',
          assetId: asset.id,
          assetTag: asset.assetTag,
          details: `status=UNDER_MAINTENANCE tetapi IN_PROGRESS maintenance count=${assetMaints.length} (wajib 1)`,
        });
      }
    } else if (assetMaints.length > 0) {
      invariant2_maintenanceStatusMismatch.push({
        code: 'INV2_NON_MAINTENANCE_WITH_IN_PROGRESS',
        assetId: asset.id,
        assetTag: asset.assetTag,
        details: `status=${asset.status} tetapi masih memiliki ${assetMaints.length} maintenance IN_PROGRESS`,
      });
    }
  }

  // Soft-deleted assets tidak boleh punya holder, assignment aktif, atau maintenance IN_PROGRESS
  for (const asset of deletedAssets) {
    const assetAssigns = assignmentsByAsset.get(asset.id) || [];
    const assetMaints = maintByAsset.get(asset.id) || [];
    if (asset.assignedToId !== null || assetAssigns.length > 0 || assetMaints.length > 0) {
      softDeletedWithActiveLinks.push({
        code: 'SOFT_DELETED_ACTIVE_LINKS',
        assetId: asset.id,
        assetTag: asset.assetTag,
        details: `deletedAt terisi tetapi assignedToId=${asset.assignedToId}, activeAssignments=${assetAssigns.length}, inProgressMaint=${assetMaints.length}`,
      });
    }
  }

  // Duplicate active assignments per asset
  for (const [assetId, list] of assignmentsByAsset.entries()) {
    if (list.length > 1) {
      duplicateActiveAssignments.push({
        code: 'DUPLICATE_ACTIVE_ASSIGNMENT',
        assetId,
        assetTag: assetById.get(assetId)?.assetTag,
        details: `Terdapat ${list.length} assignment aktif (returnedDate=null) pada aset yang sama`,
      });
    }
  }

  // Duplicate IN_PROGRESS maintenance per asset
  for (const [assetId, list] of maintByAsset.entries()) {
    if (list.length > 1) {
      duplicateInProgressMaintenance.push({
        code: 'DUPLICATE_IN_PROGRESS_MAINTENANCE',
        assetId,
        assetTag: assetById.get(assetId)?.assetTag,
        details: `Terdapat ${list.length} maintenance IN_PROGRESS pada aset yang sama`,
      });
    }
  }

  // Orphan active assignments
  for (const asg of activeAssignments) {
    const asset = assetById.get(asg.assetId);
    if (!asset || asset.deletedAt !== null || asset.status !== 'ASSIGNED' || asset.assignedToId !== asg.employeeId) {
      orphanActiveAssignments.push({
        code: 'ORPHAN_ACTIVE_ASSIGNMENT',
        assetId: asg.assetId,
        assetTag: asset?.assetTag,
        details: `Assignment aktif ${asg.id} (employeeId=${asg.employeeId}) tidak sinkron dengan aset (status=${asset?.status ?? 'MISSING'}, deletedAt=${asset?.deletedAt ?? 'N/A'}, assignedToId=${asset?.assignedToId ?? 'NULL'})`,
      });
    }
  }

  // Orphan IN_PROGRESS maintenance
  for (const m of inProgressMaint) {
    const asset = assetById.get(m.assetId);
    if (!asset || asset.deletedAt !== null || asset.status !== 'UNDER_MAINTENANCE') {
      orphanInProgressMaintenance.push({
        code: 'ORPHAN_IN_PROGRESS_MAINTENANCE',
        assetId: m.assetId,
        assetTag: asset?.assetTag,
        details: `Maintenance IN_PROGRESS ${m.id} merujuk aset tidak valid/non-maintenance (status=${asset?.status ?? 'MISSING'}, deletedAt=${asset?.deletedAt ?? 'N/A'})`,
      });
    }
  }

  const totalViolations =
    invariant1_assignedStatusMismatch.length +
    invariant1_holderWithoutAssignedStatus.length +
    invariant2_maintenanceStatusMismatch.length +
    duplicateActiveAssignments.length +
    duplicateInProgressMaintenance.length +
    orphanActiveAssignments.length +
    orphanInProgressMaintenance.length +
    softDeletedWithActiveLinks.length;

  return {
    databaseName,
    counts: {
      activeAssets: activeAssets.length,
      softDeletedAssets: deletedAssets.length,
      activeAssignments: activeAssignments.length,
      inProgressMaintenance: inProgressMaint.length,
    },
    violations: {
      invariant1_assignedStatusMismatch,
      invariant1_holderWithoutAssignedStatus,
      invariant2_maintenanceStatusMismatch,
      duplicateActiveAssignments,
      duplicateInProgressMaintenance,
      orphanActiveAssignments,
      orphanInProgressMaintenance,
      softDeletedWithActiveLinks,
    },
    totalViolations,
  };
}

async function main() {
  await prisma.$connect();
  const report = await checkDatabaseInvariants(prisma);

  console.log('=== INVARIANT VERIFICATION REPORT ===');
  console.log(JSON.stringify(report, null, 2));

  if (report.totalViolations > 0) {
    console.error(`\n❌ Ditemukan ${report.totalViolations} pelanggaran invariant database!`);
    process.exit(1);
  }

  console.log('\n✅ Semua invariant database bersih (0 pelanggaran).');
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('❌ Gagal menjalankan verify-invariants:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
