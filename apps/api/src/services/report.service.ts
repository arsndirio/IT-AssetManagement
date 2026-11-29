import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import prisma from '../prisma/client';
import { AppError } from '../utils/app-error';
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from '../domain/audit-actions';
import { buildWarrantyFilterWhere, deriveWarrantyStatus } from '../domain/warranty';
import { AuditContext, recordAudit } from './audit.service';
import {
  ReportFormat,
  ReportPreviewQueryInput,
  ReportQueryInput,
} from '../validators/report.validator';

export const MAX_EXPORT_ROWS = 10000;

export interface AssetExportRow {
  assetTag: string;
  serialNumber: string;
  model: string;
  category: string;
  brand: string;
  status: string;
  condition: string;
  location: string;
  holder: string;
  purchaseDate: string;
  purchasePrice: number | null;
  warrantyExpiry: string;
  warrantyStatus: string;
  vendor: string;
}

const REPORT_COLUMNS: Array<{
  key: keyof AssetExportRow;
  header: string;
  excelWidth: number;
  pdfWidth: number;
}> = [
  { key: 'assetTag',       header: 'Asset Tag',       excelWidth: 16, pdfWidth: 58 },
  { key: 'serialNumber',   header: 'Serial Number',   excelWidth: 18, pdfWidth: 62 },
  { key: 'model',          header: 'Model',           excelWidth: 26, pdfWidth: 88 },
  { key: 'category',       header: 'Category',        excelWidth: 16, pdfWidth: 52 },
  { key: 'brand',          header: 'Brand',           excelWidth: 14, pdfWidth: 44 },
  { key: 'status',         header: 'Status',          excelWidth: 18, pdfWidth: 62 },
  { key: 'condition',      header: 'Condition',       excelWidth: 12, pdfWidth: 44 },
  { key: 'location',       header: 'Location',        excelWidth: 20, pdfWidth: 66 },
  { key: 'holder',         header: 'Holder',          excelWidth: 20, pdfWidth: 58 },
  { key: 'purchaseDate',   header: 'Purchase Date',   excelWidth: 14, pdfWidth: 50 },
  { key: 'purchasePrice',  header: 'Purchase Price',  excelWidth: 16, pdfWidth: 54 },
  { key: 'warrantyExpiry', header: 'Warranty Expiry', excelWidth: 15, pdfWidth: 50 },
  { key: 'warrantyStatus', header: 'Warranty Status', excelWidth: 16, pdfWidth: 60 },
  { key: 'vendor',         header: 'Vendor',          excelWidth: 20, pdfWidth: 42 },
];

const formatIsoDate = (date?: Date | null): string =>
  date ? date.toISOString().slice(0, 10) : '';

const formatPriceText = (price: number | null): string => {
  if (price === null || Number.isNaN(price)) return '';
  return new Intl.NumberFormat('id-ID').format(price);
};

const buildAssetReportWhere = (
  query: Partial<ReportQueryInput>,
  now: Date
): Prisma.AssetWhereInput => {
  const where: Prisma.AssetWhereInput = { deletedAt: null };

  if (query.status) where.status = query.status;
  if (query.categoryId) where.categoryId = query.categoryId;
  if (query.locationId) where.locationId = query.locationId;
  if (query.warrantyStatus) {
    Object.assign(where, buildWarrantyFilterWhere(query.warrantyStatus, now));
  }

  if (query.search) {
    where.OR = [
      { model: { contains: query.search, mode: 'insensitive' } },
      { assetTag: { contains: query.search, mode: 'insensitive' } },
      { serialNumber: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  if (query.purchaseDateFrom || query.purchaseDateTo) {
    const dateFilter: Prisma.DateTimeNullableFilter = {};
    if (query.purchaseDateFrom) {
      dateFilter.gte = new Date(query.purchaseDateFrom);
    }
    if (query.purchaseDateTo) {
      const dateOnlyMatch = /^\d{4}-\d{2}-\d{2}$/.test(query.purchaseDateTo);
      dateFilter.lte = dateOnlyMatch
        ? new Date(`${query.purchaseDateTo}T23:59:59.999Z`)
        : new Date(query.purchaseDateTo);
    }
    where.purchaseDate = dateFilter;
  }

  return where;
};

const buildAssetWorkbook = (rows: AssetExportRow[]): ExcelJS.Workbook => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'IT Asset Management System';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Asset Inventory');
  sheet.columns = REPORT_COLUMNS.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.excelWidth,
  }));

  sheet.views = [{ state: 'frozen', ySplit: 1 }];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF009CCF' },
  };

  for (const row of rows) {
    sheet.addRow(row);
  }

  sheet.getColumn('purchasePrice').numFmt = '#,##0';
  return workbook;
};

