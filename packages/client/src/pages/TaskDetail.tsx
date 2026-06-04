import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Row, Col, Statistic, Progress, Steps, Button, Space, Descriptions, Tag, Table, Alert, Modal, message, Divider } from 'antd';
import { ArrowLeftOutlined, PauseCircleOutlined, PlayCircleOutlined, RollbackOutlined, FilePdfOutlined, CheckCircleOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { taskApi, alertApi, reportApi } from '../services/api';
import { SimulationTask, TaskStatus, Alert as AlertType } from '../types';
import { useSocket } from '../hooks/useSocket';
import { getStatusLabel, getStatusColor } from '../utils';

const TaskDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [task, setTask] = useState<SimulationTask | null>(null);
  const [alerts, setAlerts] = useState<AlertType[]>([]);
  const [loading, setLoading] = useState(true);
  const [energyHistory, setEnergyHistory] = useState<any[]>([]);
  const [progress, setProgress] = useState(0);

  useSocket({
    onTaskUpdate: (data: any) => {
      if (data.taskId === id) {
        setTask(data.task);
        setProgress(data.task.currentIteration / data.task.totalIterations * 100);
        if (data.energyValue) {
          setEnergyHistory(prev => [...prev.slice(-20), {
            iteration: data.task.currentIteration,
            freeEnergy: data.energyValue,
            threshold: data.task.freeEnergyThreshold
          }]);
        }
      }
    },
    onAlert: (data: any) => {
      message.warning(`新预警: ${data.alertLevel} - ${data.alertType}`);
      loadAlerts();
    }
  });

  useEffect(() => {
    loadTask();
    loadAlerts();
  }, [id]);

  const loadTask = async () => {
    try {
      const res = await taskApi.get(id!);
      setTask(res.data);
      setProgress(res.data.currentIteration / res.data.totalIterations * 100);
      const history = [];
      for (let i = 0; i <= res.data.currentIteration; i += Math.max(1, Math.floor(res.data.totalIterations / 20))) {
        history.push({
          iteration: i,
          freeEnergy: res.data.freeEnergy * (i / res.data.totalIterations),
          threshold: res.data.freeEnergyThreshold
        });
      }
      setEnergyHistory(history);
    } finally {
      setLoading(false);
    }
  };

  const loadAlerts = async () => {
    try {
      const res = await alertApi.getByTask(id!);
      setAlerts(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const handlePause = async () => {
    await taskApi.pause(id!);
    message.success('任务已暂停');
    loadTask();
  };

  const handleResume = async () => {
    await taskApi.resume(id!);
    message.success('任务已恢复');
    loadTask();
  };

  const handleRollback = () => {
    Modal.confirm({
      title: '确认回退',
      content: '确定要将任务回退到数据校验阶段吗？',
      onOk: async () => {
        await taskApi.rollback(id!);
        message.success('任务已回退');
        loadTask();
      }
    });
  };

  const handleGenerateReport = async () => {
    try {
      const res = await reportApi.generate(id!);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `report-${task?.taskNo}.pdf`;
      a.click();
      message.success('报告已生成');
    } catch (e) {
      message.error('报告生成失败');
    }
  };

  const getStepIndex = (status: TaskStatus) => {
    const order = [TaskStatus.PENDING_SUBMIT, TaskStatus.DATA_VALIDATION, TaskStatus.MODEL_INIT, TaskStatus.ITERATING, TaskStatus.ANALYSIS_DONE];
    return order.indexOf(status);
  };

  if (loading) return <div className="p-8">加载中...</div>;
  if (!task) return <div className="p-8">任务不存在</div>;

  const alertColumns = [
    { title: '预警级别', dataIndex: 'alertLevel', key: 'alertLevel', render: (v: string) => <Tag color={v === 'LEVEL3' ? 'red' : v === 'LEVEL2' ? 'orange' : 'yellow'}>{v}</Tag> },
    { title: '预警类型', dataIndex: 'alertType', key: 'alertType' },
    { title: '阈值', dataIndex: 'threshold', key: 'threshold' },
    { title: '当前值', dataIndex: 'currentValue', key: 'currentValue' },
    { title: '状态', dataIndex: 'status', key: 'status', render: (v: string) => <Tag>{v}</Tag> },
    { title: '创建时间', dataIndex: 'createdAt', key: 'createdAt' }
  ];

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/tasks')}>返回</Button>
          <h1 className="text-2xl font-bold">{task.taskName}</h1>
          <Tag color={getStatusColor(task.status)}>{getStatusLabel(task.status)}</Tag>
        </Space>
        <Space>
          {task.status === TaskStatus.ITERATING && <Button icon={<PauseCircleOutlined />} onClick={handlePause}>暂停</Button>}
          {task.status === TaskStatus.PAUSED && <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleResume}>恢复</Button>}
          {task.status !== TaskStatus.ANALYSIS_DONE && <Button icon={<RollbackOutlined />} onClick={handleRollback}>回退</Button>}
          {task.status === TaskStatus.ANALYSIS_DONE && <Button type="primary" icon={<FilePdfOutlined />} onClick={handleGenerateReport}>生成报告</Button>}
        </Space>
      </div>

      <Card className="mb-6">
        <Steps current={getStepIndex(task.status)} className="mb-6">
          <Steps.Step title="待提交" icon={<ClockCircleOutlined />} />
          <Steps.Step title="数据校验" />
          <Steps.Step title="模型初始化" />
          <Steps.Step title="迭代计算" />
          <Steps.Step title="分析完成" icon={<CheckCircleOutlined />} />
        </Steps>
        <Progress percent={Math.round(progress)} status={task.status === TaskStatus.ERROR_ROLLBACK ? 'exception' : 'active'} />
      </Card>

      <Row gutter={[16, 16]} className="mb-6">
        <Col span={6}><Card><Statistic title="当前迭代" value={task.currentIteration} suffix={`/ ${task.totalIterations}`} /></Card></Col>
        <Col span={6}><Card><Statistic title="自由能" value={task.freeEnergy.toFixed(2)} precision={2} suffix="J" /></Card></Col>
        <Col span={6}><Card><Statistic title="CME概率" value={task.cmeProbability} precision={1} suffix="%" /></Card></Col>
        <Col span={6}><Card><Statistic title="不稳定性指数" value={task.instabilityIndex} precision={2} /></Card></Col>
      </Row>

      {task.freeEnergy > task.freeEnergyThreshold && (
        <Alert message="自由能已超过阈值" description={`当前值: ${task.freeEnergy.toFixed(2)} J, 阈值: ${task.freeEnergyThreshold} J`} type="warning" showIcon className="mb-6" />
      )}

      <Row gutter={[16, 16]} className="mb-6">
        <Col span={12}>
          <Card title="自由能变化趋势">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={energyHistory}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="iteration" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="freeEnergy" stroke="#1890ff" fill="#1890ff" fillOpacity={0.3} />
                <Line type="monotone" dataKey="threshold" stroke="#ff4d4f" strokeDasharray="5 5" />
              </AreaChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col span={12}>
          <Card title="耀斑强度曲线">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={task.simulationResult?.flareIntensityCurve?.map((v, i) => ({ x: i, y: v })) || []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="x" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="y" stroke="#722ed1" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      <Card title="任务详情" className="mb-6">
        <Descriptions column={2}>
          <Descriptions.Item label="任务编号">{task.taskNo}</Descriptions.Item>
          <Descriptions.Item label="活动区编号">{task.activeRegionId}</Descriptions.Item>
          <Descriptions.Item label="课题组">{task.researchGroup}</Descriptions.Item>
          <Descriptions.Item label="创建者">{task.createdBy.username}</Descriptions.Item>
          <Descriptions.Item label="观测日期">{task.observationDate}</Descriptions.Item>
          <Descriptions.Item label="创建时间">{new Date(task.createdAt).toLocaleString()}</Descriptions.Item>
          <Descriptions.Item label="自由能阈值">{task.freeEnergyThreshold} J</Descriptions.Item>
          <Descriptions.Item label="数值爆炸次数">{task.numericalExplosionCount}</Descriptions.Item>
          <Descriptions.Item label="是否已发布">{task.isPublished ? '是' : '否'}</Descriptions.Item>
          <Descriptions.Item label="耀斑强度">{task.flareIntensity}</Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="关联预警" className="mb-6">
        <Table columns={alertColumns} dataSource={alerts} rowKey="_id" size="small" />
      </Card>

      <Card title="审批状态">
        {task.approvals.map((approval, i) => (
          <div key={i} className="mb-4">
            <Divider orientation="left">第{i + 1}级审批 - {approval.level}</Divider>
            <Descriptions column={3} size="small">
              <Descriptions.Item label="状态"><Tag color={approval.status === 'APPROVED' ? 'green' : approval.status === 'REJECTED' ? 'red' : 'orange'}>{approval.status}</Tag></Descriptions.Item>
              <Descriptions.Item label="审批人">{approval.approverName || '-'}</Descriptions.Item>
              <Descriptions.Item label="审批时间">{approval.approvedAt ? new Date(approval.approvedAt).toLocaleString() : '-'}</Descriptions.Item>
              <Descriptions.Item label="备注" span={3}>{approval.comments || '-'}</Descriptions.Item>
            </Descriptions>
          </div>
        ))}
      </Card>
    </div>
  );
};

export default TaskDetail;
