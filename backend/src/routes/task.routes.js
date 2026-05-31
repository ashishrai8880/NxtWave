import { Router } from 'express';
import {
  createTask,
  deleteTask,
  getTask,
  getTaskAnalytics,
  listTasks,
  updateTask,
  updateTaskStatus
} from '../controllers/task.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { Roles } from '../utils/constants.js';
import {
  createTaskSchema,
  listTasksSchema,
  taskIdParamSchema,
  updateStatusSchema,
  updateTaskSchema
} from '../validators/task.validators.js';

export const taskRoutes = Router();

taskRoutes.use(authenticate);

taskRoutes.get('/', validate(listTasksSchema), listTasks);
taskRoutes.get('/analytics', authorize(Roles.ADMIN, Roles.MANAGER), getTaskAnalytics);
taskRoutes.get('/:id', validate(taskIdParamSchema), getTask);
taskRoutes.post('/', authorize(Roles.ADMIN, Roles.MANAGER), validate(createTaskSchema), createTask);
taskRoutes.patch('/:id', authorize(Roles.ADMIN, Roles.MANAGER), validate(updateTaskSchema), updateTask);
taskRoutes.patch('/:id/status', validate(updateStatusSchema), updateTaskStatus);
taskRoutes.delete('/:id', authorize(Roles.ADMIN, Roles.MANAGER), validate(taskIdParamSchema), deleteTask);
