export const ROLES = {
  ADMIN: 'ADMIN',
  IT_STAFF: 'IT_STAFF',
  EMPLOYEE: 'EMPLOYEE',
} as const;

export type Role = typeof ROLES[keyof typeof ROLES];
