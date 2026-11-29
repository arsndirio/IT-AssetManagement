import { z } from 'zod';
import { WARRANTY_STATUSES } from '../domain/warranty';

const emptyToUndefined = (val: unknown) =>
  val === '' || val === null ? undefined : val;

const isoDateString = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid ISO date format');

export const REPORT_FORMATS = ['csv', 'xlsx', 'pdf'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

const reportFilterSchema = z.object({
  search: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum(['AVAILABLE', 'ASSIGNED', 'UNDER_MAINTENANCE', 'DAMAGED', 'LOST', 'RETIRED'])
      .optional()
  ),
  categoryId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('Invalid categoryId').optional()
  ),
  locationId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('Invalid locationId').optional()
  ),
  warrantyStatus: z.preprocess(
    emptyToUndefined,
    z.enum(WARRANTY_STATUSES).optional()
  ),
  purchaseDateFrom: z.preprocess(emptyToUndefined, isoDateString.optional()),
  purchaseDateTo: z.preprocess(emptyToUndefined, isoDateString.optional()),
});

export const reportQuerySchema = reportFilterSchema.extend({
  format: z.enum(REPORT_FORMATS, {
    required_error: 'Export format is required (csv, xlsx, pdf)',
    invalid_type_error: 'Export format must be one of: csv, xlsx, pdf',
  }),
});

export const reportPreviewQuerySchema = reportFilterSchema.extend({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(20)),
});

export type ReportQueryInput = z.infer<typeof reportQuerySchema>;
export type ReportPreviewQueryInput = z.infer<typeof reportPreviewQuerySchema>;
