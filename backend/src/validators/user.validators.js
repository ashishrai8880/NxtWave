import { z } from 'zod';
import { Roles } from '../utils/constants.js';
import { objectId } from './common.validators.js';

export const userIdParamSchema = z.object({
  params: z.object({ id: objectId })
});

export const updateRoleSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    role: z.enum(Object.values(Roles), { message: 'role must be ADMIN, MANAGER, or MEMBER' })
  })
});
