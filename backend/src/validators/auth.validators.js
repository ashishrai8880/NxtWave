import { z } from 'zod';
import { objectId } from './common.validators.js';

export const registerSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, 'name must be at least 2 characters'),
      email: z.string().trim().email('email must be valid'),
      password: z.string().min(8, 'password must be at least 8 characters'),
      organizationName: z.string().trim().min(2).optional(),
      organizationId: objectId.optional()
    })
    .refine((body) => Boolean(body.organizationName) !== Boolean(body.organizationId), {
      message: 'provide either organizationName or organizationId'
    })
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('email must be valid'),
    password: z.string().min(1, 'password is required')
  })
});

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'refreshToken is required')
  })
});
