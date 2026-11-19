import { z } from 'zod';

const nameSchema = z.string().min(1, 'Name is required').max(100, 'Name is too long');
const descriptionSchema = z.union([z.string().max(255), z.literal(''), z.null()]).optional().transform(val => val === '' || val === null ? undefined : val);

// Department
export const createDepartmentSchema = z.object({ name: nameSchema, description: descriptionSchema });
export const updateDepartmentSchema = z.object({
  name: nameSchema.optional(),
  description: descriptionSchema,
});

// Location
export const createLocationSchema = z.object({ name: nameSchema, address: descriptionSchema });
export const updateLocationSchema = z.object({
  name: nameSchema.optional(),
  address: descriptionSchema,
});

// Asset Category
export const createCategorySchema = z.object({ name: nameSchema, description: descriptionSchema });
export const updateCategorySchema = z.object({
  name: nameSchema.optional(),
  description: descriptionSchema,
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

// Brand
export const createBrandSchema = z.object({ name: nameSchema });
export const updateBrandSchema = z.object({
  name: nameSchema.optional(),
});

const vendorContactSchema = z
  .union([
    z.object({
      phone: z.string().trim().max(50).optional().default(''),
      email: z.union([z.string().trim().email('Email kontak tidak valid').max(120), z.literal('')]).optional().default(''),
    }),
    z.string().max(255),
    z.null(),
  ])
  .optional()
  .transform((val) => (val === '' || val === null ? undefined : val));

// Vendor
export const createVendorSchema = z.object({
  name: nameSchema,
  contactInfo: vendorContactSchema,
});
export const updateVendorSchema = z.object({
  name: nameSchema.optional(),
  contactInfo: vendorContactSchema,
});
