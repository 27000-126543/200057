# 太阳活动与空间天气实时模拟与预警平台 技术架构文档

## 1. 系统架构概述

### 1.1 整体架构
本系统采用微服务架构，分为前端展示层、API网关层、业务服务层、数据存储层和计算引擎层五个层次。

```mermaid
graph TB
    A["前端展示层<br/>(React + TypeScript)"] --> B["API网关层<br/>(Express + Nginx)"]
    B --> C["业务服务层"]
    C --> D["数据存储层"]
    C --> E["计算引擎层"]
    
    subgraph "业务服务层"
    C1["任务管理服务"]
    C2["数据处理服务"]
    C3["预警通知服务"]
    C4["审批工作流服务"]
    C5["报告生成服务"]
    C6["智能推荐服务"]
    end
    
    subgraph "数据存储层"
    D1["MongoDB<br/>(业务数据)"]
    D2["Redis<br/>(缓存/队列)"]
    D3["对象存储<br/>(文件/影像)"]
    D4["时序数据库<br/>(监测数据)"]
    end
    
    subgraph "计算引擎层"
    E1["MHD模拟引擎"]
    E2["活动区识别模块"]
    E3["自由能计算模块"]
    E4["CME预测模块"]
    end
```

### 1.2 技术选型

| 层级 | 技术选型 | 版本要求 |
|------|----------|----------|
| 前端框架 | React | ^18.2.0 |
| 前端语言 | TypeScript | ^5.0.0 |
| UI组件库 | Ant Design | ^5.0.0 |
| 状态管理 | Redux Toolkit | ^1.9.0 |
| 数据可视化 | D3.js, Three.js | ^7.8.0 / ^0.158.0 |
| 后端框架 | Node.js + Express | ^18.0.0 / ^4.18.0 |
| 后端语言 | TypeScript | ^5.0.0 |
| 主数据库 | MongoDB | ^6.0.0 |
| 缓存/队列 | Redis + BullMQ | ^7.0.0 / ^4.12.0 |
| 对象存储 | MinIO / S3 | - |
| 任务队列 | BullMQ | ^4.12.0 |
| 实时通信 | Socket.IO | ^4.7.0 |
| PDF生成 | Puppeteer / PDFKit | ^21.0.0 |

## 2. 核心模块设计

### 2.1 任务状态机设计

```mermaid
stateDiagram-v2
    [*] --> 待提交: 创建任务
    待提交 --> 数据校验: 提交任务
    数据校验 --> 模型初始化: 校验通过
    数据校验 --> 待提交: 校验失败
    模型初始化 --> 迭代计算: 初始化完成
    模型初始化 --> 异常回退: 初始化失败
    迭代计算 --> 分析完成: 计算成功
    迭代计算 --> 异常回退: 数值爆炸/超时
    分析完成 --> [*]: 完成
    异常回退 --> 待提交: 回退完成
```

**状态定义：**
- `PENDING_SUBMIT`: 待提交 - 任务已创建但未提交
- `DATA_VALIDATION`: 数据校验 - 正在验证上传数据的完整性和格式
- `MODEL_INIT`: 模型初始化 - 正在初始化MHD模型参数
- `ITERATING`: 迭代计算 - 正在进行数值模拟计算
- `ANALYSIS_DONE`: 分析完成 - 模拟完成，结果已生成
- `ERROR_ROLLBACK`: 异常回退 - 出现异常，正在回退处理

### 2.2 多级预警机制

```mermaid
graph LR
    A["监控指标"] --> B{"阈值判断"}
    B -->|一级预警| C[自由能 > 80%阈值]
    B -->|二级预警| D[自由能 > 90%阈值<br/>或不稳定性 > 0.8]
    B -->|三级预警| E[自由能 > 95%阈值<br/>且不稳定性 > 0.95]
    
    C --> F[通知值班预报员]
    D --> G[预报员复核+专家介入]
    E --> H[紧急预警+全员通知]
    
    F --> I{审批通过?}
    G --> I
    H --> I
    
    I -->|是| J[生成预测报告]
    I -->|否| K[记录驳回原因]
    J --> L[推送指挥中心]
    L --> M[发布广播系统]
```

### 2.3 两级审批流程

```mermaid
graph TD
    A["模拟完成"] --> B["太阳物理专家验证"]
    B -->|通过| C["空间天气中心确认"]
    B -->|驳回| D["返回修改"]
    C -->|通过| E["发布至国际共享数据库"]
    C -->|驳回| D
    D --> A
```

## 3. 数据库设计

### 3.1 核心数据表

**模拟任务表 (simulation_tasks)**
```typescript
interface SimulationTask {
  id: ObjectId;
  taskNo: string;
  taskName: string;
  researchGroup: string;
  status: TaskStatus;
  activeRegionId: string;
  observationDate: Date;
  magneticFieldData: FileReference;
  coronaImages: FileReference[];
  statusHistory: StatusRecord[];
  currentIteration: number;
  totalIterations: number;
  freeEnergy: number;
  cmeProbability: number;
  instabilityIndex: number;
  flareIntensity: number;
  createdBy: UserReference;
  createdAt: Date;
  updatedAt: Date;
  approvals: ApprovalRecord[];
  isPublished: boolean;
  numericalExplosionCount: number;
}
```

