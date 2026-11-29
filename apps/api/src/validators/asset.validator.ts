import { z } from 'zod';
import { WARRANTY_STATUSES } from '../domain/warranty';

const emptyToUndefined = (val: unknown) =>
  val === '' || val === null ? undefined : val;

export const ASSET_SORT_FIELDS = [
  'createdAt',
  'assetTag',
  'model',
  'purchaseDate',
  'purchasePrice',
  'warrantyExpiry',
  'status',
  'condition',
] as const;

export const assetQuerySchema = z.object({
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int('Page must be an integer').min(1, 'Page must be at least 1').default(1)
  ),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .int('Limit must be an integer')
      .min(1, 'Limit must be at least 1')
      .max(100, 'Limit must be at most 100')
      .default(10)
  ),
  search: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  status: z.preprocess(
    emptyToUndefined,
    z.enum(['AVAILABLE', 'ASSIGNED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED']).optional()
  ),
  categoryId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('Invalid category ID').optional()
  ),
  warrantyStatus: z.preprocess(
    emptyToUndefined,
    z.enum(WARRANTY_STATUSES).optional()
  ),
  sortBy: z.preprocess(emptyToUndefined, z.enum(ASSET_SORT_FIELDS).default('createdAt')),
  sortOrder: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).default('desc')),
});

export type AssetQueryInput = z.infer<typeof assetQuerySchema>;

const ASSET_CONDITION_ENUM = z.enum(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']);

const specificationsSchema = z
  .union([
    z.record(
      z.string().trim().min(1, 'Specification key must be non-empty').max(100),
      z.union([z.string().max(500), z.number(), z.boolean()])
    ),
    z.null(),
  ])
  .optional()
  .refine(
    (val) => !val || Object.keys(val).length <= 10,
    'Maximum 10 specification pairs allowed'
  )
  .refine(
    (val) => !val || Object.keys(val).every((k) => k.trim().length > 0),
    'Specification key must be non-empty'
  )
  .transform((val) => {
    if (!val) return null;
    const entries = Object.entries(val).map(([k, v]) => [k.trim(), v] as const);
    return entries.length === 0 ? null : Object.fromEntries(entries);
  });

const notesSchema = z
  .union([z.string().trim().max(2000, 'Notes maksimal 2000 karakter'), z.literal(''), z.null()])
  .optional()
  .transform((v) => (!v ? null : v));

export const createAssetSchema = z.object({
  name: z.string().min(1, 'Name/Model is required').max(100),
  serialNumber: z.string().min(1, 'Serial number is required'),
  assetTag: z
    .union([z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (typeof v !== 'string') return undefined;
      const trimmed = v.trim();
      return trimmed.length === 0 ? undefined : trimmed;
    }),
  condition: ASSET_CONDITION_ENUM,
  categoryId: z.string().uuid('Invalid category ID'),
  brandId: z.string().uuid('Invalid brand ID'),
  locationId: z.string().uuid('Invalid location ID'),
  vendorId: z.string().uuid('Invalid vendor ID').optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  purchaseDate: z.string().datetime().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  warrantyExpiry: z.string().datetime().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  purchaseCost: z.number().positive().optional().or(z.string().transform(v => v ? Number(v) : undefined)),
  specifications: specificationsSchema,
  notes: notesSchema,
});

export const updateAssetSchema = z.object({
  name: z.string().min(1, 'Name/Model is required').max(100).optional(),
  serialNumber: z.string().min(1, 'Serial number is required').optional(),
  condition: ASSET_CONDITION_ENUM.optional(),
  categoryId: z.string().uuid('Invalid category ID').optional(),
  brandId: z.string().uuid('Invalid brand ID').optional(),
  locationId: z.string().uuid('Invalid location ID').optional(),
  vendorId: z.string().uuid('Invalid vendor ID').nullable().optional().or(z.literal('')).transform(v => v === '' ? null : v),
  purchaseDate: z.string().datetime().nullable().optional().or(z.literal('')).transform(v => v === '' ? null : v),
  warrantyExpiry: z.string().datetime().nullable().optional().or(z.literal('')).transform(v => v === '' ? null : v),
  purchaseCost: z.number().positive().nullable().optional().or(z.string().transform(v => v ? Number(v) : null)),
  specifications: specificationsSchema,
  notes: notesSchema,
});

export const lifecycleReasonSchema = z.object({
  reason: z
    .string({ required_error: 'Alasan wajib diisi' })
    .trim()
    .min(5, 'Alasan minimal 5 karakter')
    .max(500, 'Alasan maksimal 500 karakter'),
});

export const assignAssetSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID'),
  notes: z.string().optional(),
});

export const returnAssetSchema = z.object({
  notes: z.string().optional(),
});

export const startMaintenanceSchema = z.object({
  vendorId: z.string().uuid('Invalid vendor ID').optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  technician: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  startDate: z.string().datetime(),
  notes: z.string().min(1, 'Notes are required'),
});

export const processPendingMaintenanceSchema = z.object({
  vendorId: z.string().uuid('Invalid vendor ID').optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  technician: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  startDate: z.string().datetime().optional(),
  notes: z.string().trim().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
});

export const completeMaintenanceSchema = z.object({
  endDate: z.string().datetime(),
  cost: z.number().nonnegative().optional().or(z.string().transform(v => v ? Number(v) : undefined)).or(z.null()),
  technician: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  notes: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  outcome: z.enum(['AVAILABLE', 'DAMAGED']).default('AVAILABLE'),
});

export const transferAssetSchema = z
  .object({
    toEmployeeId: z
      .string()
      .uuid('Invalid employee ID')
      .optional()
      .or(z.literal('').transform(() => undefined))
      .or(z.null().transform(() => undefined)),
    toLocationId: z
      .string()
      .uuid('Invalid location ID')
      .optional()
      .or(z.literal('').transform(() => undefined))
      .or(z.null().transform(() => undefined)),
    reason: z
      .string({ required_error: 'Alasan transfer wajib diisi' })
      .trim()
      .min(5, 'Alasan transfer minimal 5 karakter')
      .max(500, 'Alasan transfer maksimal 500 karakter'),
  })
  .refine((data) => Boolean(data.toEmployeeId || data.toLocationId), {
    message: 'Minimal salah satu tujuan (karyawan atau lokasi) harus diisi',
    path: ['toEmployeeId'],
  });
