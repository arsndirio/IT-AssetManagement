import { z } from 'zod';

export const reportIssueSchema = z.object({
  assetId: z.string().uuid('Invalid asset ID'),
  description: z.string().min(1, 'Description is required').max(1000),
});