const generateCsvBuffer = async (rows: AssetExportRow[]): Promise<Buffer> => {
  const workbook = buildAssetWorkbook(rows);
  const raw = await workbook.csv.writeBuffer();
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
};

const generateXlsxBuffer = async (rows: AssetExportRow[]): Promise<Buffer> => {
  const workbook = buildAssetWorkbook(rows);
  const raw = await workbook.xlsx.writeBuffer();
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
};

const generatePdfBuffer = async (
  rows: AssetExportRow[],
  filters: Record<string, unknown>
): Promise<Buffer> => {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 24,
      bufferPages: true,
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const startX = doc.page.margins.left;
    const totalTableWidth = REPORT_COLUMNS.reduce((sum, c) => sum + c.pdfWidth, 0);
    const maxY = doc.page.height - doc.page.margins.bottom;

    // Title block on first page
    doc.font('Helvetica-Bold').fontSize(14).fillColor('#111827')
      .text('Asset Inventory Report', startX, doc.y);
    doc.font('Helvetica').fontSize(8).fillColor('#4B5563')
      .text(
        `Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC  |  Total Rows: ${rows.length}  |  Filters: ${Object.keys(filters).length > 0 ? JSON.stringify(filters) : 'None'}`,
        startX,
        doc.y + 3
      );

    let y = doc.y + 10;

    const drawHeaderRow = (topY: number): number => {
      const headerHeight = 20;
      doc.save();
      doc.rect(startX, topY, totalTableWidth, headerHeight).fill('#009CCF');
      doc.font('Helvetica-Bold').fontSize(6.5).fillColor('#FFFFFF');
      let x = startX;
      for (const col of REPORT_COLUMNS) {
        doc.text(col.header, x + 3, topY + 6, {
          width: col.pdfWidth - 6,
          align: col.key === 'purchasePrice' ? 'right' : 'left',
          lineBreak: false,
          ellipsis: true,
        });
        x += col.pdfWidth;
      }
      doc.restore();
      return topY + headerHeight;
    };

    y = drawHeaderRow(y);

    if (rows.length === 0) {
      doc.font('Helvetica-Oblique').fontSize(9).fillColor('#6B7280')
        .text('No asset records match the selected filters.', startX, y + 12);
      doc.end();
      return;
    }

    rows.forEach((row, index) => {
      doc.font('Helvetica').fontSize(6.5);
      const cellValues = REPORT_COLUMNS.map((col) => {
        if (col.key === 'purchasePrice') return formatPriceText(row.purchasePrice);
        return String(row[col.key] ?? '');
      });

      let rowHeight = 16;
      REPORT_COLUMNS.forEach((col, i) => {
        const textH = doc.heightOfString(cellValues[i] || '-', {
          width: col.pdfWidth - 6,
        });
        if (textH + 8 > rowHeight) rowHeight = textH + 8;
      });

      if (y + rowHeight > maxY) {
        doc.addPage();
        y = drawHeaderRow(doc.page.margins.top);
      }

      if (index % 2 === 1) {
        doc.save();
        doc.rect(startX, y, totalTableWidth, rowHeight).fill('#F9FAFB');
        doc.restore();
      }

      doc.save();
      doc.strokeColor('#E5E7EB').lineWidth(0.5);
      doc.moveTo(startX, y + rowHeight).lineTo(startX + totalTableWidth, y + rowHeight).stroke();
      doc.restore();

      doc.font('Helvetica').fontSize(6.5).fillColor('#111827');
      let x = startX;
      REPORT_COLUMNS.forEach((col, i) => {
        doc.text(cellValues[i] || '', x + 3, y + 4, {
          width: col.pdfWidth - 6,
          align: col.key === 'purchasePrice' ? 'right' : 'left',
        });
        x += col.pdfWidth;
      });

      y += rowHeight;
    });

    doc.end();
  });
};

const MIME_BY_FORMAT: Record<ReportFormat, string> = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

const ASSET_REPORT_INCLUDE = {
  category: { select: { name: true } },
  brand: { select: { name: true } },
  location: { select: { name: true } },
  assignedTo: {
    select: {
      user: { select: { fullName: true } },
    },
  },
  vendor: { select: { name: true } },
} satisfies Prisma.AssetInclude;

