import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

export const connectDatabase = async (): Promise<void> => {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/solar_weather';
    
    await mongoose.connect(mongoUri);
    console.log('✅ MongoDB 连接成功');
    
    mongoose.connection.on('error', (error) => {
      console.error('MongoDB 连接错误:', error);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB 连接断开');
    });
    
  } catch (error) {
    console.error('❌ MongoDB 连接失败:', error);
    process.exit(1);
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
  console.log('MongoDB 已断开连接');
};
