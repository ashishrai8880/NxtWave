import mongoose from 'mongoose';
import { TaskPriority, TaskStatus } from '../utils/constants.js';

const statusHistorySchema = new mongoose.Schema(
  {
    from: { type: String, enum: Object.values(TaskStatus) },
    to: { type: String, enum: Object.values(TaskStatus), required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    priority: { type: String, enum: Object.values(TaskPriority), default: TaskPriority.MEDIUM },
    status: { type: String, enum: Object.values(TaskStatus), default: TaskStatus.TODO },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    due_date: { type: Date },
    completedAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    statusHistory: [statusHistorySchema]
  },
  { timestamps: true }
);

taskSchema.index({ organization: 1, assignee: 1, status: 1 });
taskSchema.index({ organization: 1, status: 1 });
taskSchema.index({ organization: 1, due_date: 1 });
taskSchema.index({ organization: 1, priority: 1 });

export const Task = mongoose.model('Task', taskSchema);
