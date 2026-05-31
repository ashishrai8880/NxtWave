import { z } from 'zod';
import { TaskPriority, TaskStatus } from '../utils/constants.js';
import { futureDate, objectId, paginationQuery } from './common.validators.js';

export const taskIdParamSchema = z.object({
  params: z.object({ id: objectId })
});

export const createTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2, 'title is required'),
    description: z.string().trim().max(2000).optional(),
    priority: z.enum(Object.values(TaskPriority)).default(TaskPriority.MEDIUM),
    assignee: objectId,
    project: objectId.optional(),
    due_date: futureDate.optional()
  })
});

export const updateTaskSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      title: z.string().trim().min(2).optional(),
      description: z.string().trim().max(2000).optional(),
      priority: z.enum(Object.values(TaskPriority)).optional(),
      assignee: objectId.optional(),
      project: objectId.nullable().optional(),
      due_date: futureDate.nullable().optional()
    })
    .refine((body) => Object.keys(body).length > 0, 'at least one field is required')
});

export const updateStatusSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(Object.values(TaskStatus))
  })
});

export const listTasksSchema = z.object({
  query: paginationQuery.extend({
    status: z.enum(Object.values(TaskStatus)).optional(),
    priority: z.enum(Object.values(TaskPriority)).optional(),
    assignee: objectId.optional()
  })
});
