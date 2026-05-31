import { redis } from '../config/redis.js';
import { env } from '../config/env.js';

const taskListPrefix = 'task-list';

export function buildTaskListCacheKey({ organizationId, assigneeId, page, limit, status, priority }) {
  const normalized = {
    organizationId: organizationId.toString(),
    assigneeId: assigneeId.toString(),
    page,
    limit,
    status: status || 'ALL',
    priority: priority || 'ALL'
  };

  return `${taskListPrefix}:${Object.values(normalized).join(':')}`;
}

export async function getCachedTaskList(key) {
  // const payload = await redis.get(key);
  // return payload ? JSON.parse(payload) : null;
  return null;
}

export async function cacheTaskList(key, value) {
  // await redis.set(key, JSON.stringify(value), 'EX', env.taskListCacheTtlSeconds);
}

export async function invalidateTaskListCache(organizationId, assigneeIds = []) {
  const uniqueAssignees = [...new Set(assigneeIds.filter(Boolean).map((id) => id.toString()))];
  // for (const assigneeId of uniqueAssignees) {
  //   let cursor = '0';
  //   do {
  //     const [nextCursor, keys] = await redis.scan(
  //       cursor,
  //       'MATCH',
  //       `${taskListPrefix}:${organizationId}:${assigneeId}:*`,
  //       'COUNT',
  //       100
  //     );
  //     cursor = nextCursor;
  //     if (keys.length) {
  //       await redis.del(keys);
  //     }
  //   } while (cursor !== '0');
  // }
}
