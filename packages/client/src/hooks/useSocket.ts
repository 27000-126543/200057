import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAppStore } from '../store';
import { taskApi } from '../services/api';
import { message } from 'antd';

interface SocketCallbacks {
  onTaskUpdate?: (data: any) => void;
  onAlert?: (data: any) => void;
}

export const useSocket = (callbacks?: SocketCallbacks) => {
  const socketRef = useRef<Socket | null>(null);
  const { updateTask, addAlert, updateAlert, setActiveAlerts } = useAppStore();

  useEffect(() => {
    const socket = io('http://localhost:3001', {
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Socket connected:', socket.id);
    });

    socket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    socket.on('task:status:updated', async (data: { taskId: string; status: string }) => {
      try {
        const response = await taskApi.get(data.taskId);
        updateTask(response.data);
        if (callbacks?.onTaskUpdate) {
          callbacks.onTaskUpdate({ taskId: data.taskId, task: response.data });
        }
        message.info(`任务状态更新: ${data.status}`);
      } catch (error) {
        console.error('刷新任务数据失败:', error);
      }
    });

    socket.on('task:progress:updated', async (data: { taskId: string }) => {
      try {
        const response = await taskApi.get(data.taskId);
        updateTask(response.data);
        if (callbacks?.onTaskUpdate) {
          callbacks.onTaskUpdate({ taskId: data.taskId, task: response.data });
        }
      } catch (error) {
        console.error('刷新任务进度失败:', error);
      }
    });

    socket.on('alert:created', (alert: any) => {
      addAlert(alert);
      if (callbacks?.onAlert) {
        callbacks.onAlert(alert);
      }
      message.warning({
        content: `新预警: ${alert.alertLevel} - ${alert.alertType}`,
        duration: 5,
      });
    });

    socket.on('alert:reviewed', (alert: any) => {
      updateAlert(alert);
    });

    return () => {
      socket.disconnect();
    };
  }, [updateTask, addAlert, updateAlert, setActiveAlerts, callbacks]);

  return socketRef.current;
};

export default useSocket;
