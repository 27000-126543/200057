import React, { useState, useEffect } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Form, Input, message, Statistic, Row, Col, Alert } from 'antd';
import { TeamOutlined, PauseCircleOutlined, PlayCircleOutlined, UserOutlined, MailOutlined, WarningOutlined } from '@ant-design/icons';
import { dashboardApi } from '../services/api';
import { ResearchGroup } from '../types';

const ResearchGroups: React.FC = () => {
  const [groups, setGroups] = useState<ResearchGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    loadGroups();
  }, []);

  const loadGroups = async () => {
    setLoading(true);
    try {
      const res = await dashboardApi.getGroupStatuses();
      setGroups(res.data);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (values: any) => {
    try {
      await dashboardApi.createGroup(values);
      message.success('课题组创建成功');
      setModalVisible(false);
      form.resetFields();
      loadGroups();
    } catch (e: any) {
      message.error(e.response?.data?.error || '创建失败');
    }
  };

  const handleSuspend = async (name: string) => {
    Modal.confirm({
      title: '暂停课题组',
      content: '确定要暂停该课题组的所有新任务吗？',
      okText: '确认暂停',
      okType: 'danger',
      onOk: async () => {
        try {
          await dashboardApi.suspendGroup(name, '连续数值爆炸');
          message.success('课题组已暂停');
          loadGroups();
        } catch (e) {
          message.error('操作失败');
        }
      }
    });
  };

  const handleResume = async (name: string) => {
    try {
      await dashboardApi.resumeGroup(name);
      message.success('课题组已恢复');
      loadGroups();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const columns = [
    {
      title: '课题组名称',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      render: (v: string, record: ResearchGroup) => (
        <Space>
          <TeamOutlined />
          <span className="font-medium">{v}</span>
          {record.isSuspended && <Tag color="red">已暂停</Tag>}
          {record.numericalExplosionCount >= 3 && !record.isSuspended && (
            <Tag icon={<WarningOutlined />} color="orange">高风险</Tag>
          )}
        </Space>
      )
    },
    {
      title: '首席科学家',
      dataIndex: 'chiefScientist',
      key: 'chiefScientist',
      width: 150,
      render: (v: string) => v ? (
        <Space>
          <UserOutlined />
          {v}
        </Space>
      ) : '-'
    },
    {
      title: '联系邮箱',
      dataIndex: 'chiefScientistEmail',
      key: 'chiefScientistEmail',
      width: 200,
      render: (v: string) => v ? (
        <Space>
          <MailOutlined />
          {v}
        </Space>
      ) : '-'
    },
    {
      title: '总任务数',
      dataIndex: 'totalTasks',
      key: 'totalTasks',
      width: 100
    },
    {
      title: '完成任务数',
      dataIndex: 'completedTasks',
      key: 'completedTasks',
      width: 120
    },
    {
      title: '完成率',
      dataIndex: 'completionRate',
      key: 'completionRate',
      width: 120,
      render: (_: any, record: ResearchGroup) => {
        const rate = record.totalTasks > 0 ? (record.completedTasks / record.totalTasks * 100).toFixed(1) : 0;
        return <span>{rate}%</span>;
      }
    },
    {
      title: '数值爆炸次数',
      dataIndex: 'numericalExplosionCount',
      key: 'numericalExplosionCount',
      width: 150,
      render: (v: number) => (
        <Tag color={v >= 3 ? 'red' : v >= 1 ? 'orange' : 'green'}>
          {v} 次
        </Tag>
      )
    },
    {
      title: '状态',
      dataIndex: 'isSuspended',
      key: 'isSuspended',
      width: 100,
      render: (v: boolean) => (
        <Tag color={v ? 'red' : 'green'}>
          {v ? '已暂停' : '正常'}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_: any, record: ResearchGroup) => (
        <Space>
          {record.isSuspended ? (
            <Button size="small" type="primary" icon={<PlayCircleOutlined />} onClick={() => handleResume(record.name)}>
              恢复
            </Button>
          ) : (
            <Button size="small" danger icon={<PauseCircleOutlined />} onClick={() => handleSuspend(record.name)}>
              暂停
            </Button>
          )}
        </Space>
      )
    }
  ];

  const suspendedCount = groups.filter(g => g.isSuspended).length;
  const highRiskCount = groups.filter(g => g.numericalExplosionCount >= 3 && !g.isSuspended).length;
  const totalTasks = groups.reduce((sum, g) => sum + g.totalTasks, 0);
  const avgCompletionRate = groups.length > 0
    ? (groups.reduce((sum, g) => sum + (g.totalTasks > 0 ? g.completedTasks / g.totalTasks : 0), 0) / groups.length * 100).toFixed(1)
    : 0;

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">课题组管理</h1>
        <Button type="primary" onClick={() => setModalVisible(true)}>
          新建课题组
        </Button>
      </div>

      {highRiskCount > 0 && (
        <Alert
          message={`有 ${highRiskCount} 个课题组已连续三次出现数值爆炸，建议暂停其新任务`}
          type="warning"
          showIcon
          className="mb-6"
          action={
            <Button size="small" danger onClick={() => {}}>
              批量处理
            </Button>
          }
        />
      )}

      <Row gutter={[16, 16]} className="mb-6">
        <Col span={6}>
          <Card>
            <Statistic title="课题组总数" value={groups.length} prefix={<TeamOutlined />} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="已暂停课题组" value={suspendedCount} valueStyle={{ color: '#ff4d4f' }} prefix={<PauseCircleOutlined />} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="总任务数" value={totalTasks} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="平均完成率" value={avgCompletionRate} suffix="%" />
          </Card>
        </Col>
      </Row>

      <Card>
        <Table
          columns={columns}
          dataSource={groups}
          rowKey="name"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        title="新建课题组"
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item name="name" label="课题组名称" rules={[{ required: true }]}>
            <Input placeholder="请输入课题组名称" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} placeholder="请输入描述" />
          </Form.Item>
          <Form.Item name="chiefScientist" label="首席科学家">
            <Input placeholder="请输入首席科学家姓名" />
          </Form.Item>
          <Form.Item name="chiefScientistEmail" label="联系邮箱" rules={[{ type: 'email' }]}>
            <Input placeholder="请输入联系邮箱" />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">创建</Button>
              <Button onClick={() => setModalVisible(false)}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ResearchGroups;
