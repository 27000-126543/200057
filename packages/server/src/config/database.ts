import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

export const connectDatabase = async (retries = 5): Promise<void> => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/solar_weather';

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await mongoose.connect(mongoUri);
      console.log('✅ MongoDB 连接成功');

      mongoose.connection.on('error', (error) => {
        console.error('MongoDB 连接错误:', error);
      });

      mongoose.connection.on('disconnected', () => {
        console.warn('⚠️  MongoDB 连接断开');
      });

      return;
    } catch (error) {
      console.error(`❌ MongoDB 连接失败 (尝试 ${attempt}/${retries}):`, error instanceof Error ? error.message : error);

      if (attempt < retries) {
        const delay = attempt * 2000;
        console.log(`   等待 ${delay / 1000} 秒后重试...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        console.error('');
        console.error('╔═══════════════════════════════════════════════════════════╗');
        console.error('║  MongoDB 连接失败，请检查：                                ║');
        console.error('║  1. MongoDB 服务是否已启动                                ║');
        console.error('║  2. 运行 ./check-env.sh 检查环境                          ║');
        console.error('║  3. 运行 docker compose up -d 启动容器                    ║');
        console.error('╚═══════════════════════════════════════════════════════════╝');
        process.exit(1);
      }
    }
  }
};

export const checkRedisConnection = async (): Promise<void> => {
  const redisHost = process.env.REDIS_HOST || 'localhost';
  const redisPort = parseInt(process.env.REDIS_PORT || '6379');

  try {
    const net = await import('net');
    return new Promise((resolve) => {
      const socket = new net.Socket();
      const timeout = 3000;

      socket.setTimeout(timeout);
      socket.on('connect', () => {
        console.log('✅ Redis 连接检测通过');
        socket.destroy();
        resolve();
      });
      socket.on('timeout', () => {
        console.warn('⚠️  Redis 连接超时，任务队列功能可能不可用');
        socket.destroy();
        resolve();
      });
      socket.on('error', () => {
        console.warn('⚠️  Redis 未运行，任务队列功能不可用');
        console.warn('   运行 docker compose up -d 启动 Redis');
        socket.destroy();
        resolve();
      });

      socket.connect(redisPort, redisHost);
    });
  } catch {
    console.warn('⚠️  Redis 检测跳过');
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
  console.log('MongoDB 已断开连接');
};
