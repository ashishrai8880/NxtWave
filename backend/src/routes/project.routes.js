import { Router } from 'express';
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject
} from '../controllers/project.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { Roles } from '../utils/constants.js';
import {
  createProjectSchema,
  projectIdParamSchema,
  updateProjectSchema
} from '../validators/project.validators.js';

export const projectRoutes = Router();

projectRoutes.use(authenticate);

projectRoutes.get('/', listProjects);
projectRoutes.get('/:id', validate(projectIdParamSchema), getProject);
projectRoutes.post('/', authorize(Roles.ADMIN, Roles.MANAGER), validate(createProjectSchema), createProject);
projectRoutes.patch('/:id', authorize(Roles.ADMIN, Roles.MANAGER), validate(updateProjectSchema), updateProject);
projectRoutes.delete('/:id', authorize(Roles.ADMIN, Roles.MANAGER), validate(projectIdParamSchema), deleteProject);
