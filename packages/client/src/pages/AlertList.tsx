import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Table, Tag, Space, Button, Select, DatePicker, Input, Row, Col, message, Badge } from 'antd';
import { BellOutlined, EyeOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { alertApi } from '../services/api';
import { Alert, AlertLevel, AlertStatus, AlertType } from '../types';
import { useSocket } from '../hooks/useSocket';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

const AlertList: React.FC = () => {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    level: undefined as AlertLevel | undefined,
    status: undefined as AlertStatus | undefined,
    type: undefined as AlertType | undefined,
    dateRange: undefined as [dayjs.Dayjs, dayjs.Dayjs] | undefined,
    taskNo: undefined as string | undefined
  });

  useSocket({
    onAlert: (data: any) => {
      message.warning(`新预警: ${data.alertLevel} - ${data.alertType}`);
      loadAlerts();
    }
  });

  useEffect(() => {
    loadAlerts();
  }, []);

  const loadAlerts = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filters.level) params.level = filters.level;
      if (filters.status) params.status = filters.status;
      if (filters.type) params.type = filters.type;
      if (filters.dateRange) {
        params.startDate = filters.dateRange[0].format('YYYY-MM-DD');
        params.endDate = filters.dateRange[1].format('YYYY-MM-DD');
      }
      if (filters.taskNo) params.taskNo = filters.taskNo;
      const res = await alertApi.getHistory(params);
      setAlerts(res.data);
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

  const getStatusColor = (status: AlertStatus) => {
    switch (status) {
      case AlertStatus.PENDING: return 'orange';
      case AlertStatus.REVIEWED: return 'blue';
      case AlertStatus.APPROVED: return 'green';
      case AlertStatus.REJECTED: return 'red';
      default: return 'default';
    }
  };

  const columns = [
    {
      title: '预警级别',
      dataIndex: 'alertLevel',
      key: 'alertLevel',
      width: 100,
      render: (v: AlertLevel) => <Tag color={getLevelColor(v)}>{v}</Tag>
    },
    {
      title: '预警类型',
      dataIndex: 'alertType',
      key: 'alertType',
      width: 150,
      render: (v: AlertType) => {
        const typeMap: Record<AlertType, string> = {
          [AlertType.FREE_ENERGY]: '自由能超限',
          [AlertType.INSTABILITY]: '不稳定性临界',
          [AlertType.CME_PROBABILITY]: 'CME高概率'
        };
        return typeMap[v] || v;
      }
    },
    {
      title: '任务编号',
      dataIndex: 'taskNo',
      key: 'taskNo',
      width: 120
    },
    {
      title: '阈值',
      dataIndex: 'threshold',
      key: 'threshold',
      width: 100,
      render: (v: number) => v.toExponential(2)
    },
    {
      title: '当前值',
      dataIndex: 'currentValue',
      key: 'currentValue',
      width: 100,
      render: (v: number) => v.toExponential(2)
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (v: AlertStatus) => <Tag color={getStatusColor(v)}>{v}</Tag>
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (v: string) => new Date(v).toLocaleString()
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_: any, record: Alert) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => navigate(`/alerts/${record._id}`)}>查看</Button>
          {record.status === AlertStatus.PENDING && (
            <>
              <Button size="small" type="primary" icon={<CheckCircleOutlined />} onClick={() => handleReview(record._id)}>复核</Button>
              <Button size="small" danger icon={<CloseCircleOutlined />} onClick={() => handleReject(record._id)}>驳回</Button>
            </>
          )}
        </Space>
      )
    }
  ];

  const handleReview = async (id: string) => {
    try {
      await alertApi.review(id, { comment: '已复核，数据正常' });
      message.success('复核通过');
      loadAlerts();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await alertApi.reject(id, { reason: '数据异常，驳回预警' });
      message.success('已驳回');
      loadAlerts();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const pendingCount = alerts.filter(a => a.status === AlertStatus.PENDING).length;

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <Space>
          <h1 className="text-2xl font-bold">预警管理</h1>
          <Badge count={pendingCount} offset={[5, 0]}>
            <Button type="primary" icon={<BellOutlined />} onClick={() => setFilters(f => ({ ...f, status: AlertStatus.PENDING }))}>
              待处理预警
            </Button>
          </Badge>
        </Space>
      </div>

      <Card className="mb-6">
        <Row gutter={[16, 16]} align="middle">
          <Col span={4}>
            <Select
              placeholder="预警级别"
              style={{ width: '100%' }}
              allowClear
              value={filters.level}
              onChange={v => setFilters(f => ({ ...f, level: v }))}
            >
              <Select.Option value={AlertLevel.LEVEL1}>LEVEL1</Select.Option>
              <Select.Option value={AlertLevel.LEVEL2}>LEVEL2</Select.Option>
              <Select.Option value={AlertLevel.LEVEL3}>LEVEL3</Select.Option>
            </Select>
          </Col>
          <Col span={4}>
            <Select
              placeholder="状态"
              style={{ width: '100%' }}
              allowClear
              value={filters.status}
              onChange={v => setFilters(f => ({ ...f, status: v }))}
            >
              <Select.Option value={AlertStatus.PENDING}>待处理</Select.Option>
              <Select.Option value={AlertStatus.REVIEWED}>已复核</Select.Option>
              <Select.Option value={AlertStatus.APPROVED}>已批准</Select.Option>
              <Select.Option value={AlertStatus.REJECTED}>已驳回</Select.Option>
            </Select>
          </Col>
          <Col span={4}>
            <Select
              placeholder="预警类型"
              style={{ width: '100%' }}
              allowClear
              value={filters.type}
              onChange={v => setFilters(f => ({ ...f, type: v }))}
            >
              <Select.Option value={AlertType.FREE_ENERGY}>自由能超限</Select.Option>
              <Select.Option value={AlertType.INSTABILITY}>不稳定性临界</Select.Option>
              <Select.Option value={AlertType.CME_PROBABILITY}>CME高概率</Select.Option>
            </Select>
          </Col>
          <Col span={6}>
            <RangePicker
              style={{ width: '100%' }}
              value={filters.dateRange}
              onChange={v => setFilters(f => ({ ...f, dateRange: v as any }))}
            />
          </Col>
          <Col span={4}>
            <Input
              placeholder="任务编号"
              value={filters.taskNo}
              onChange={e => setFilters(f => ({ ...f, taskNo: e.target.value }))}
            />
          </Col>
          <Col span={2}>
            <Button type="primary" onClick={loadAlerts}>搜索</Button>
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          columns={columns}
          dataSource={alerts}
          rowKey="_id"
          loading={loading}
          pagination={{ pageSize: 20 }}
        />
      </Card>
    </div>
  );
};

export default AlertList;
