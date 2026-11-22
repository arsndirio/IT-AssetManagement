import prisma from '../prisma/client';
import { AppError } from '../utils/app-error';
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from '../domain/audit-actions';
import { AuditContext, AuditDbClient, diffChanges, recordAudit } from './audit.service';

const makeMasterCrud = <T extends { id: string }>(
  getDelegate: (db: AuditDbClient) => any,
  resourceType: string
) => ({
  create: (data: any, auditCtx?: AuditContext) =>
    prisma.$transaction(async (tx) => {
      const created = (await getDelegate(tx).create({ data })) as T;
      await recordAudit(tx, {
        actorId: auditCtx?.actorId,
        action: AUDIT_ACTIONS.CREATE,
        resourceType,
        resourceId: created.id,
        newValues: created,
        ip: auditCtx?.ip,
        userAgent: auditCtx?.userAgent,
      });
      return created;
    }),

  update: (id: string, data: any, auditCtx?: AuditContext) =>
    prisma.$transaction(async (tx) => {
      const delegate = getDelegate(tx);
      const before = await delegate.findUnique({ where: { id } });
      if (!before) throw new AppError(404, 'NOT_FOUND', 'Data tidak ditemukan');

      const after = (await delegate.update({ where: { id }, data })) as T;
      const { oldValues, newValues } = diffChanges(before, after);
      await recordAudit(tx, {
        actorId: auditCtx?.actorId,
        action: AUDIT_ACTIONS.UPDATE,
        resourceType,
        resourceId: id,
        oldValues,
        newValues,
        ip: auditCtx?.ip,
        userAgent: auditCtx?.userAgent,
      });
      return after;
    }),

  remove: (id: string, auditCtx?: AuditContext) =>
    prisma.$transaction(async (tx) => {
      const delegate = getDelegate(tx);
      const before = await delegate.findUnique({ where: { id } });
      if (!before) throw new AppError(404, 'NOT_FOUND', 'Data tidak ditemukan');

      const deleted = await delegate.delete({ where: { id } });
      await recordAudit(tx, {
        actorId: auditCtx?.actorId,
        action: AUDIT_ACTIONS.DELETE,
        resourceType,
        resourceId: id,
        oldValues: before,
        ip: auditCtx?.ip,
        userAgent: auditCtx?.userAgent,
      });
      return deleted;
    }),
});

const departmentCrud = makeMasterCrud((db) => db.department, AUDIT_RESOURCE_TYPES.DEPARTMENT);
const locationCrud = makeMasterCrud((db) => db.location, AUDIT_RESOURCE_TYPES.LOCATION);
const categoryCrud = makeMasterCrud((db) => db.assetCategory, AUDIT_RESOURCE_TYPES.ASSET_CATEGORY);
const brandCrud = makeMasterCrud((db) => db.brand, AUDIT_RESOURCE_TYPES.BRAND);
const vendorCrud = makeMasterCrud((db) => db.vendor, AUDIT_RESOURCE_TYPES.VENDOR);

// --- DEPARTMENT ---
export const getDepartments = () => prisma.department.findMany({ orderBy: { name: 'asc' } });
export const createDepartment = (data: { name: string; description?: string }, auditCtx?: AuditContext) =>
  departmentCrud.create(data, auditCtx);
export const updateDepartment = (id: string, data: { name?: string; description?: string }, auditCtx?: AuditContext) =>
  departmentCrud.update(id, data, auditCtx);
export const deleteDepartment = (id: string, auditCtx?: AuditContext) =>
  departmentCrud.remove(id, auditCtx);

// --- LOCATION ---
export const getLocations = () => prisma.location.findMany({ orderBy: { name: 'asc' } });
export const createLocation = (data: { name: string; address?: string }, auditCtx?: AuditContext) =>
  locationCrud.create(data, auditCtx);
export const updateLocation = (id: string, data: { name?: string; address?: string }, auditCtx?: AuditContext) =>
  locationCrud.update(id, data, auditCtx);
export const deleteLocation = (id: string, auditCtx?: AuditContext) =>
  locationCrud.remove(id, auditCtx);

// --- ASSET CATEGORY ---
export const getCategories = () => prisma.assetCategory.findMany({ orderBy: { name: 'asc' } });
export const createCategory = (data: { name: string; description?: string }, auditCtx?: AuditContext) =>
  categoryCrud.create(data, auditCtx);
export const updateCategory = (id: string, data: { name?: string; description?: string }, auditCtx?: AuditContext) =>
  categoryCrud.update(id, data, auditCtx);
export const deleteCategory = (id: string, auditCtx?: AuditContext) =>
  categoryCrud.remove(id, auditCtx);

// --- BRAND ---
export const getBrands = () => prisma.brand.findMany({ orderBy: { name: 'asc' } });
export const createBrand = (data: { name: string }, auditCtx?: AuditContext) =>
  brandCrud.create(data, auditCtx);
export const updateBrand = (id: string, data: { name?: string }, auditCtx?: AuditContext) =>
  brandCrud.update(id, data, auditCtx);
export const deleteBrand = (id: string, auditCtx?: AuditContext) =>
  brandCrud.remove(id, auditCtx);

// --- VENDOR ---
export const getVendors = () => prisma.vendor.findMany({ orderBy: { name: 'asc' } });
export const createVendor = (data: { name: string; contactInfo?: any }, auditCtx?: AuditContext) =>
  vendorCrud.create(data, auditCtx);
export const updateVendor = (id: string, data: { name?: string; contactInfo?: any }, auditCtx?: AuditContext) =>
  vendorCrud.update(id, data, auditCtx);
export const deleteVendor = (id: string, auditCtx?: AuditContext) =>
  vendorCrud.remove(id, auditCtx);
