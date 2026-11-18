import { z } from 'zod';

export const createAssetSchema = z.object({
  name: z.string().min(1, 'Name/Model is required').max(100),
  serialNumber: z.string().min(1, 'Serial number is required'),
  assetTag: z.string().min(1, 'Asset tag is required'),
  status: z.enum(['AVAILABLE', 'ASSIGNED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED']),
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
  status: z.enum(['AVAILABLE', 'ASSIGNED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED']).optional(),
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

export const updateAssetStatusSchema = z.object({
  status: z.enum(['AVAILABLE', 'ASSIGNED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED']),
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

export const transferAssetSchema = z.object({
  newEmployeeId: z.string().uuid('Invalid employee ID'),
  reason: z.string().optional(),
});
