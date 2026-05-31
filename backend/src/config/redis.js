import Redis from 'ioredis';
import { env } from './env.js';

// export const redis = new Redis(env.redisUrl, {
//   maxRetriesPerRequest: 2,
//   lazyConnect: true
// });
export const redis = {};

// redis.on('error', (error) => {
//   console.error('Redis error:', error.message);
// });

export async function connectRedis() {
  if (redis.status === 'wait') {
    await redis.connect();
  }
  console.log('Redis connected');
}
