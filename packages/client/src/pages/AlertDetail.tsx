import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Row, Col, Descriptions, Tag, Button, Space, Form, Input, message, Steps, Divider, Statistic } from 'antd';
import { ArrowLeftOutlined, CheckCircleOutlined, CloseCircleOutlined, SendOutlined } from '@ant-design/icons';
import { alertApi } from '../services/api';
import { Alert, AlertStatus, AlertLevel } from '../types';

const { TextArea } = Input;

const AlertDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [alert, setAlert] = useState<Alert | null>(null);
  const [loading, setLoading] = useState(true);
  const [form] = Form.useForm();

  useEffect(() => {
    loadAlert();
  }, [id]);

  const loadAlert = async () => {
    try {
      const res = await alertApi.get(id!);
      setAlert(res.data);
    } finally {
      setLoading(false);
    }
  };

  const getLevelColor = (level: AlertLevel) => {
    switch (level) {
      case AlertLevel.LEVEL3: return 'red';
      case AlertLevel.LEVEL2: return 'orange';
      case AlertLevel.LEVEL1: return 'yellow';
      default: return 'default';
    }
  };

  const getStepIndex = () => {
    if (!alert) return 0;
    switch (alert.status) {
      case AlertStatus.PENDING: return 0;
      case AlertStatus.REVIEWED: return 1;
      case AlertStatus.APPROVED: return 2;
      case AlertStatus.REJECTED: return 2;
      default: return 0;
    }
  };

  const handleReview = async (values: any) => {
    try {
      await alertApi.review(id!, values);
      message.success('复核完成');
      loadAlert();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const handleApprove = async () => {
    try {
      await alertApi.approve(id!);
      message.success('审批通过，已推送至广播系统');
      loadAlert();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const handleReject = async (values: any) => {
    try {
      await alertApi.reject(id!, values);
      message.success('已驳回');
      loadAlert();
    } catch (e) {
      message.error('操作失败');
    }
  };

  if (loading) return <div className="p-8">加载中...</div>;
  if (!alert) return <div className="p-8">预警不存在</div>;

  const getStormLevelText = (level: string) => {
    const map: Record<string, string> = {
      MINOR: '轻微 (G1)',
      MODERATE: '中等 (G2)',
      STRONG: '强烈 (G3)',
      SEVERE: '严重 (G4)',
      EXTREME: '极端 (G5)'
    };
    return map[level] || level;
  };

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/alerts')}>返回</Button>
          <h1 className="text-2xl font-bold">预警详情</h1>
          <Tag color={getLevelColor(alert.alertLevel)}>{alert.alertLevel}</Tag>
          <Tag>{alert.alertType}</Tag>
        </Space>
      </div>

      <Card className="mb-6">
        <Steps current={getStepIndex()} className="mb-6">
          <Steps.Step title="待复核" />
          <Steps.Step title="值班预报员复核" />
          <Steps.Step title="指挥中心审批" />
        </Steps>
      </Card>

      <Row gutter={[16, 16]} className="mb-6">
        <Col span={6}>
          <Card>
            <Statistic title="阈值" value={alert.threshold} valueStyle={{ color: '#fa8c16' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="当前值" value={alert.currentValue} valueStyle={{ color: alert.currentValue > alert.threshold ? '#ff4d4f' : '#52c41a' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="超出比例" value={((alert.currentValue - alert.threshold) / alert.threshold * 100).toFixed(1)} suffix="%" />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="状态" value={alert.status} />
          </Card>
        </Col>
      </Row>

      <Card title="预警基本信息" className="mb-6">
        <Descriptions column={2}>
          <Descriptions.Item label="预警编号">{alert._id}</Descriptions.Item>
          <Descriptions.Item label="关联任务">{alert.taskNo}</Descriptions.Item>
          <Descriptions.Item label="预警级别">{alert.alertLevel}</Descriptions.Item>
          <Descriptions.Item label="预警类型">{alert.alertType}</Descriptions.Item>
          <Descriptions.Item label="创建时间">{new Date(alert.createdAt).toLocaleString()}</Descriptions.Item>
          <Descriptions.Item label="更新时间">{new Date(alert.updatedAt).toLocaleString()}</Descriptions.Item>
        </Descriptions>
      </Card>

      {alert.geomagneticPrediction && (
        <Card title="地磁暴预测" className="mb-6">
          <Row gutter={16}>
            <Col span={6}>
              <Statistic title="Kp指数预测" value={alert.geomagneticPrediction.kpIndex} />
            </Col>
            <Col span={6}>
              <Statistic title="Dst指数预测" value={alert.geomagneticPrediction.dstIndex} />
            </Col>
            <Col span={6}>
              <Statistic title="极光电流" value={alert.geomagneticPrediction.auroralElectrojet} />
            </Col>
            <Col span={6}>
              <Statistic title="磁暴等级" value={getStormLevelText(alert.geomagneticPrediction.stormLevel)} />
            </Col>
          </Row>
          <Divider />
          <Descriptions column={2}>
            <Descriptions.Item label="预计到达时间">{alert.geomagneticPrediction.estimatedArrivalTime}</Descriptions.Item>
            <Descriptions.Item label="持续时间">{alert.geomagneticPrediction.durationHours} 小时</Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      {alert.satelliteAdvice && (
        <Card title="卫星轨道扰动建议" className="mb-6">
          <Descriptions column={2}>
            <Descriptions.Item label="轨道调整">{alert.satelliteAdvice.orbitAdjustment ? '需要调整' : '无需调整'}</Descriptions.Item>
            <Descriptions.Item label="通信模式">{alert.satelliteAdvice.communicationMode}</Descriptions.Item>
            <Descriptions.Item label="电源管理">{alert.satelliteAdvice.powerManagement}</Descriptions.Item>
            <Descriptions.Item label="附加措施">{alert.satelliteAdvice.additionalMeasures.join(', ')}</Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      {alert.status === AlertStatus.PENDING && (
        <Card title="值班预报员复核" className="mb-6">
          <Form form={form} layout="vertical" onFinish={handleReview}>
            <Form.Item name="comment" label="复核意见" rules={[{ required: true }]}>
              <TextArea rows={4} placeholder="请输入复核意见" />
            </Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" icon={<CheckCircleOutlined />}>复核通过</Button>
              <Button danger onClick={() => form.submit()} icon={<CloseCircleOutlined />}>驳回</Button>
            </Space>
          </Form>
        </Card>
      )}

      {alert.status === AlertStatus.REVIEWED && (
        <Card title="指挥中心审批" className="mb-6">
          <Descriptions column={1} className="mb-4">
            <Descriptions.Item label="复核人">{alert.reviewerName}</Descriptions.Item>
            <Descriptions.Item label="复核时间">{alert.reviewTime ? new Date(alert.reviewTime).toLocaleString() : '-'}</Descriptions.Item>
            <Descriptions.Item label="复核意见">{alert.reviewComment || '-'}</Descriptions.Item>
          </Descriptions>
          <Form form={form} layout="vertical" onFinish={handleReject}>
            <Form.Item name="reason" label="驳回原因（如驳回请填写）">
              <TextArea rows={3} placeholder="如驳回请填写原因" />
            </Form.Item>
            <Space>
              <Button type="primary" onClick={handleApprove} icon={<SendOutlined />}>批准并推送</Button>
              <Button danger htmlType="submit" icon={<CloseCircleOutlined />}>驳回</Button>
            </Space>
          </Form>
        </Card>
      )}

      {(alert.status === AlertStatus.APPROVED || alert.status === AlertStatus.REJECTED) && (
        <Card title="审批结果" className="mb-6">
          <Descriptions column={2}>
            <Descriptions.Item label="复核人">{alert.reviewerName}</Descriptions.Item>
            <Descriptions.Item label="复核时间">{alert.reviewTime ? new Date(alert.reviewTime).toLocaleString() : '-'}</Descriptions.Item>
            <Descriptions.Item label="审批人">{alert.approverName}</Descriptions.Item>
            <Descriptions.Item label="状态"><Tag color={alert.status === AlertStatus.APPROVED ? 'green' : 'red'}>{alert.status}</Tag></Descriptions.Item>
            <Descriptions.Item label="复核意见" span={2}>{alert.reviewComment || '-'}</Descriptions.Item>
          </Descriptions>
        </Card>
      )}
    </div>
  );
};

export default AlertDetail;
