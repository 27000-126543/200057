import React, { useState, useEffect } from 'react';
import { Layout, Menu, Avatar, Badge, Dropdown } from 'antd';
import {
  DashboardOutlined,
  ExperimentOutlined,
  BellOutlined,
  BulbOutlined,
  ExportOutlined,
  TeamOutlined,
  UserOutlined,
  LogoutOutlined
} from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAppStore } from '../store';
import { alertApi } from '../services/api';

const { Sider, Header, Content } = Layout;

const menuItems = [
  {
    key: '/',
    icon: <DashboardOutlined />,
    label: '性能看板',
  },
  {
    key: '/tasks',
    icon: <ExperimentOutlined />,
    label: '模拟任务',
  },
  {
    key: '/alerts',
    icon: <BellOutlined />,
    label: '预警中心',
  },
  {
    key: '/recommendations',
    icon: <BulbOutlined />,
    label: '智能推荐',
  },
  {
    key: '/export',
    icon: <ExportOutlined />,
    label: '数据导出',
  },
  {
    key: '/research-groups',
    icon: <TeamOutlined />,
    label: '课题组管理',
  },
];

interface MainLayoutProps {
  children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const { activeAlerts, setActiveAlerts } = useAppStore();

  useEffect(() => {
    loadActiveAlerts();
  }, []);

  const loadActiveAlerts = async () => {
    try {
      const response = await alertApi.getActive();
      setActiveAlerts(response.data);
    } catch (error) {
      console.error('加载活动预警失败:', error);
    }
  };

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: '个人中心',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={240}
      >
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          fontSize: collapsed ? 16 : 18,
          fontWeight: 600,
          padding: '0 16px',
          borderBottom: '1px solid rgba(255,255,255,0.1)'
        }}>
          {collapsed ? '☀️' : '🌞 空间天气预警'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={handleMenuClick}
          style={{ borderRight: 'none' }}
        />
      </Sider>
      <Layout>
        <Header>
          <div style={{ fontSize: 16, fontWeight: 500, color: '#262626' }}>
            太阳活动与空间天气实时模拟与预警平台
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            <Badge count={activeAlerts.length} size="small">
              <BellOutlined
                style={{ fontSize: 20, cursor: 'pointer', color: '#595959' }}
                onClick={() => navigate('/alerts')}
              />
            </Badge>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <Avatar size="small" icon={<UserOutlined />} />
                <span style={{ color: '#595959' }}>管理员</span>
              </div>
            </Dropdown>
          </div>
        </Header>
        <Content style={{ margin: 0, minHeight: 280 }}>
          {children}
        </Content>
      </Layout>
    </Layout>
  );
};

export default MainLayout;
