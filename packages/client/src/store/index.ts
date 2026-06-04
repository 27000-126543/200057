import { create } from 'zustand';
import { SimulationTask, Alert, DashboardStats, ResearchGroup } from '../types';

interface AppState {
  tasks: SimulationTask[];
  currentTask: SimulationTask | null;
  alerts: Alert[];
  activeAlerts: Alert[];
  dashboardStats: DashboardStats | null;
  researchGroups: ResearchGroup[];
  taskLoading: boolean;
  alertLoading: boolean;
  
  setTasks: (tasks: SimulationTask[]) => void;
  setCurrentTask: (task: SimulationTask | null) => void;
  updateTask: (task: SimulationTask) => void;
  setAlerts: (alerts: Alert[]) => void;
  setActiveAlerts: (alerts: Alert[]) => void;
  addAlert: (alert: Alert) => void;
  updateAlert: (alert: Alert) => void;
  setDashboardStats: (stats: DashboardStats) => void;
  setResearchGroups: (groups: ResearchGroup[]) => void;
  setTaskLoading: (loading: boolean) => void;
  setAlertLoading: (loading: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  tasks: [],
  currentTask: null,
  alerts: [],
  activeAlerts: [],
  dashboardStats: null,
  researchGroups: [],
  taskLoading: false,
  alertLoading: false,

  setTasks: (tasks) => set({ tasks }),
  setCurrentTask: (task) => set({ currentTask: task }),
  updateTask: (task) => set((state) => ({
    tasks: state.tasks.map((t) => (t._id === task._id ? task : t)),
    currentTask: state.currentTask?._id === task._id ? task : state.currentTask
  })),
  setAlerts: (alerts) => set({ alerts }),
  setActiveAlerts: (alerts) => set({ activeAlerts: alerts }),
  addAlert: (alert) => set((state) => ({
    alerts: [alert, ...state.alerts],
    activeAlerts: [alert, ...state.activeAlerts]
  })),
  updateAlert: (alert) => set((state) => ({
    alerts: state.alerts.map((a) => (a._id === alert._id ? alert : a)),
    activeAlerts: state.activeAlerts.map((a) => (a._id === alert._id ? alert : a))
  })),
  setDashboardStats: (stats) => set({ dashboardStats: stats }),
  setResearchGroups: (groups) => set({ researchGroups: groups }),
  setTaskLoading: (loading) => set({ taskLoading: loading }),
  setAlertLoading: (loading) => set({ alertLoading: loading })
}));
