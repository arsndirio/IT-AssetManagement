import { z } from 'zod';

export const createEmployeeSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  email: z.string().email('Invalid email address'),
  employeeCode: z.string().min(1, 'Employee code/NIK is required'),
  departmentId: z.string().uuid('Invalid department ID'),
  position: z.string().min(1, 'Position is required'),
  phone: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
});

export const updateEmployeeSchema = z.object({
  fullName: z.string().min(1, 'Full name is required').optional(),
  email: z.string().email('Invalid email address').optional(),
  employeeCode: z.string().min(1, 'Employee code/NIK is required').optional(),
  departmentId: z.string().uuid('Invalid department ID').optional(),
  position: z.string().min(1, 'Position is required').optional(),
  phone: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
});
