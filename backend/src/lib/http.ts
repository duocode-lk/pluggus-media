import type { Request } from 'express';
import { z } from 'zod';

/** Validates req.query with a zod schema; a failure becomes a 400 with field messages. */
export const parseQuery = <T extends z.ZodType>(schema: T, req: Request): z.output<T> =>
  schema.parse(req.query);

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export interface Page<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}

export const paginate = <T>(data: T[], page: number, pageSize: number, total: number): Page<T> => ({
  data,
  page,
  pageSize,
  total,
});

/** A query-string value that is either missing/empty or one of the allowed values. */
export const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), z.enum(values).optional());
