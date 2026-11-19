import { z } from 'zod';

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
  sortBy: z.preprocess(emptyToUndefined, z.enum(ASSET_SORT_FIELDS).default('createdAt')),
  sortOrder: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).default('desc')),
});

export type AssetQueryInput = z.infer<typeof assetQuerySchema>;

export const createAssetSchema = z.object({
  name: z.string().min(1, 'Name/Model is required').max(100),
  serialNumber: z.string().min(1, 'Serial number is required'),
  assetTag: z.string().min(1, 'Asset tag is required'),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']).optional(),
  categoryId: z.string().uuid('Invalid category ID'),
  brandId: z.string().uuid('Invalid brand ID'),
  locationId: z.string().uuid('Invalid location ID'),
  vendorId: z.string().uuid('Invalid vendor ID').optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  purchaseDate: z.string().datetime().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  warrantyExpiry: z.string().datetime().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  purchaseCost: z.number().positive().optional().or(z.string().transform(v => v ? Number(v) : undefined)),
  notes: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
});

export const updateAssetSchema = z.object({
  name: z.string().min(1, 'Name/Model is required').max(100).optional(),
  serialNumber: z.string().min(1, 'Serial number is required').optional(),
  assetTag: z.string().min(1, 'Asset tag is required').optional(),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']).optional(),
  categoryId: z.string().uuid('Invalid category ID').optional(),
  brandId: z.string().uuid('Invalid brand ID').optional(),
  locationId: z.string().uuid('Invalid location ID').optional(),
  vendorId: z.string().uuid('Invalid vendor ID').optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  purchaseDate: z.string().datetime().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  warrantyExpiry: z.string().datetime().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  purchaseCost: z.number().positive().optional().or(z.string().transform(v => v ? Number(v) : undefined)),
  notes: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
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

export const completeMaintenanceSchema = z.object({
  endDate: z.string().datetime(),
  cost: z.number().nonnegative().optional().or(z.string().transform(v => v ? Number(v) : undefined)).or(z.null()),
  technician: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  notes: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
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
