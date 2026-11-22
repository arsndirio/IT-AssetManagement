import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { sendError } from '../utils/response';

const validateTarget = (target: 'body' | 'query', schema: ZodSchema, errorMessage: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      return sendError(
        res,
        'VALIDATION_ERROR',
        errorMessage,
        400,
        result.error.flatten().fieldErrors
      );
    }

    (req as any)[target] = result.data;
    return next();
  };
};

export const validate = (schema: ZodSchema) =>
  validateTarget('body', schema, 'Data input tidak valid');

export const validateQuery = (schema: ZodSchema) =>
  validateTarget('query', schema, 'Parameter query tidak valid');
