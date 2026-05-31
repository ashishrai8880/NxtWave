import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { allowedStatusTransitions, TaskStatus } from '../src/utils/constants.js';

describe('task status transitions', () => {
  it('allows the required forward workflow', () => {
    assert.ok(allowedStatusTransitions[TaskStatus.TODO].includes(TaskStatus.IN_PROGRESS));
    assert.ok(allowedStatusTransitions[TaskStatus.IN_PROGRESS].includes(TaskStatus.IN_REVIEW));
    assert.ok(allowedStatusTransitions[TaskStatus.IN_REVIEW].includes(TaskStatus.DONE));
  });

  it('allows BLOCKED only from active states and not from DONE', () => {
    assert.ok(allowedStatusTransitions[TaskStatus.TODO].includes(TaskStatus.BLOCKED));
    assert.ok(allowedStatusTransitions[TaskStatus.IN_PROGRESS].includes(TaskStatus.BLOCKED));
    assert.ok(allowedStatusTransitions[TaskStatus.IN_REVIEW].includes(TaskStatus.BLOCKED));
    assert.deepEqual(allowedStatusTransitions[TaskStatus.DONE], []);
  });
});
