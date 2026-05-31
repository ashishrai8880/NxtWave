import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import {
  buildTaskListCacheKey,
  cacheTaskList,
  getCachedTaskList,
  invalidateTaskListCache
} from '../services/cache.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { allowedStatusTransitions, Roles, TaskStatus } from '../utils/constants.js';

async function assertAssignableUser(userId, organizationId) {
  const user = await User.findOne({ _id: userId, organization: organizationId });
  if (!user) {
    throw new AppError(400, 'INVALID_ASSIGNEE', 'assignee must be a user in your organization');
  }
  return user;
}

async function assertProject(projectId, organizationId) {
  if (!projectId) return null;
  const project = await Project.findOne({ _id: projectId, organization: organizationId });
  if (!project) {
    throw new AppError(400, 'INVALID_PROJECT', 'project must belong to your organization');
  }
  return project;
}

function canSeeOrMutateTask(user, task) {
  if ([Roles.ADMIN, Roles.MANAGER].includes(user.role)) return true;
  return task.assignee.toString() === user.id;
}

export const createTask = asyncHandler(async (req, res) => {
  await assertAssignableUser(req.body.assignee, req.user.organization);
  await assertProject(req.body.project, req.user.organization);

  const task = await Task.create({
    ...req.body,
    organization: req.user.organization,
    createdBy: req.user.id,
    statusHistory: [{ from: null, to: TaskStatus.TODO, changedBy: req.user.id }]
  });

  await invalidateTaskListCache(req.user.organization, [task.assignee]);

  res.status(201).json({ data: task });
});

export const listTasks = asyncHandler(async (req, res) => {
  const { page, limit, status, priority } = req.query;
  const assignee = req.user.role === Roles.MEMBER ? req.user.id : req.query.assignee;

  const filter = { organization: req.user.organization };
  if (assignee) filter.assignee = assignee;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;

  const canUseAssigneeCache = Boolean(assignee);
  const cacheKey = canUseAssigneeCache
    ? buildTaskListCacheKey({
        organizationId: req.user.organization,
        assigneeId: assignee,
        page,
        limit,
        status,
        priority
      })
    : null;

  if (cacheKey) {
    const cached = await getCachedTaskList(cacheKey);
    if (cached) {
      return res.json({ ...cached, cache: 'HIT' });
    }
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Task.find(filter)
      .populate('assignee', 'name email role')
      .populate('project', 'name')
      .sort({ due_date: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter)
  ]);

  const payload = {
    data: items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };

  if (cacheKey) {
    await cacheTaskList(cacheKey, payload);
  }

  res.json({ ...payload, cache: cacheKey ? 'MISS' : 'BYPASS' });
});

export const getTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, organization: req.user.organization })
    .populate('assignee', 'name email role')
    .populate('project', 'name');

  if (!task || !canSeeOrMutateTask(req.user, task)) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }

  res.json({ data: task });
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, organization: req.user.organization });
  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }

  const oldAssignee = task.assignee;

  if (req.body.assignee) {
    await assertAssignableUser(req.body.assignee, req.user.organization);
  }
  if (req.body.project !== undefined) {
    await assertProject(req.body.project, req.user.organization);
  }

  Object.assign(task, req.body);
  await task.save();
  await invalidateTaskListCache(req.user.organization, [oldAssignee, task.assignee]);

  res.json({ data: task });
});

export const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, organization: req.user.organization });
  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }

  const isAssignee = task.assignee.toString() === req.user.id;
  const isTaskManager = [Roles.ADMIN, Roles.MANAGER].includes(req.user.role);
  if (!isAssignee && !isTaskManager) {
    throw new AppError(403, 'FORBIDDEN', 'Only the assignee or a manager can update task status');
  }

  const nextStatus = req.body.status;
  if (!allowedStatusTransitions[task.status].includes(nextStatus)) {
    throw new AppError(
      400,
      'INVALID_STATUS_TRANSITION',
      `Cannot transition task from ${task.status} to ${nextStatus}`
    );
  }

  const previousStatus = task.status;
  task.status = nextStatus;
  task.statusHistory.push({ from: previousStatus, to: nextStatus, changedBy: req.user.id });
  if (nextStatus === TaskStatus.DONE) {
    task.completedAt = new Date();
  }

  await task.save();
  await invalidateTaskListCache(req.user.organization, [task.assignee]);

  res.json({ data: task });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOneAndDelete({
    _id: req.params.id,
    organization: req.user.organization
  });

  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }

  await invalidateTaskListCache(req.user.organization, [task.assignee]);
  res.status(204).send();
});

export const getTaskAnalytics = asyncHandler(async (req, res) => {
  const [overdueCounts, completionStats] = await Promise.all([
    Task.aggregate([
      {
        $match: {
          organization: req.user.organization,
          due_date: { $lt: new Date() },
          status: { $ne: TaskStatus.DONE }
        }
      },
      { $group: { _id: '$assignee', overdueTasks: { $sum: 1 } } },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'assignee'
        }
      },
      { $unwind: '$assignee' },
      { $project: { _id: 0, userId: '$_id', name: '$assignee.name', overdueTasks: 1 } }
    ]),
    Task.aggregate([
      {
        $match: {
          organization: req.user.organization,
          status: TaskStatus.DONE,
          completedAt: { $ne: null }
        }
      },
      {
        $project: {
          assignee: 1,
          completionHours: {
            $divide: [{ $subtract: ['$completedAt', '$createdAt'] }, 1000 * 60 * 60]
          }
        }
      },
      { $group: { _id: '$assignee', avgCompletionHours: { $avg: '$completionHours' } } }
    ])
  ]);

  res.json({ data: { overdueCounts, completionStats } });
});
