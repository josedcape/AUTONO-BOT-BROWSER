import React, { useState, useEffect } from 'react';
import { ExecutionPlan, ScheduledTask } from '../types';
import {
  IconMenu,
  IconChevronLeft,
  IconChevronRight,
  IconRefresh,
  IconSettings,
  IconFirefox,
  IconChrome,
  IconRobot,
  IconGlobe,
  IconLock,
  IconUser,
  IconX,
  IconPanelLeftClose,
  IconPanelLeftOpen,
  IconClock,
  IconCalendar,
  IconCheck,
  IconTrash
} from './Icons';

interface BrowserPanelProps {
  isManualMode: boolean;
  onModeToggle: () => void;
  currentUrl: string;
  onUrlChange: (url: string) => void;
  onNavigate: (url: string) => void;
  isLoading: boolean;
  onFrameLoad?: () => void;
  activePlan?: ExecutionPlan | null;
  
  // Layout Controls
  isChatVisible: boolean;
  onToggleChat: () => void;

  // Task Scheduler Props
  tasks: ScheduledTask[];
  onUpdateTasks: (tasks: ScheduledTask[]) => void;
}

/**
 * Componente CometBorder (No modificado)
 */
const CometBorder: React.FC<{ 
  status: 'idle' | 'executing' | 'intense' | 'success' | 'error';
  showTrail?: boolean;
  speed?: number;
  children: React.ReactNode 
}> = ({ status = 'idle', showTrail = true, speed = 4, children }) => {
  const [activeStatus, setActiveStatus] = useState(status);

  useEffect(() => {
    if (status === 'success' || status === 'error') {
      const timer = setTimeout(() => setActiveStatus('idle'), 1000);
      return () => clearTimeout(timer);
    }
    setActiveStatus(status);
  }, [status]);

  const statusClass = activeStatus !== 'idle' ? activeStatus : '';

  return (
    <div 
      className="browser-viewport-wrapper"
      style={{ '--animation-speed': `${speed}s` } as React.CSSProperties}
    >
      <div className={`comet-glow ${statusClass}`} />
      <div className={`comet-border ${statusClass}`}>
        <div className="corner-pulse top-left" />
        <div className="corner-pulse top-right" />
        <div className="corner-pulse bottom-right" />
        <div className="corner-pulse bottom-left" />
      </div>
      <div className={`comet-head ${statusClass}`} />
      {showTrail && (
        <div className={`comet-trail ${statusClass}`}>
          <div className="trail-particle" />
          <div className="trail-particle" />
          <div className="trail-particle" />
        </div>
      )}
      <div className="relative z-10 w-full h-full overflow-hidden rounded-[calc(var(--viewport-radius)-1px)] bg-slate-900">
        {children}
      </div>
    </div>
  );
};

/**
 * Boot Sequence Component
 */
const BootSequence: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [lines, setLines] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);

  const bootLogs = [
    "INIT KERNEL...",
    "LOADING NEURAL MODULES...",
    "CONNECTING TO GEMINI...",
    "MOUNTING VIRTUAL DOM...",
    "CHECKING SECURITY PROTOCOLS...",
    "BYPASSING SAME-ORIGIN...",
    "SYSTEM READY."
  ];

  useEffect(() => {
    let lineIndex = 0;
    const interval = setInterval(() => {
      if (lineIndex < bootLogs.length) {
        setLines(prev => [...prev, bootLogs[lineIndex]]);
        lineIndex++;
        setProgress(p => Math.min(p + 15, 100));
      } else {
        clearInterval(interval);
        setTimeout(onComplete, 500);
      }
    }, 200);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="h-full w-full bg-[#0a0a0f] text-cyan-500 font-mono text-xs p-8 flex flex-col justify-center relative overflow-hidden">
      <div className="scanline-overlay"><div className="scanline-beam"></div></div>
      
      <div className="max-w-md mx-auto w-full space-y-4 z-10">
        <h1 className="text-2xl font-bold tracking-widest animate-pulse text-white mb-6">AUTONOBOT <span className="text-cyan-600">v2.0</span></h1>
        
        <div className="space-y-1">
          {lines.map((line, i) => (
            <div key={i} className="boot-text">
              <span className="text-slate-500 mr-2">[{new Date().toLocaleTimeString()}]</span>
              {line}
            </div>
          ))}
        </div>

        <div className="w-full bg-slate-800 h-1 mt-4 rounded-full overflow-hidden">
          <div 
            className="h-full bg-cyan-500 shadow-[0_0_10px_cyan]"
            style={{ width: `${progress}%`, transition: 'width 0.2s ease' }}
          ></div>
        </div>
      </div>
    </div>
  );
};

