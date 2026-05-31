import { Router } from 'express';
import { deleteUser, listUsers, updateUserRole } from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { Roles } from '../utils/constants.js';
import { updateRoleSchema, userIdParamSchema } from '../validators/user.validators.js';

export const userRoutes = Router();

userRoutes.use(authenticate);

userRoutes.get('/', authorize(Roles.ADMIN, Roles.MANAGER), listUsers);
userRoutes.patch('/:id/role', authorize(Roles.ADMIN), validate(updateRoleSchema), updateUserRole);
userRoutes.delete('/:id', authorize(Roles.ADMIN), validate(userIdParamSchema), deleteUser);
