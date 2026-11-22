import { z } from 'zod';
import { AUDIT_ACTION_VALUES } from '../domain/audit-actions';

const emptyToUndefined = (val: unknown) =>
  val === '' || val === null ? undefined : val;

const isoDateString = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid ISO date format');

export const auditQuerySchema = z.object({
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
      .default(20)
  ),
  userId: z.preprocess(emptyToUndefined, z.string().uuid('Invalid userId').optional()),
  action: z.preprocess(emptyToUndefined, z.enum(AUDIT_ACTION_VALUES).optional()),
  resourceType: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).max(64).optional()
  ),
  resourceId: z.preprocess(emptyToUndefined, z.string().uuid('Invalid resourceId').optional()),
  dateFrom: z.preprocess(emptyToUndefined, isoDateString.optional()),
  dateTo: z.preprocess(emptyToUndefined, isoDateString.optional()),
  sortBy: z.preprocess(emptyToUndefined, z.enum(['createdAt']).default('createdAt')),
  sortOrder: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).default('desc')),
});

export type AuditQueryInput = z.infer<typeof auditQuerySchema>;
