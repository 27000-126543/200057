import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Progress, Table, Tag, Statistic, Space, Button } from 'antd';
import {
  RiseOutlined,
  ThunderboltOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ArrowRightOutlined
} from '@ant-design/icons';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { useNavigate } from 'react-router-dom';
import { dashboardApi, taskApi, alertApi } from '../services/api';
import { TaskStatus, AlertLevel, AlertStatus } from '../types';
import { getStatusDisplayName, getStatusColor, getAlertLevelDisplayName, getAlertLevelColor, formatDateTime, formatPercentage } from '../utils';
import useSocket from '../hooks/useSocket';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  useSocket();

  const [stats, setStats] = useState<any>(null);
  const [trendData, setTrendData] = useState<any[]>([]);
  const [recentTasks, setRecentTasks] = useState<any[]>([]);
  const [activeAlerts, setActiveAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [statsRes, trendsRes, tasksRes, alertsRes] = await Promise.all([
        dashboardApi.getStats(),
        dashboardApi.getTrends(7),
        taskApi.list({ page: 1, limit: 5 }),
        alertApi.getActive()
      ]);

      setStats(statsRes.data);
      setTrendData(trendsRes.data);
      setRecentTasks(tasksRes.data.tasks || []);
      setActiveAlerts(alertsRes.data);
    } catch (error) {
      console.error('加载看板数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const taskColumns = [
    {
      title: '任务编号',
      dataIndex: 'taskNo',
      key: 'taskNo',
      render: (text: string, record: any) => (
        <a onClick={() => navigate(`/tasks/${record._id}`)}>{text}</a>
      )
    },
    {
      title: '任务名称',
      dataIndex: 'taskName',
      key: 'taskName',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: TaskStatus) => (
        <Tag color={getStatusColor(status)}>{getStatusDisplayName(status)}</Tag>
      )
    },
    {
      title: '进度',
      dataIndex: 'progress',
      key: 'progress',
      render: (_: any, record: any) => (
        <Progress
          percent={Math.round((record.currentIteration / record.totalIterations) * 100)}
          size="small"
          strokeColor="#1890ff"
        />
      )
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => formatDateTime(date)
    }
  ];

  const alertColumns = [
    {
      title: '预警级别',
      dataIndex: 'alertLevel',
      key: 'alertLevel',
      render: (level: AlertLevel) => (
        <Tag color={getAlertLevelColor(level)}>{getAlertLevelDisplayName(level)}</Tag>
      )
    },
    {
      title: '关联任务',
      dataIndex: 'taskNo',
      key: 'taskNo',
    },
    {
      title: '当前值',
      dataIndex: 'currentValue',
      key: 'currentValue',
    },
    {
      title: '阈值',
      dataIndex: 'threshold',
      key: 'threshold',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: AlertStatus) => {
        const statusMap: Record<AlertStatus, string> = {
          [AlertStatus.PENDING]: '待复核',
          [AlertStatus.REVIEWED]: '已复核',
          [AlertStatus.APPROVED]: '已批准',
          [AlertStatus.REJECTED]: '已驳回'
        };
        return statusMap[status] || status;
      }
    }
  ];

  return (
    <div>
      <div className="page-header">
        <Space align="center">
          <span className="page-title">性能看板</span>
          <Button type="link" onClick={loadDashboardData}>刷新数据</Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col span={6}>
          <div className="stat-card info">
            <Statistic
              title={<span style={{ color: 'rgba(255,255,255,0.9)' }}>今日任务总数</span>}
              value={stats?.totalTasks || 0}
              prefix={<ThunderboltOutlined />}
              valueStyle={{ color: '#fff' }}
            />
          </div>
        </Col>
        <Col span={6}>
          <div className="stat-card success">
            <Statistic
              title={<span style={{ color: 'rgba(255,255,255,0.9)' }}>模拟完成率</span>}
              value={formatPercentage(stats?.completionRate || 0)}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#fff' }}
            />
          </div>
        </Col>
        <Col span={6}>
          <div className="stat-card warning">
            <Statistic
              title={<span style={{ color: 'rgba(255,255,255,0.9)' }}>活动预警</span>}
              value={stats?.activeAlerts || 0}
              prefix={<RiseOutlined />}
              valueStyle={{ color: '#fff' }}
            />
          </div>
        </Col>
        <Col span={6}>
          <div className="stat-card">
            <Statistic
              title={<span style={{ color: 'rgba(255,255,255,0.9)' }}>预测准确度</span>}
              value={formatPercentage(stats?.predictionAccuracy || 0)}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: '#fff' }}
            />
          </div>
        </Col>

        <Col span={12}>
          <Card
            title="7天完成率趋势"
            extra={<Button type="link" onClick={() => navigate('/tasks')}>查看全部 <ArrowRightOutlined /></Button>}
          >
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="completionRate" stroke="#1890ff" strokeWidth={2} name="完成率" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col span={12}>
          <Card
            title="7天预警统计"
            extra={<Button type="link" onClick={() => navigate('/alerts')}>查看全部 <ArrowRightOutlined /></Button>}
          >
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="activeAlerts" fill="#faad14" name="预警数" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col span={24}>
          <Card
            title="最近任务"
            extra={<Button type="link" onClick={() => navigate('/tasks')}>查看全部 <ArrowRightOutlined /></Button>}
          >
            <Table
              columns={taskColumns}
              dataSource={recentTasks}
              rowKey="_id"
              pagination={false}
              loading={loading}
            />
          </Card>
        </Col>

        {activeAlerts.length > 0 && (
          <Col span={24}>
            <Card
              title="活动预警"
              style={{ borderLeft: '4px solid #ff4d4f' }}
              extra={<Button type="link" onClick={() => navigate('/alerts')}>查看全部 <ArrowRightOutlined /></Button>}
            >
              <Table
                columns={alertColumns}
                dataSource={activeAlerts}
                rowKey="_id"
                pagination={false}
              />
            </Card>
          </Col>
        )}
      </Row>
    </div>
  );
};

export default Dashboard;
