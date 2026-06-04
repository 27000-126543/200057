import { TaskStatus } from '../types';

type StateTransition = {
  from: TaskStatus[];
  to: TaskStatus;
  action?: string;
};

const stateTransitions: StateTransition[] = [
  {
    from: [TaskStatus.PENDING_SUBMIT],
    to: TaskStatus.DATA_VALIDATION,
    action: 'submit'
  },
  {
    from: [TaskStatus.DATA_VALIDATION],
    to: TaskStatus.MODEL_INIT,
    action: 'validation_pass'
  },
  {
    from: [TaskStatus.DATA_VALIDATION],
    to: TaskStatus.PENDING_SUBMIT,
    action: 'validation_fail'
  },
  {
    from: [TaskStatus.MODEL_INIT],
    to: TaskStatus.ITERATING,
    action: 'init_complete'
  },
  {
    from: [TaskStatus.MODEL_INIT],
    to: TaskStatus.ERROR_ROLLBACK,
    action: 'init_fail'
  },
  {
    from: [TaskStatus.ITERATING],
    to: TaskStatus.ANALYSIS_DONE,
    action: 'calculation_complete'
  },
  {
    from: [TaskStatus.ITERATING],
    to: TaskStatus.ERROR_ROLLBACK,
    action: 'numerical_explosion'
  },
  {
    from: [TaskStatus.ITERATING],
    to: TaskStatus.ERROR_ROLLBACK,
    action: 'timeout'
  },
  {
    from: [TaskStatus.ERROR_ROLLBACK],
    to: TaskStatus.PENDING_SUBMIT,
    action: 'rollback_complete'
  },
  {
    from: [TaskStatus.ITERATING],
    to: TaskStatus.PAUSED,
    action: 'pause'
  },
  {
    from: [TaskStatus.PAUSED],
    to: TaskStatus.ITERATING,
    action: 'resume'
  }
];

export class TaskStateMachine {
  private currentState: TaskStatus;

  constructor(initialState: TaskStatus = TaskStatus.PENDING_SUBMIT) {
    this.currentState = initialState;
  }

  getState(): TaskStatus {
    return this.currentState;
  }

  canTransition(to: TaskStatus): boolean {
    return stateTransitions.some(
      t => t.from.includes(this.currentState) && t.to === to
    );
  }

  transition(to: TaskStatus): boolean {
    if (this.canTransition(to)) {
      this.currentState = to;
      return true;
    }
    return false;
  }

  getValidTransitions(): TaskStatus[] {
    return stateTransitions
      .filter(t => t.from.includes(this.currentState))
      .map(t => t.to);
  }

  static getStatusDisplayName(status: TaskStatus): string {
    const statusNames: Record<TaskStatus, string> = {
      [TaskStatus.PENDING_SUBMIT]: '待提交',
      [TaskStatus.DATA_VALIDATION]: '数据校验',
      [TaskStatus.MODEL_INIT]: '模型初始化',
      [TaskStatus.ITERATING]: '迭代计算',
      [TaskStatus.ANALYSIS_DONE]: '分析完成',
      [TaskStatus.ERROR_ROLLBACK]: '异常回退',
      [TaskStatus.PAUSED]: '已暂停'
    };
    return statusNames[status] || status;
  }

  static getStatusColor(status: TaskStatus): string {
    const statusColors: Record<TaskStatus, string> = {
      [TaskStatus.PENDING_SUBMIT]: '#8c8c8c',
      [TaskStatus.DATA_VALIDATION]: '#1890ff',
      [TaskStatus.MODEL_INIT]: '#13c2c2',
      [TaskStatus.ITERATING]: '#faad14',
      [TaskStatus.ANALYSIS_DONE]: '#52c41a',
      [TaskStatus.ERROR_ROLLBACK]: '#ff4d4f',
      [TaskStatus.PAUSED]: '#fa8c16'
    };
    return statusColors[status] || '#8c8c8c';
  }

  static getStatusIcon(status: TaskStatus): string {
    const statusIcons: Record<TaskStatus, string> = {
      [TaskStatus.PENDING_SUBMIT]: '⏳',
      [TaskStatus.DATA_VALIDATION]: '🔍',
      [TaskStatus.MODEL_INIT]: '⚙️',
      [TaskStatus.ITERATING]: '🔄',
      [TaskStatus.ANALYSIS_DONE]: '✅',
      [TaskStatus.ERROR_ROLLBACK]: '⚠️',
      [TaskStatus.PAUSED]: '⏸️'
    };
    return statusIcons[status] || '❓';
  }
}
