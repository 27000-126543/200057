import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Form, Input, Select, Button, Upload, Space, message, Row, Col, Steps, DatePicker, InputNumber, Divider } from 'antd';
import { ArrowLeftOutlined, InboxOutlined } from '@ant-design/icons';
import type { UploadFile } from 'antd/es/upload/interface';
import { taskApi, recommendationApi, dashboardApi } from '../services/api';
import { Recommendation, ResearchGroup } from '../types';
import dayjs from 'dayjs';

const { Option } = Select;
const { TextArea } = Input;
const { Dragger } = Upload;

const CreateTask: React.FC = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [researchGroups, setResearchGroups] = useState<ResearchGroup[]>([]);
  const [magneticFile, setMagneticFile] = useState<UploadFile | null>(null);
  const [coronaFiles, setCoronaFiles] = useState<UploadFile[]>([]);
  const [taskId, setTaskId] = useState<string | null>(null);

  useEffect(() => {
    loadResearchGroups();
    loadRecommendation();
  }, []);

  const loadResearchGroups = async () => {
    try {
      const res = await dashboardApi.getGroupStatuses();
      setResearchGroups(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const loadRecommendation = async () => {
    try {
      const res = await recommendationApi.get();
      setRecommendation(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateTask = async (values: any) => {
    setLoading(true);
    try {
      const res = await taskApi.create({
        ...values,
        observationDate: values.observationDate.format('YYYY-MM-DD')
      });
      setTaskId(res.data._id);
      message.success('任务创建成功');
      setStep(1);
    } catch (e: any) {
      message.error(e.response?.data?.error || '创建失败');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadMagnetic = async (file: UploadFile) => {
    if (!taskId) return false;
    try {
      await taskApi.uploadMagneticField(taskId, file as any);
      setMagneticFile(file);
      message.success('磁场数据上传成功');
    } catch (e) {
      message.error('上传失败');
    }
    return false;
  };

  const handleUploadCorona = async (file: UploadFile) => {
    if (!taskId) return false;
    try {
      await taskApi.uploadCoronaImage(taskId, file as any);
      setCoronaFiles(prev => [...prev, file]);
      message.success('日冕图像上传成功');
    } catch (e) {
      message.error('上传失败');
    }
    return false;
  };

  const handleSubmit = async () => {
    if (!taskId) return;
    if (!magneticFile || coronaFiles.length === 0) {
      message.error('请上传磁场数据和至少一张日冕图像');
      return;
    }
    setLoading(true);
    try {
      await taskApi.submit(taskId);
      message.success('任务提交成功，开始模拟');
      navigate('/tasks');
    } catch (e: any) {
      message.error(e.response?.data?.error || '提交失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center">
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/tasks')} className="mr-4">返回</Button>
        <h1 className="text-2xl font-bold">创建模拟任务</h1>
      </div>

      <Card className="mb-6">
        <Steps current={step} className="mb-6">
          <Steps.Step title="基本信息" />
          <Steps.Step title="数据上传" />
          <Steps.Step title="提交任务" />
        </Steps>
      </Card>

      {step === 0 && (
        <Card title="任务基本信息">
          <Form form={form} layout="vertical" onFinish={handleCreateTask}>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="taskName" label="任务名称" rules={[{ required: true }]}>
                  <Input placeholder="请输入任务名称" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="activeRegionId" label="活动区编号" rules={[{ required: true }]}>
                  <Input placeholder="例如: AR12345" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="researchGroup" label="课题组" rules={[{ required: true }]}>
                  <Select placeholder="请选择课题组">
                    {researchGroups.map(g => (
                      <Option key={g.name} value={g.name} disabled={g.isSuspended}>
                        {g.name} {g.isSuspended && '(已暂停)'}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="observationDate" label="观测日期" rules={[{ required: true }]} initialValue={dayjs()}>
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="freeEnergyThreshold" label="自由能阈值 (J)" initialValue={1e32}>
                  <InputNumber style={{ width: '100%' }} step={1e30} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="totalIterations" label="总迭代次数" initialValue={1000}>
                  <InputNumber style={{ width: '100%' }} min={100} max={10000} />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item name="description" label="任务描述">
              <TextArea rows={4} placeholder="请输入任务描述" />
            </Form.Item>

            {recommendation && (
              <>
                <Divider orientation="left">智能推荐</Divider>
                <div className="bg-blue-50 p-4 rounded-lg mb-4">
                  <p className="mb-2"><strong>推荐观测波段：</strong>{recommendation.observationBands.join(', ')}</p>
                  <p className="mb-2"><strong>推荐成像频率：</strong>{recommendation.imagingFrequency} 帧/小时</p>
                  <p><strong>置信度：</strong>{(recommendation.confidence * 100).toFixed(1)}%</p>
                  <p className="text-gray-600 mt-2 text-sm">{recommendation.reasoning}</p>
                </div>
              </>
            )}

            <Form.Item>
              <Button type="primary" htmlType="submit" loading={loading}>下一步</Button>
            </Form.Item>
          </Form>
        </Card>
      )}

      {step === 1 && (
        <Card title="上传观测数据">
          <Row gutter={16}>
            <Col span={12}>
              <div className="mb-4">
                <h3 className="text-lg font-medium mb-2">太阳磁场观测数据</h3>
                <Dragger beforeUpload={handleUploadMagnetic} accept=".fits,.hdf5,.csv" showUploadList={false}>
                  <p className="ant-upload-drag-icon"><InboxOutlined /></p>
                  <p className="ant-upload-text">点击或拖拽文件到此处上传</p>
                  <p className="ant-upload-hint">支持 FITS, HDF5, CSV 格式</p>
                </Dragger>
                {magneticFile && <p className="mt-2 text-green-600">已上传: {magneticFile.name}</p>}
              </div>
            </Col>
            <Col span={12}>
              <div className="mb-4">
                <h3 className="text-lg font-medium mb-2">日冕图像序列</h3>
                <Dragger beforeUpload={handleUploadCorona} accept=".jpg,.png,.fits" multiple showUploadList={false}>
                  <p className="ant-upload-drag-icon"><InboxOutlined /></p>
                  <p className="ant-upload-text">点击或拖拽多张图片到此处上传</p>
                  <p className="ant-upload-hint">支持 JPG, PNG, FITS 格式，可多选</p>
                </Dragger>
                {coronaFiles.length > 0 && <p className="mt-2 text-green-600">已上传 {coronaFiles.length} 张图像</p>}
              </div>
            </Col>
          </Row>
          <Space>
            <Button onClick={() => setStep(0)}>上一步</Button>
            <Button type="primary" onClick={handleSubmit} loading={loading}>提交任务</Button>
          </Space>
        </Card>
      )}
    </div>
  );
};

export default CreateTask;
