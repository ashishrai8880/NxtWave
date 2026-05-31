import { z } from 'zod';
import { objectId } from './common.validators.js';

export const projectIdParamSchema = z.object({
  params: z.object({ id: objectId })
});

export const createProjectSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'name must be at least 2 characters'),
    description: z.string().trim().max(1000).optional()
  })
});

export const updateProjectSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      name: z.string().trim().min(2).optional(),
      description: z.string().trim().max(1000).optional()
    })
    .refine((body) => Object.keys(body).length > 0, 'at least one field is required')
});