type AssetWithReportRelations = Prisma.AssetGetPayload<{
  include: typeof ASSET_REPORT_INCLUDE;
}>;

const mapAssetToExportRow = (asset: AssetWithReportRelations, now: Date): AssetExportRow => ({
  assetTag: asset.assetTag,
  serialNumber: asset.serialNumber,
  model: asset.model,
  category: asset.category?.name || '',
  brand: asset.brand?.name || '',
  status: asset.status,
  condition: asset.condition,
  location: asset.location?.name || '',
  holder: asset.assignedTo?.user?.fullName || '',
  purchaseDate: formatIsoDate(asset.purchaseDate),
  purchasePrice:
    asset.purchasePrice !== null && asset.purchasePrice !== undefined
      ? Number(asset.purchasePrice)
      : null,
  warrantyExpiry: formatIsoDate(asset.warrantyExpiry),
  warrantyStatus: deriveWarrantyStatus(asset.warrantyExpiry, now),
  vendor: asset.vendor?.name || '',
});

export const previewAssetsReport = async (query: ReportPreviewQueryInput) => {
  const now = new Date();
  const where = buildAssetReportWhere(query, now);
  const page = query.page;
  const limit = query.limit;

  const [total, agg, assets] = await Promise.all([
    prisma.asset.count({ where }),
    prisma.asset.aggregate({
      where,
      _sum: { purchasePrice: true },
    }),
    prisma.asset.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { assetTag: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: ASSET_REPORT_INCLUDE,
    }),
  ]);

  const rows = assets.map((asset) => mapAssetToExportRow(asset, now));

  return {
    rows,
    columns: REPORT_COLUMNS.map((c) => ({ key: c.key, header: c.header })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      maxExportRows: MAX_EXPORT_ROWS,
      exceedsMaxExport: total > MAX_EXPORT_ROWS,
      totalPurchaseValue: Number(agg._sum.purchasePrice ?? 0),
    },
  };
};

export const exportAssetsReport = async (
  query: ReportQueryInput,
  auditCtx?: AuditContext
) => {
  const now = new Date();
  const where = buildAssetReportWhere(query, now);
  const totalCount = await prisma.asset.count({ where });

  if (totalCount > MAX_EXPORT_ROWS) {
    throw new AppError(
      400,
      'BAD_REQUEST',
      `Jumlah data (${totalCount}) melebihi batas maksimum export (${MAX_EXPORT_ROWS} baris). Silakan persempit filter Anda.`
    );
  }

  const assets = await prisma.asset.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { assetTag: 'asc' }],
    include: ASSET_REPORT_INCLUDE,
  });

  const rows: AssetExportRow[] = assets.map((asset) => mapAssetToExportRow(asset, now));

  const appliedFilters: Record<string, unknown> = {};
  if (query.search) appliedFilters.search = query.search;
  if (query.status) appliedFilters.status = query.status;
  if (query.categoryId) appliedFilters.categoryId = query.categoryId;
  if (query.locationId) appliedFilters.locationId = query.locationId;
  if (query.warrantyStatus) appliedFilters.warrantyStatus = query.warrantyStatus;
  if (query.purchaseDateFrom) appliedFilters.purchaseDateFrom = query.purchaseDateFrom;
  if (query.purchaseDateTo) appliedFilters.purchaseDateTo = query.purchaseDateTo;

  let buffer: Buffer;
  if (query.format === 'csv') {
    buffer = await generateCsvBuffer(rows);
  } else if (query.format === 'xlsx') {
    buffer = await generateXlsxBuffer(rows);
  } else {
    buffer = await generatePdfBuffer(rows, appliedFilters);
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `asset-inventory-${timestamp}.${query.format}`;

  await recordAudit(prisma, {
    actorId: auditCtx?.actorId,
    action: AUDIT_ACTIONS.EXPORT_REPORT,
    resourceType: AUDIT_RESOURCE_TYPES.REPORT,
    resourceId: null,
    newValues: {
      format: query.format,
      filters: appliedFilters,
      rowCount: rows.length,
      fileName,
    },
    ip: auditCtx?.ip,
    userAgent: auditCtx?.userAgent,
  });

  return {
    buffer,
    fileName,
    mimeType: MIME_BY_FORMAT[query.format],
    rowCount: rows.length,
  };
};
