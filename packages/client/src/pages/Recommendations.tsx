import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Tag, Space, Input, Table, List, Progress, Descriptions, Divider } from 'antd';
import { ThunderboltOutlined, BulbOutlined, EyeOutlined, ClockCircleOutlined, LineChartOutlined } from '@ant-design/icons';
import { recommendationApi } from '../services/api';
import { Recommendation } from '../types';

const { Search } = Input;

const Recommendations: React.FC = () => {
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [bands, setBands] = useState<any[]>([]);
  const [activeRegionId, setActiveRegionId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    loadRecommendation();
    loadBands();
    generateHistory();
  }, [activeRegionId]);

  const loadRecommendation = async () => {
    setLoading(true);
    try {
      const res = await recommendationApi.get(activeRegionId || undefined);
      setRecommendation(res.data);
    } finally {
      setLoading(false);
    }
  };

  const loadBands = async () => {
    try {
      const res = await recommendationApi.getBands();
      setBands(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const generateHistory = () => {
    const data = [];
    for (let i = 30; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      data.push({
        date: date.toISOString().split('T')[0],
        sunspotNumber: Math.floor(80 + Math.random() * 120),
        flareActivity: Math.random(),
        recommendation: Math.floor(1 + Math.random() * 3)
      });
    }
    setHistory(data);
  };

  const getBandIcon = (band: string) => {
    if (band.includes('X-ray')) return <ThunderboltOutlined />;
    if (band.includes('UV') || band.includes('Ultraviolet')) return <EyeOutlined />;
    if (band.includes('Radio')) return <LineChartOutlined />;
    return <BulbOutlined />;
  };

  const historyColumns = [
    {
      title: '日期',
      dataIndex: 'date',
      key: 'date',
      width: 120
    },
    {
      title: '太阳黑子数',
      dataIndex: 'sunspotNumber',
      key: 'sunspotNumber',
      width: 120,
      render: (v: number) => <Statistic value={v} valueStyle={{ fontSize: '14px' }} />
    },
    {
      title: '耀斑活动水平',
      dataIndex: 'flareActivity',
      key: 'flareActivity',
      render: (v: number) => (
        <Progress percent={Math.round(v * 100)} size="small" status={v > 0.7 ? 'exception' : v > 0.4 ? 'active' : 'normal'} />
      )
    },
    {
      title: '推荐级别',
      dataIndex: 'recommendation',
      key: 'recommendation',
      render: (v: number) => (
        <Tag color={v === 3 ? 'red' : v === 2 ? 'orange' : 'green'}>
          Level {v}
        </Tag>
      )
    }
  ];

  if (loading) return <div className="p-8">加载中...</div>;

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">智能观测推荐</h1>
        <Search
          placeholder="输入活动区编号查询"
          allowClear
          style={{ width: 300 }}
          onSearch={value => setActiveRegionId(value)}
        />
      </div>

      {recommendation && (
        <Row gutter={[16, 16]} className="mb-6">
          <Col span={8}>
            <Card>
              <Statistic
                title="推荐置信度"
                value={recommendation.confidence * 100}
                precision={1}
                suffix="%"
                valueStyle={{ color: '#1890ff' }}
                prefix={<BulbOutlined />}
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card>
              <Statistic
                title="推荐成像频率"
                value={recommendation.imagingFrequency}
                suffix="帧/小时"
                valueStyle={{ color: '#52c41a' }}
                prefix={<ClockCircleOutlined />}
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card>
              <Statistic
                title="推荐观测波段数"
                value={recommendation.observationBands.length}
                valueStyle={{ color: '#722ed1' }}
                prefix={<EyeOutlined />}
              />
            </Card>
          </Col>
        </Row>
      )}

      <Card title="推荐观测波段" className="mb-6">
        <Row gutter={[16, 16]}>
          {recommendation?.observationBands.map((band, i) => (
            <Col span={8} key={i}>
              <Card hoverable className="h-full">
                <Space>
                  {getBandIcon(band)}
                  <span className="font-medium">{band}</span>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>

      <Card title="推荐理由" className="mb-6">
        <div className="bg-blue-50 p-4 rounded-lg">
          <p className="text-gray-700 leading-relaxed">{recommendation?.reasoning}</p>
        </div>
      </Card>

      <Card title="所有可用观测波段" className="mb-6">
        <List
          grid={{ gutter: 16, column: 4 }}
          dataSource={bands}
          renderItem={(band: any) => (
            <List.Item>
              <Card hoverable>
                <Space className="w-full justify-between">
                  <Space>
                    {getBandIcon(band.name)}
                    <span>{band.name}</span>
                  </Space>
                  <Tag color={band.recommended ? 'green' : 'default'}>
                    {band.recommended ? '推荐' : '可选'}
                  </Tag>
                </Space>
                <Divider />
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="波长范围">{band.wavelength}</Descriptions.Item>
                  <Descriptions.Item label="主要用途">{band.usage}</Descriptions.Item>
                </Descriptions>
              </Card>
            </List.Item>
          )}
        />
      </Card>

      <Card title="历史推荐记录（最近30天）">
        <Table
          columns={historyColumns}
          dataSource={history}
          rowKey="date"
          pagination={{ pageSize: 10 }}
          size="small"
        />
      </Card>
    </div>
  );
};

export default Recommendations;
