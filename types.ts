
export enum Role {
  USER = 'user',
  MODEL = 'model',
  SYSTEM = 'system'
}

export interface Message {
  id: string;
  role: Role;
  text: string;
  timestamp: Date;
  isStreaming?: boolean;
  image?: string; // Base64 Data URL
  thoughtProcess?: ExecutionPlan; // For displaying the AI plan
}

export enum LiveStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  LISTENING = 'listening',
  PROCESSING = 'processing',
  SPEAKING = 'speaking',
  ERROR = 'error'
}

export interface VisualizerData {
  volume: number;
}

// --- REASONING ENGINE TYPES ---

export interface ExecutionStep {
  id: number;
  action: 'navigate' | 'click' | 'type' | 'scroll' | 'wait' | 'verify' | 'extract';
  target: string;
  value?: string;
  description: string;
  selector?: string;
  coordinates?: { x: number, y: number };
  inputValue?: string;
  successCondition?: string;
  fallbackAction?: any;
  status: 'pending' | 'executing' | 'completed' | 'failed';
}

export interface ExecutionPlan {
  goal: string;
  estimatedSteps: number;
  requiresUserInput: boolean;
  steps: ExecutionStep[];
  completionCriteria: string;
}

export interface VisualAnalysis {
  forms: any[];
  carousels: any[];
  scrollableAreas: any[];
  modals: any[];
  interactiveElements: {
    buttons: any[];
    links: any[];
    inputs: any[];
  };
  loadingState: boolean;
  captcha: boolean;
}

// --- CUSTOM ASSISTANTS ---

export interface CustomAssistant {
  id: string;
  title: string;
  description: string; // Short description for UI
  icon: 'robot' | 'search' | 'chart' | 'medical' | 'code' | 'briefcase';
  instruction: string; // The master prompt
  createdAt: number;
}

// --- TASK SCHEDULER ---

export interface ScheduledTask {
  id: string;
  name: string;
  time: string; // Format "HH:mm" (24h)
  instruction: string; // The command to execute
  lastExecuted?: string; // Date string of last execution to prevent double firing
  enabled: boolean;
}
