import { AppError } from '../utils/AppError.js';

/**
 * Validates req.body (or specified target) against a Zod schema.
 */
export const validate =
  (schema, target = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'request',
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, details));
    }
    req[target] = result.data;
    return next();
  };
