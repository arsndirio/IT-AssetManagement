import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { sendError } from '../utils/response';

export const validate = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return sendError(
        res,
        'VALIDATION_ERROR',
        'Invalid input data',
        400,
        result.error.flatten().fieldErrors
      );
    }

    // Replace req.body with parsed (and possibly transformed) data
    req.body = result.data;
    return next();
  };
};
