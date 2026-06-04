import React, { useState } from 'react';
import { Card, Form, Input, Select, DatePicker, Button, message, Row, Col, Tabs, Table, Tag } from 'antd';
import { DownloadOutlined, FileExcelOutlined, FileTextOutlined } from '@ant-design/icons';
import { reportApi } from '../services/api';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;
const { Option } = Select;
const { TabPane } = Tabs;

const ExportPage: React.FC = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [exportHistory, setExportHistory] = useState<any[]>([]);

  const handleExportMagneticField = async (values: any) => {
    setLoading(true);
    try {
      const params: any = {};
      if (values.activeRegionId) params.activeRegionId = values.activeRegionId;
      if (values.dateRange) {
        params.startDate = values.dateRange[0].format('YYYY-MM-DD');
        params.endDate = values.dateRange[1].format('YYYY-MM-DD');
      }
      const res = await reportApi.exportMagneticField(params);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `magnetic-field-data-${dayjs().format('YYYYMMDDHHmmss')}.csv`;
      a.click();
      message.success('磁场重构数据导出成功');
      addToHistory('磁场重构数据');
    } catch (e) {
      message.error('导出失败');
    } finally {
      setLoading(false);
    }
  };

  const handleExportAlerts = async (values: any) => {
    setLoading(true);
    try {
      const params: any = {};
      if (values.level) params.level = values.level;
      if (values.dateRange) {
        params.startDate = values.dateRange[0].format('YYYY-MM-DD');
        params.endDate = values.dateRange[1].format('YYYY-MM-DD');
      }
      const res = await reportApi.exportAlerts(params);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `alert-logs-${dayjs().format('YYYYMMDDHHmmss')}.csv`;
      a.click();
      message.success('预警日志导出成功');
      addToHistory('预警日志');
    } catch (e) {
      message.error('导出失败');
    } finally {
      setLoading(false);
    }
  };

  const addToHistory = (type: string) => {
    setExportHistory(prev => [{
      id: Date.now(),
      type,
      exportTime: new Date().toLocaleString(),
      status: 'success',
      filename: `${type}-${dayjs().format('YYYYMMDDHHmmss')}.csv`
    }, ...prev.slice(0, 9)]);
  };

  const historyColumns = [
    {
      title: '导出类型',
      dataIndex: 'type',
      key: 'type',
      render: (v: string) => (
        <Tag icon={<FileExcelOutlined />} color="blue">{v}</Tag>
      )
    },
    {
      title: '文件名',
      dataIndex: 'filename',
      key: 'filename'
    },
    {
      title: '导出时间',
      dataIndex: 'exportTime',
      key: 'exportTime'
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: () => <Tag color="green">成功</Tag>
    }
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">数据导出</h1>
      </div>

      <Card className="mb-6">
        <Tabs defaultActiveKey="magnetic">
          <TabPane tab="磁场重构数据导出" key="magnetic">
            <Form form={form} layout="vertical" onFinish={handleExportMagneticField}>
              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item name="activeRegionId" label="活动区编号">
                    <Input placeholder="例如: AR12345" />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="dateRange" label="日期范围">
                    <RangePicker style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="format" label="导出格式" initialValue="csv">
                    <Select>
                      <Option value="csv">CSV</Option>
                      <Option value="json">JSON</Option>
                      <Option value="fits">FITS</Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item>
                <Button type="primary" htmlType="submit" loading={loading} icon={<DownloadOutlined />}>
                  导出磁场重构数据
                </Button>
              </Form.Item>
            </Form>
          </TabPane>

          <TabPane tab="预警日志导出" key="alerts">
            <Form form={form} layout="vertical" onFinish={handleExportAlerts}>
              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item name="level" label="预警级别">
                    <Select placeholder="全部级别" allowClear>
                      <Option value="LEVEL1">LEVEL1</Option>
                      <Option value="LEVEL2">LEVEL2</Option>
                      <Option value="LEVEL3">LEVEL3</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="dateRange" label="日期范围">
                    <RangePicker style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="format" label="导出格式" initialValue="csv">
                    <Select>
                      <Option value="csv">CSV</Option>
                      <Option value="json">JSON</Option>
                      <Option value="excel">Excel</Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item>
                <Button type="primary" htmlType="submit" loading={loading} icon={<DownloadOutlined />}>
                  导出预警日志
                </Button>
              </Form.Item>
            </Form>
          </TabPane>
        </Tabs>
      </Card>

      <Card title="说明">
        <div className="bg-gray-50 p-4 rounded-lg">
          <h3 className="font-medium mb-2">
            <FileTextOutlined className="mr-2" />
            导出数据说明
          </h3>
          <ul className="list-disc list-inside text-gray-600 space-y-1">
            <li><strong>磁场重构数据</strong>: 包含活动区编号、观测日期、磁场强度、磁通量、自由能等参数</li>
            <li><strong>预警日志</strong>: 包含预警级别、预警类型、触发阈值、当前值、处理状态等信息</li>
            <li>导出文件默认保存在浏览器下载目录</li>
            <li>大数据量导出可能需要较长时间，请耐心等待</li>
          </ul>
        </div>
      </Card>

      {exportHistory.length > 0 && (
        <Card title="最近导出记录" className="mt-6">
          <Table
            columns={historyColumns}
            dataSource={exportHistory}
            rowKey="id"
            pagination={false}
            size="small"
          />
        </Card>
      )}
    </div>
  );
};

export default ExportPage;
