
import React, { useState, useCallback, useEffect } from 'react';
import { ChatPanel } from './components/ChatPanel';
import { BrowserPanel } from './components/BrowserPanel';
import { LiveView } from './components/LiveView';
import { ExecutionPlan, ScheduledTask } from './types';

const App: React.FC = () => {
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [isManualMode, setIsManualMode] = useState(true);
  const [currentUrl, setCurrentUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activePlan, setActivePlan] = useState<ExecutionPlan | null>(null);
  
  // --- LAYOUT & SCHEDULER STATE ---
  const [isChatVisible, setIsChatVisible] = useState(true);
  const [tasks, setTasks] = useState<ScheduledTask[]>(() => {
    try {
      const saved = localStorage.getItem('autonobot_tasks');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // State to trigger an execution in ChatPanel from App level (Scheduler)
  const [schedulerTrigger, setSchedulerTrigger] = useState<{instruction: string, id: string} | null>(null);

  // Persistence
  useEffect(() => {
    localStorage.setItem('autonobot_tasks', JSON.stringify(tasks));
  }, [tasks]);

  // --- SCHEDULER ENGINE ---
  useEffect(() => {
    const checkSchedule = () => {
      const now = new Date();
      const currentHours = now.getHours().toString().padStart(2, '0');
      const currentMinutes = now.getMinutes().toString().padStart(2, '0');
      const currentTimeString = `${currentHours}:${currentMinutes}`;
      const todayDateString = now.toDateString();

      const taskToRun = tasks.find(t => 
        t.enabled && 
        t.time === currentTimeString && 
        t.lastExecuted !== todayDateString
      );

      if (taskToRun) {
        console.log("⏰ SCHEDULER: Triggering task", taskToRun.name);
        
        // Ejecutar tarea
        setSchedulerTrigger({
          instruction: taskToRun.instruction,
          id: Date.now().toString()
        });

        // Marcar como ejecutada hoy
        setTasks(prev => prev.map(t => 
          t.id === taskToRun.id ? { ...t, lastExecuted: todayDateString } : t
        ));
      }
    };

    const interval = setInterval(checkSchedule, 10000); // Check every 10s
    return () => clearInterval(interval);
  }, [tasks]);


  const handleModeToggle = useCallback(() => {
    setIsManualMode(prev => !prev);
  }, []);

  const handleUrlChange = useCallback((url: string) => {
    setCurrentUrl(url);
  }, []);

  // Función de Navegación Optimizada e Inteligente
  const handleNavigate = useCallback((input: string) => {
    if (!input) return;
    
    setIsLoading(true);
    let target = input.trim();

    // Detección inteligente de URL vs Búsqueda
    const hasSpace = target.includes(' ');
    const isLocalhost = target.toLowerCase().startsWith('localhost') || target.includes('127.0.0.1');
    const hasProtocol = /^https?:\/\//i.test(target);
    const hasDomainDot = target.includes('.') && !target.endsWith('.');

    if (!hasProtocol) {
      if (isLocalhost) {
         target = `http://${target}`;
      } else if (hasDomainDot && !hasSpace) {
         target = `https://${target}`;
      } else {
         // Si no parece una URL, tratar como búsqueda en Google
         target = `https://www.google.com/search?q=${encodeURIComponent(target)}`;
      }
    }

    setCurrentUrl(target);
    
    // Timeout de seguridad por si el iframe no dispara onLoad (ej. X-Frame-Options o descargas)
    setTimeout(() => setIsLoading(false), 8000);
  }, []);

  const handleFrameLoad = useCallback(() => {
    setIsLoading(false);
  }, []);

  return (
    <div className="app-container relative">
      <ChatPanel 
        isVisible={isChatVisible}
        onNavigate={handleNavigate}
        onStartLive={() => setIsLiveMode(true)}
        onPlanUpdate={setActivePlan}
        schedulerTrigger={schedulerTrigger}
      />
      <BrowserPanel 
        isManualMode={isManualMode}
        onModeToggle={handleModeToggle}
        currentUrl={currentUrl}
        onUrlChange={handleUrlChange}
        onNavigate={handleNavigate}
        isLoading={isLoading}
        onFrameLoad={handleFrameLoad}
        activePlan={activePlan}
        
        // Layout Props
        isChatVisible={isChatVisible}
        onToggleChat={() => setIsChatVisible(prev => !prev)}
        
        // Task Props
        tasks={tasks}
        onUpdateTasks={setTasks}
      />
      {isLiveMode && <LiveView onClose={() => setIsLiveMode(false)} />}
    </div>
  );
};

export default App;
