import { app } from './app.js';
import { connectMongo } from './config/db.js';
import { env } from './config/env.js';
// import { connectRedis, redis } from './config/redis.js';

async function start() {
  await connectMongo();
  // await connectRedis();

  const server = app.listen(env.port, () => {
    console.log(`API listening on port ${env.port}`);
    console.log(`Swagger docs: http://localhost:${env.port}/api-docs`);
  });

  const shutdown = async () => {
    server.close(async () => {
      // await redis.quit();
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