**预警记录表 (alerts)**
```typescript
interface Alert {
  id: ObjectId;
  taskId: ObjectId;
  alertLevel: 'LEVEL1' | 'LEVEL2' | 'LEVEL3';
  alertType: 'FREE_ENERGY' | 'INSTABILITY' | 'CME_PROBABILITY';
  threshold: number;
  currentValue: number;
  status: 'PENDING' | 'REVIEWED' | 'APPROVED' | 'REJECTED';
  reviewerId?: ObjectId;
  reviewComment?: string;
  reviewTime?: Date;
  geomagneticPrediction?: GeomagneticPrediction;
  satelliteAdvice?: SatelliteAdvice;
  createdAt: Date;
}
```

**审批记录表 (approvals)**
```typescript
interface ApprovalRecord {
  id: ObjectId;
  taskId: ObjectId;
  level: 'EXPERT' | 'CENTER';
  approverId: ObjectId;
  approverName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  comments?: string;
  approvedAt?: Date;
  createdAt: Date;
}
```

**用户表 (users)**
```typescript
interface User {
  id: ObjectId;
  username: string;
  email: string;
  role: 'FORECASTER' | 'EXPERT' | 'COMMANDER' | 'ADMIN' | 'RESEARCHER';
  researchGroup?: string;
  isOnDuty: boolean;
  notificationPreferences: NotificationPrefs;
  createdAt: Date;
}
```

## 4. API 接口设计

### 4.1 任务管理接口

| 方法 | 路径 | 功能 |
|------|------|------|
| POST | `/api/tasks` | 创建模拟任务 |
| GET | `/api/tasks` | 获取任务列表 |
| GET | `/api/tasks/:id` | 获取任务详情 |
| PUT | `/api/tasks/:id/submit` | 提交任务 |
| PUT | `/api/tasks/:id/pause` | 暂停任务 |
| PUT | `/api/tasks/:id/resume` | 恢复任务 |
| DELETE | `/api/tasks/:id` | 删除任务 |
| GET | `/api/tasks/:id/status` | 获取任务状态 |

### 4.2 数据上传接口

| 方法 | 路径 | 功能 |
|------|------|------|
| POST | `/api/upload/magnetic-field` | 上传磁场数据 |
| POST | `/api/upload/corona-images` | 上传日冕图像 |
| GET | `/api/upload/:id/status` | 获取上传状态 |

### 4.3 预警管理接口

| 方法 | 路径 | 功能 |
|------|------|------|
| GET | `/api/alerts` | 获取预警列表 |
| GET | `/api/alerts/:id` | 获取预警详情 |
| PUT | `/api/alerts/:id/review` | 复核预警 |
| PUT | `/api/alerts/:id/approve` | 审批预警 |
| GET | `/api/alerts/active` | 获取活动预警 |

### 4.4 审批流程接口

| 方法 | 路径 | 功能 |
|------|------|------|
| POST | `/api/approvals` | 提交审批 |
| GET | `/api/approvals/:id` | 获取审批详情 |
| PUT | `/api/approvals/:id/approve` | 批准 |
| PUT | `/api/approvals/:id/reject` | 驳回 |

### 4.5 报告与导出接口

| 方法 | 路径 | 功能 |
|------|------|------|
| GET | `/api/reports/:taskId` | 生成综合报告 |
| GET | `/api/export/magnetic-field` | 导出磁场数据 |
| GET | `/api/export/alerts` | 导出预警日志 |
| GET | `/api/recommendations` | 获取观测推荐 |

### 4.6 性能看板接口

| 方法 | 路径 | 功能 |
|------|------|------|
| GET | `/api/dashboard/completion-rate` | 模拟完成率 |
| GET | `/api/dashboard/response-time` | 预警响应时间 |
| GET | `/api/dashboard/accuracy` | 预测准确度 |
| GET | `/api/dashboard/research-groups` | 课题组状态 |

## 5. 实时通信设计

使用 Socket.IO 实现实时状态推送：

- **事件名**: `task:status:updated` - 任务状态更新
- **事件名**: `task:progress:updated` - 模拟进度更新
- **事件名**: `alert:created` - 新预警生成
- **事件名**: `alert:reviewed` - 预警已复核
- **事件名**: `dashboard:updated` - 看板数据更新

## 6. 安全设计

### 6.1 认证授权
- JWT Token 认证
- RBAC 角色权限控制
- API 接口权限校验

### 6.2 数据安全
- HTTPS 传输加密
- 敏感数据加密存储
- 文件上传安全校验
- SQL注入防护

### 6.3 审计日志
- 所有操作记录日志
- 审批流程可追溯
- 异常操作告警

## 7. 部署架构

```mermaid
graph LR
    A["用户浏览器"] --> B["Nginx 负载均衡"]
    B --> C["前端静态资源<br/>(CDN)"]
    B --> D["API 服务集群"]
    D --> E["Redis 集群<br/>(缓存/会话/队列)"]
    D --> F["MongoDB 副本集"]
    D --> G["MinIO 对象存储"]
    D --> H["计算工作节点集群"]
    H --> I["GPU 计算资源"]
```

## 8. 核心算法模块

### 8.1 磁场自由能计算
```
E_free = ∫(B² / (2μ₀)) dV - E_potential
```
其中 E_potential 为势场能量

### 8.2 CME 触发概率模型
基于机器学习的预测模型，输入特征包括：
- 自由能累积速率
- 磁剪切角
- 电流螺度
- 活动区面积
- 磁场梯度

### 8.3 智能推荐算法
基于历史太阳周期数据的时间序列分析，使用 LSTM 模型预测活动趋势，推荐最优观测策略。
