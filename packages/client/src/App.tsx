import { Routes, Route } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import MainLayout from './components/Layout';
import Dashboard from './pages/Dashboard';
import TaskList from './pages/TaskList';
import TaskDetail from './pages/TaskDetail';
import CreateTask from './pages/CreateTask';
import AlertList from './pages/AlertList';
import AlertDetail from './pages/AlertDetail';
import Recommendations from './pages/Recommendations';
import ExportPage from './pages/ExportPage';
import ResearchGroups from './pages/ResearchGroups';
import './index.css';

function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <MainLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tasks" element={<TaskList />} />
          <Route path="/tasks/create" element={<CreateTask />} />
          <Route path="/tasks/:id" element={<TaskDetail />} />
          <Route path="/alerts" element={<AlertList />} />
          <Route path="/alerts/:id" element={<AlertDetail />} />
          <Route path="/recommendations" element={<Recommendations />} />
          <Route path="/export" element={<ExportPage />} />
          <Route path="/research-groups" element={<ResearchGroups />} />
        </Routes>
      </MainLayout>
    </ConfigProvider>
  );
}

export default App;
