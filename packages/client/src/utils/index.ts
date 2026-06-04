import { TaskStatus, AlertLevel, AlertType, AlertStatus } from '../types';
import dayjs from 'dayjs';

export const getStatusLabel = (status: TaskStatus): string => {
  const statusMap: Record<TaskStatus, string> = {
    [TaskStatus.PENDING_SUBMIT]: '待提交',
    [TaskStatus.DATA_VALIDATION]: '数据校验',
    [TaskStatus.MODEL_INIT]: '模型初始化',
    [TaskStatus.ITERATING]: '迭代计算',
    [TaskStatus.ANALYSIS_DONE]: '分析完成',
    [TaskStatus.ERROR_ROLLBACK]: '异常回退',
    [TaskStatus.PAUSED]: '已暂停'
  };
  return statusMap[status] || status;
};

export const getStatusDisplayName = getStatusLabel;

export const getStatusColor = (status: TaskStatus): string => {
  const statusMap: Record<TaskStatus, string> = {
    [TaskStatus.PENDING_SUBMIT]: 'default',
    [TaskStatus.DATA_VALIDATION]: 'processing',
    [TaskStatus.MODEL_INIT]: 'processing',
    [TaskStatus.ITERATING]: 'processing',
    [TaskStatus.ANALYSIS_DONE]: 'success',
    [TaskStatus.ERROR_ROLLBACK]: 'error',
    [TaskStatus.PAUSED]: 'warning'
  };
  return statusMap[status] || 'default';
};

export const getAlertLevelDisplayName = (level: AlertLevel): string => {
  const levelMap: Record<AlertLevel, string> = {
    [AlertLevel.LEVEL1]: '一级预警',
    [AlertLevel.LEVEL2]: '二级预警',
    [AlertLevel.LEVEL3]: '三级预警'
  };
  return levelMap[level] || level;
};

export const getAlertLevelColor = (level: AlertLevel): string => {
  const levelMap: Record<AlertLevel, string> = {
    [AlertLevel.LEVEL1]: 'warning',
    [AlertLevel.LEVEL2]: 'orange',
    [AlertLevel.LEVEL3]: 'error'
  };
  return levelMap[level] || 'default';
};

export const getAlertTypeDisplayName = (type: AlertType): string => {
  const typeMap: Record<AlertType, string> = {
    [AlertType.FREE_ENERGY]: '自由能超限',
    [AlertType.INSTABILITY]: '不稳定性预警',
    [AlertType.CME_PROBABILITY]: 'CME高概率'
  };
  return typeMap[type] || type;
};

export const getAlertStatusDisplayName = (status: AlertStatus): string => {
  const statusMap: Record<AlertStatus, string> = {
    [AlertStatus.PENDING]: '待复核',
    [AlertStatus.REVIEWED]: '已复核',
    [AlertStatus.APPROVED]: '已批准',
    [AlertStatus.REJECTED]: '已驳回'
  };
  return statusMap[status] || status;
};

export const getStormLevelDisplayName = (level: string): string => {
  const levelMap: Record<string, string> = {
    MINOR: '轻微',
    MODERATE: '中等',
    STRONG: '强烈',
    SEVERE: '剧烈',
    EXTREME: '极端'
  };
  return levelMap[level] || level;
};

export const formatDateTime = (date: string | Date): string => {
  return dayjs(date).format('YYYY-MM-DD HH:mm:ss');
};

export const formatDate = (date: string | Date): string => {
  return dayjs(date).format('YYYY-MM-DD');
};

export const formatScientific = (num: number, decimals: number = 4): string => {
  if (num === 0) return '0';
  return num.toExponential(decimals);
};

export const formatPercentage = (num: number, decimals: number = 1): string => {
  return `${(num * 100).toFixed(decimals)}%`;
};

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
};

export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
};
