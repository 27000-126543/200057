import React, { useEffect, useState } from 'react';
import { Table, Button, Space, Tag, Input, Select, DatePicker, Card, message } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { taskApi, dashboardApi } from '../services/api';
import { TaskStatus } from '../types';
import { getStatusDisplayName, getStatusColor, formatDateTime, formatPercentage } from '../utils';
import useSocket from '../hooks/useSocket';

const { RangePicker } = DatePicker;

const TaskList: React.FC = () => {
  const navigate = useNavigate();
  useSocket();

  const [tasks, setTasks] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [researchGroups, setResearchGroups] = useState<any[]>([]);
  const [filters, setFilters] = useState({
    status: '',
    researchGroup: '',
    startDate: '',
    endDate: '',
    page: 1,
    pageSize: 20
  });

  useEffect(() => {
    loadTasks();
    loadResearchGroups();
  }, [filters]);

  const loadTasks = async () => {
    try {
      setLoading(true);
      const response = await taskApi.list(filters);
      setTasks(response.data.tasks || []);
      setTotal(response.data.total || 0);
    } catch (error) {
      message.error('加载任务列表失败');
    } finally {
      setLoading(false);
    }
  };

  const loadResearchGroups = async () => {
    try {
      const response = await dashboardApi.getResearchGroups();
      setResearchGroups(response.data || []);
    } catch (error) {
      console.error('加载课题组失败:', error);
    }
  };

  const columns = [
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
      title: '课题组',
      dataIndex: 'researchGroup',
      key: 'researchGroup',
    },
    {
      title: '活动区',
      dataIndex: 'activeRegionId',
      key: 'activeRegionId',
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
        <div style={{ minWidth: 100 }}>
          {formatPercentage(record.currentIteration / record.totalIterations)}
        </div>
      )
    },
    {
      title: '自由能',
      dataIndex: 'freeEnergy',
      key: 'freeEnergy',
      render: (value: number) => value ? value.toExponential(4) : '-'
    },
    {
      title: 'CME概率',
      dataIndex: 'cmeProbability',
      key: 'cmeProbability',
      render: (value: number) => value ? formatPercentage(value) : '-'
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => formatDateTime(date)
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => (
        <Space>
          <Button type="link" size="small" onClick={() => navigate(`/tasks/${record._id}`)}>
            查看
          </Button>
          {record.status === TaskStatus.ITERATING && (
            <Button type="link" size="small" danger onClick={() => pauseTask(record._id)}>
              暂停
            </Button>
          )}
          {record.status === TaskStatus.PAUSED && (
            <Button type="link" size="small" onClick={() => resumeTask(record._id)}>
              恢复
            </Button>
          )}
          {record.status === TaskStatus.ERROR_ROLLBACK && (
            <Button type="link" size="small" onClick={() => rollbackTask(record._id)}>
              回退
            </Button>
          )}
        </Space>
      )
    }
  ];

  const pauseTask = async (id: string) => {
    try {
      await taskApi.pause(id);
      message.success('任务已暂停');
      loadTasks();
    } catch (error: any) {
      message.error(error.response?.data?.error || '暂停失败');
    }
  };

  const resumeTask = async (id: string) => {
    try {
      await taskApi.resume(id);
      message.success('任务已恢复');
      loadTasks();
    } catch (error: any) {
      message.error(error.response?.data?.error || '恢复失败');
    }
  };

  const rollbackTask = async (id: string) => {
    try {
      await taskApi.rollback(id);
      message.success('任务已回退');
      loadTasks();
    } catch (error: any) {
      message.error(error.response?.data?.error || '回退失败');
    }
  };

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="page-title">模拟任务</span>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/tasks/create')}>
          新建任务
        </Button>
      </div>

      <Card>
        <Space style={{ marginBottom: 16 }} wrap>
          <Input
            placeholder="搜索任务名称或编号"
            prefix={<SearchOutlined />}
            style={{ width: 250 }}
            allowClear
          />
          <Select
            placeholder="选择状态"
            style={{ width: 150 }}
            allowClear
            value={filters.status || undefined}
            onChange={(value) => setFilters({ ...filters, status: value, page: 1 })}
          >
            {Object.values(TaskStatus).map(status => (
              <Select.Option key={status} value={status}>
                {getStatusDisplayName(status)}
              </Select.Option>
            ))}
          </Select>
          <Select
            placeholder="选择课题组"
            style={{ width: 180 }}
            allowClear
            value={filters.researchGroup || undefined}
            onChange={(value) => setFilters({ ...filters, researchGroup: value, page: 1 })}
          >
            {researchGroups.map((group: any) => (
              <Select.Option key={group.name} value={group.name} disabled={group.isSuspended}>
                {group.name} {group.isSuspended && '(已暂停)'}
              </Select.Option>
            ))}
          </Select>
          <RangePicker
            placeholder={['开始日期', '结束日期']}
            onChange={(_, dateStrings) => {
              setFilters({
                ...filters,
                startDate: dateStrings[0],
                endDate: dateStrings[1],
                page: 1
              });
            }}
          />
          <Button onClick={loadTasks}>搜索</Button>
        </Space>

        <Table
          columns={columns}
          dataSource={tasks}
          rowKey="_id"
          loading={loading}
          pagination={{
            current: filters.page,
            pageSize: filters.pageSize,
            total: total,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
            onChange: (page, pageSize) => setFilters({ ...filters, page, pageSize })
          }}
        />
      </Card>
    </div>
  );
};

export default TaskList;
