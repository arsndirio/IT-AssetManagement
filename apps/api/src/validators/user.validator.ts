import { z } from 'zod';

export const createUserSchema = z.object({
  email: z.string().email('Invalid email'),
  fullName: z.string().min(1, 'Full name is required'),
  password: z.string().min(6, 'Password min 6 chars'),
  roleId: z.string().uuid('Invalid role ID'),
  isActive: z.boolean().default(true),
});

export const updateUserSchema = z.object({
  email: z.string().email().optional(),
  fullName: z.string().min(1).optional(),
  roleId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(6, 'Password min 6 chars'),
});