export const BrowserPanel: React.FC<BrowserPanelProps> = ({ 
  isManualMode, 
  onModeToggle,
  currentUrl,
  onNavigate,
  isLoading,
  onFrameLoad,
  activePlan,
  isChatVisible,
  onToggleChat,
  tasks,
  onUpdateTasks
}) => {
  const [urlInput, setUrlInput] = useState(currentUrl);
  const [activeBrowser, setActiveBrowser] = useState<'firefox' | 'chrome'>('firefox');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSystemBooting, setIsSystemBooting] = useState(true);
  
  // SIDE DRAWER STATE
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'tasks' | 'settings'>('tasks');

  // NEW TASK FORM STATE
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('');
  const [newTaskInstruction, setNewTaskInstruction] = useState('');

  // Visual status based on plan execution
  const getCometStatus = () => {
      if (activePlan) {
          if (activePlan.steps.some(s => s.status === 'failed')) return 'error';
          if (activePlan.steps.every(s => s.status === 'completed')) return 'success';
          return 'intense';
      }
      return isLoading ? 'executing' : 'idle';
  };

  const cometStatus = getCometStatus();

  const handleUrlKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onNavigate(urlInput);
      (e.target as HTMLInputElement).blur();
    }
  };

  useEffect(() => {
    setUrlInput(currentUrl);
  }, [currentUrl]);

  // TASK MANAGEMENT
  const handleAddTask = () => {
    if (!newTaskName || !newTaskTime || !newTaskInstruction) return;
    
    const newTask: ScheduledTask = {
      id: Date.now().toString(),
      name: newTaskName,
      time: newTaskTime,
      instruction: newTaskInstruction,
      enabled: true
    };
    
    onUpdateTasks([...tasks, newTask]);
    setNewTaskName('');
    setNewTaskTime('');
    setNewTaskInstruction('');
  };

  const handleDeleteTask = (id: string) => {
    onUpdateTasks(tasks.filter(t => t.id !== id));
  };

  const handleToggleTask = (id: string) => {
    onUpdateTasks(tasks.map(t => 
      t.id === id ? { ...t, enabled: !t.enabled } : t
    ));
  };

  return (
    <main className="browser-panel overflow-hidden">
      {/* HEADER TOOLBAR */}
      <header className="browser-toolbar">
        {/* Toggle Chat Panel (Expand/Collapse) */}
        <button 
          className="toolbar-btn text-cyan-400" 
          onClick={onToggleChat}
          title={isChatVisible ? "Ocultar Chat (Modo Foco)" : "Mostrar Chat"}
        >
          {isChatVisible ? <IconPanelLeftClose /> : <IconPanelLeftOpen />}
        </button>

        <div className="h-6 w-px bg-slate-800 mx-2"></div>

        <div className="flex gap-1">
          <button className="toolbar-btn" aria-label="Recargar" onClick={() => onNavigate(currentUrl)}>
            <IconRefresh className={isLoading ? 'animate-spin' : ''} />
          </button>
        </div>

        <button 
          className={`mode-toggle ${isManualMode ? 'mode-toggle--active' : ''}`}
          onClick={onModeToggle}
        >
          <span className="mode-toggle__indicator"></span>
          <span className="ml-2 whitespace-nowrap">{isManualMode ? 'Manual' : 'Auto'}</span>
        </button>

        <div className="url-bar-container">
          <input
            type="text"
            className="url-bar"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={handleUrlKeyDown}
            placeholder="Ingresar URL..."
          />
        </div>

        {/* SIDE DRAWER TOGGLE */}
        <button 
           className={`toolbar-btn ${isDrawerOpen ? 'bg-cyan-900 text-cyan-400 border-cyan-500' : ''}`} 
           onClick={() => setIsDrawerOpen(!isDrawerOpen)}
           title="Herramientas y Tareas"
        >
           <IconMenu />
        </button>
      </header>

      {/* MAIN CONTENT AREA */}
      <div className="browser-content relative">
        <CometBorder status={cometStatus} speed={activePlan ? 1.5 : 3} showTrail={!isManualMode}>
          <div className="browser-viewport w-full h-full relative bg-white group">
            
            {/* BOOT SEQUENCE OVERLAY */}
            {isSystemBooting && !currentUrl && (
              <div className="absolute inset-0 z-[60]">
                <BootSequence onComplete={() => setIsSystemBooting(false)} />
              </div>
            )}

            {!isManualMode && activePlan && (
                <div className="absolute top-2 right-2 z-50 bg-black/80 text-cyan-400 px-3 py-1 rounded text-xs font-mono border border-cyan-500/30 shadow-lg backdrop-blur flex items-center gap-2 pointer-events-none">
                    <div className="w-2 h-2 bg-cyan-500 rounded-full animate-pulse"></div>
                    {activePlan.steps.find(s => s.status === 'executing')?.description || 'Procesando...'}
                </div>
            )}

            {isManualMode && currentUrl && (
                <div className="absolute top-2 left-2 z-50 bg-green-500/10 text-green-500 px-3 py-1 rounded text-xs font-bold border border-green-500/30 backdrop-blur pointer-events-none flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <IconUser className="w-3 h-3" />
                    CONTROL MANUAL ACTIVO
                </div>
            )}

            {currentUrl ? (
              <iframe 
                  src={currentUrl} 
                  className={`w-full h-full border-none transition-all duration-500 ${
                    isManualMode 
                      ? 'pointer-events-auto opacity-100' 
                      : 'pointer-events-none opacity-90 grayscale-[0.3]'
                  }`}
                  title="Vista de Navegador"
                  sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals allow-top-navigation-by-user-activation"
                  onLoad={onFrameLoad}
              />
            ) : (
               /* Show welcome screen only if not booting */
              !isSystemBooting && (
                <div className="welcome-screen h-full bg-[#0a0a0f] text-white">
                    <div 
                      className="welcome-screen__icon"
                      style={{
                        background: activeBrowser === 'firefox' 
                          ? 'linear-gradient(135deg, #00D4FF 0%, #0055FF 100%)' 
                          : 'linear-gradient(135deg, #34A853 0%, #4285F4 100%)',
                        boxShadow: activeBrowser === 'firefox' ? '0 0 40px rgba(0, 212, 255, 0.2)' : '0 0 40px rgba(66, 133, 244, 0.2)'
                      }}
                    >
                      {activeBrowser === 'firefox' ? <IconFirefox className="text-white w-12 h-12" /> : <IconChrome className="text-white w-12 h-12" />}
                    </div>
                    <h1 className="welcome-screen__title animate-holo-pop">{activeBrowser === 'firefox' ? 'Firefox Developer Edition' : 'Google Chrome Enterprise'}</h1>
                    <p className="welcome-screen__subtitle">Motor de Ejecución Directa Habilitado</p>
                    
                    <div className="feature-badges">
                      <span className="feature-badge"><IconRobot /><span>URL Reasoning</span></span>
                      <span className="feature-badge"><IconGlobe /><span>Direct Navigation</span></span>
                      <span className="feature-badge"><IconLock /><span>Secure Context</span></span>
                    </div>
                </div>
              )
            )}
          </div>
        </CometBorder>

        {/* --- SIDE DRAWER --- */}
        {isDrawerOpen && (
          <div className="absolute top-0 right-0 h-full w-[320px] bg-slate-900/95 backdrop-blur-xl border-l border-slate-700 shadow-2xl z-50 flex flex-col animate-cyber-slide">
            <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/50">
              <h3 className="font-bold text-slate-200">Panel de Control</h3>
              <button onClick={() => setIsDrawerOpen(false)} className="text-slate-400 hover:text-white"><IconX /></button>
            </div>
            
            <div className="flex border-b border-slate-700">
              <button 
                className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-colors ${activeTab === 'tasks' ? 'text-cyan-400 border-b-2 border-cyan-500 bg-slate-800/30' : 'text-slate-500 hover:text-slate-300'}`}
                onClick={() => setActiveTab('tasks')}
              >
                Programador
              </button>
              <button 
                className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-colors ${activeTab === 'settings' ? 'text-cyan-400 border-b-2 border-cyan-500 bg-slate-800/30' : 'text-slate-500 hover:text-slate-300'}`}
                onClick={() => setActiveTab('settings')}
              >
                Ajustes
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {activeTab === 'tasks' ? (
                  <div className="space-y-6">
                    {/* Create Task Form */}
                    <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700 space-y-3 shadow-inner">
                        <h4 className="text-xs font-bold text-cyan-500 uppercase flex items-center gap-2">
                          <IconClock className="w-4 h-4" /> Nueva Tarea Automática
                        </h4>
                        
                        <input 
                          type="text" 
                          placeholder="Nombre de tarea (ej. Reporte Diario)" 
                          className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-sm focus:border-cyan-500 outline-none transition-colors focus:bg-slate-900"
                          value={newTaskName}
                          onChange={(e) => setNewTaskName(e.target.value)}
                        />
                        
                        <div className="flex gap-2">
                          <div className="flex-1">
                              <label className="text-[10px] text-slate-500 uppercase block mb-1">Hora (24h)</label>
                              <input 
                                type="time" 
                                className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-sm focus:border-cyan-500 outline-none"
                                value={newTaskTime}
                                onChange={(e) => setNewTaskTime(e.target.value)}
                              />
                          </div>
                        </div>

                        <textarea 
                          placeholder="Instrucción a ejecutar..." 
                          className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-sm focus:border-cyan-500 outline-none h-20 resize-none focus:bg-slate-900"
                          value={newTaskInstruction}
                          onChange={(e) => setNewTaskInstruction(e.target.value)}
                        />
                        
                        <button 
                          className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded font-bold text-xs uppercase tracking-wide transition-all hover:shadow-[0_0_10px_rgba(6,182,212,0.5)] disabled:opacity-50"
                          onClick={handleAddTask}
                          disabled={!newTaskName || !newTaskTime || !newTaskInstruction}
                        >
                          + Programar
                        </button>
                    </div>

                    {/* Tasks List */}
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold text-slate-500 uppercase">Tareas Activas ({tasks.length})</h4>
                        {tasks.length === 0 ? (
                          <div className="text-center py-8 text-slate-600 italic text-sm border border-dashed border-slate-800 rounded">
                              No hay tareas programadas
                          </div>
                        ) : (
                          tasks.map(task => (
                              <div key={task.id} className={`p-3 rounded border flex items-center gap-3 transition-all ${task.enabled ? 'bg-slate-800/30 border-slate-700' : 'bg-slate-900 border-slate-800 opacity-60'}`}>
                                <button 
                                  onClick={() => handleToggleTask(task.id)}
                                  className={`w-5 h-5 rounded flex items-center justify-center border ${task.enabled ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400' : 'border-slate-600 text-transparent'}`}
                                >
                                    <IconCheck className="w-3 h-3" />
                                </button>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-center">
                                      <span className="font-bold text-sm text-slate-200 truncate">{task.name}</span>
                                      <span className="font-mono text-xs text-cyan-400 bg-cyan-900/30 px-1 rounded">{task.time}</span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 truncate">{task.instruction}</p>
                                </div>
                                <button onClick={() => handleDeleteTask(task.id)} className="text-slate-600 hover:text-red-400">
                                    <IconTrash className="w-4 h-4" />
                                </button>
                              </div>
                          ))
                        )}
                    </div>
                  </div>
              ) : (
                  <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-3">Motor de Navegación</label>
                      <div className="grid grid-cols-2 gap-3">
                          <button 
                            onClick={() => {
                              setActiveBrowser('firefox');
                              setIsSystemBooting(true); // Re-boot animation on switch
                            }}
                            className={`flex flex-col items-center justify-center gap-2 p-3 rounded-lg border transition-all ${activeBrowser === 'firefox' ? 'bg-blue-500/10 border-blue-500 text-blue-400' : 'bg-slate-950 border-slate-800 text-slate-500'}`}
                          >
                            <IconFirefox className="w-8 h-8" />
                            <span className="text-xs font-bold">Firefox Dev</span>
                          </button>
                          <button 
                            onClick={() => {
                              setActiveBrowser('chrome');
                              setIsSystemBooting(true);
                            }}
                            className={`flex flex-col items-center justify-center gap-2 p-3 rounded-lg border transition-all ${activeBrowser === 'chrome' ? 'bg-green-500/10 border-green-500 text-green-400' : 'bg-slate-950 border-slate-800 text-slate-500'}`}
                          >
                            <IconChrome className="w-8 h-8" />
                            <span className="text-xs font-bold">Chrome</span>
                          </button>
                      </div>
                    </div>
                  </div>
              )}
            </div>
          </div>
        )}
      </div>

      <footer className="browser-statusbar">
        <div className="statusbar__left">
          <span className={`statusbar__dot ${isLoading ? 'bg-yellow-500 animate-pulse' : (currentUrl ? 'statusbar__dot--active' : '')}`}></span>
          <span className={`statusbar__text ${isLoading ? 'text-yellow-500' : ''}`}>
            {isLoading ? 'Cargando...' : (currentUrl ? 'Conectado' : 'Listo')}
          </span>
        </div>
        <div className="flex-1 text-center text-slate-500 truncate px-4 font-mono text-xs">
           {currentUrl || 'Esperando comando...'}
        </div>
        <div className="statusbar__right">
          <button 
             className="p-1 rounded hover:bg-slate-800 text-slate-500 hover:text-white transition-colors" 
             onClick={() => {
               setIsDrawerOpen(true);
               setActiveTab('settings');
             }}
          >
            <IconSettings />
          </button>
        </div>
      </footer>
      
      {/* BRAND FOOTER */}
      <div className="bg-[#050508] border-t border-[#1a1a24] py-2 flex items-center justify-center relative overflow-hidden">
         <div className="absolute inset-0 brand-shine opacity-10 pointer-events-none"></div>
         <p className="footer-glow text-[10px] text-slate-500 font-mono tracking-widest uppercase opacity-70 cursor-default">
            Botidinamix Ai © 2025 • Todos los derechos reservados
         </p>
      </div>
    </main>
  );
}