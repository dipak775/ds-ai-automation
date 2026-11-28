import { connectDB } from './config/db.js';
import { closeRedis, redisMode } from './config/redis.js';
import app from './app.js';

const port = process.env.PORT || 5000;

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

connectDB()
  .then(() => {
    const server = app.listen(port, () => {
      console.log(`Server running on port ${port} (rate-limit store: ${redisMode()})`);
    });

    const shutdown = () => {
      server.close(async () => {
        await closeRedis();
        process.exit(0);
      });
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  })
  .catch((error) => {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  });
