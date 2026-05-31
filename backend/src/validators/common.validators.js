import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'id must be a valid MongoDB ObjectId');

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10)
});

export const futureDate = z.coerce.date().refine((date) => date > new Date(), {
  message: 'due_date must be a future date'
});
