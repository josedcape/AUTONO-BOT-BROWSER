import React, { useState, useRef, useEffect } from 'react';
import { ai, TEXT_MODEL, SYSTEM_INSTRUCTION } from '../services/gemini';
import { Message, Role, ExecutionPlan, CustomAssistant } from '../types';
import { Chat, GenerateContentResponse } from "@google/genai";
import { ReasoningEngine, AIProvider } from '../services/reasoningEngine';
import { 
  IconX, 
  IconChevronDown, 
  IconRobot, 
  IconAlertTriangle,
  IconUser,
  IconPlayerPlay,
  IconMicrophone,
  IconRefresh,
  IconPlus,
  IconTrash,
  IconChart,
  IconCode,
  IconBriefcase,
  IconMedical,
  IconStar
} from './Icons';

interface ChatPanelProps {
  isVisible: boolean;
  onNavigate: (url: string) => void;
  onStartLive: () => void;
  onPlanUpdate?: (plan: ExecutionPlan | null) => void; 
  schedulerTrigger?: { instruction: string, id: string } | null;
}

interface Model {
  id: string;
  name: string;
  provider: AIProvider;
  badge?: string;
}

const MODELS: Model[] = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', provider: 'Google', badge: 'Recommended' },
  { id: 'gemini-2.0-flash-lite-preview-02-05', name: 'Gemini 2.0 Flash Lite', provider: 'Google' },
];

const STORAGE_KEY = 'autonobot_chat_history';
const ASSISTANTS_KEY = 'autonobot_assistants';

export const ChatPanel: React.FC<ChatPanelProps> = ({ isVisible, onNavigate, onStartLive, onPlanUpdate, schedulerTrigger }) => {
  // --- STATE MANAGEMENT ---
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved, (key, value) => {
          if (key === 'timestamp') return new Date(value);
          return value;
        });
      }
    } catch (error) {
      console.warn('Error loading chat history:', error);
    }
    return [{
      id: '1',
      role: Role.MODEL,
      text: "¡Hola! Soy AUTONOBOT v2.0 (Firefox Ed.). Puedo navegar, buscar y ejecutar tareas complejas con resultados reales. Escribe 'ir a google' para probar.",
      timestamp: new Date()
    }];
  });
  
  const [assistants, setAssistants] = useState<CustomAssistant[]>(() => {
    try {
      const saved = localStorage.getItem(ASSISTANTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.warn('Error loading assistants:', error);
      return [];
    }
  });

  const [inputValue, setInputValue] = useState('');
  const [selectedModel, setSelectedModel] = useState(MODELS[0].id);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  
  // Assistant Modal State
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);
  const [newAgent, setNewAgent] = useState<Partial<CustomAssistant>>({
    icon: 'robot',
    title: '',
    description: '',
    instruction: ''
  });
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const reasoningEngine = useRef(new ReasoningEngine());

  // --- EFFECTS ---

  // Handle Scheduler Trigger
  useEffect(() => {
    if (schedulerTrigger && schedulerTrigger.instruction) {
      console.log("🚀 Executing Scheduled Task:", schedulerTrigger.instruction);
      handleManualExecute(schedulerTrigger.instruction);
    }
  }, [schedulerTrigger]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch (error) {
      console.warn('Error saving chat history:', error);
    }
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(ASSISTANTS_KEY, JSON.stringify(assistants));
    } catch (error) {
      console.warn('Error saving assistants:', error);
    }
  }, [assistants]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [inputValue]);

  // --- ACTIONS ---

  const handleClearHistory = () => {
    if (window.confirm('¿Estás seguro de que quieres borrar el historial del chat?')) {
      const initialMsg: Message = {
        id: Date.now().toString(),
        role: Role.MODEL,
        text: "Historial borrado. Sistema reiniciado. ¿En qué puedo ayudarte?",
        timestamp: new Date()
      };
      setMessages([initialMsg]);
      localStorage.removeItem(STORAGE_KEY);
      if (onPlanUpdate) onPlanUpdate(null);
    }
  };

  const handleVoiceInput = () => {
    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
      }
      return;
    }

    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    if (!SpeechRecognition) {
      alert("Su navegador no soporta reconocimiento de voz.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'es-ES'; 
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = (event: any) => {
      console.error("Speech error:", event.error);
      setIsListening(false);
    };
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputValue((prev) => prev + (prev ? ' ' : '') + transcript);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  // --- ASSISTANT MANAGEMENT ---

  const handleCreateAgent = () => {
    if (!newAgent.title || !newAgent.instruction) return;
    
    const assistant: CustomAssistant = {
      id: Date.now().toString(),
      title: newAgent.title!,
      description: newAgent.description || 'Asistente personalizado',
      icon: newAgent.icon || 'robot' as any,
      instruction: newAgent.instruction!,
      createdAt: Date.now()
    };
    
    setAssistants([...assistants, assistant]);
    setIsAgentModalOpen(false);
    setNewAgent({ icon: 'robot', title: '', description: '', instruction: '' });
  };

  const handleDeleteAgent = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('¿Eliminar este agente?')) {
      setAssistants(assistants.filter(a => a.id !== id));
    }
  };

  const handleExecuteAssistant = async (assistant: CustomAssistant) => {
    await handleManualExecute(`Ejecutar Agente: ${assistant.title}`, assistant.instruction);
  };

  // --- CORE EXECUTION LOGIC ---

  const executePlan = async (plan: ExecutionPlan, modelMsgId: string) => {
     for (const step of plan.steps) {
        // Update visualization state to 'executing'
        plan.steps = plan.steps.map(s => s.id === step.id ? { ...s, status: 'executing' } : s);
        if (onPlanUpdate) onPlanUpdate({ ...plan });

        // --- NAVIGATION INTERCEPTION ---
        if (step.action === 'navigate') {
            onNavigate(step.target);
        }
        
        // --- EXECUTION ---
        await reasoningEngine.current.executeStep(step, (log) => {});

        // --- EXTRACTION HANDLER ---
        if (step.action === 'extract' && step.value) {
            const reportId = Date.now().toString() + "-report";
            const reportMsg: Message = {
                id: reportId,
                role: Role.MODEL,
                text: `📊 **REPORTE GENERADO: ${step.target}**\n\n${step.value}`,
                timestamp: new Date()
            };
            setMessages(prev => [...prev, reportMsg]);
        }

        // Mark complete
        plan.steps = plan.steps.map(s => s.id === step.id ? { ...s, status: 'completed' } : s);
        if (onPlanUpdate) onPlanUpdate({ ...plan });
     }
     
     // Final Success Message
     setMessages(prev => prev.map(msg => 
      msg.id === modelMsgId 
        ? { ...msg, text: msg.text + "\n\n✅ **Flujo completado con éxito.**" }
        : msg
    ));
  };

  const handleManualExecute = async (displayText: string, hiddenInstruction?: string) => {
    if (isLoading) return;

    const userMsgId = Date.now().toString();
    const newUserMsg: Message = {
      id: userMsgId,
      role: Role.USER,
      text: displayText,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, newUserMsg]);
    setInputValue('');
    setIsLoading(true);

    const modelMsgId = (Date.now() + 1).toString();
    const newModelMsg: Message = {
      id: modelMsgId,
      role: Role.MODEL,
      text: '',
      timestamp: new Date(),
      isStreaming: true
    };
    setMessages(prev => [...prev, newModelMsg]);

    const instructionToUse = hiddenInstruction || displayText;

    try {
      const selectedModelData = MODELS.find(m => m.id === selectedModel);
      const provider = selectedModelData?.provider || 'Google';

      // Detect Intent for complex tasks
      const isComplex = 
        instructionToUse.toLowerCase().includes('ir a') || 
        instructionToUse.toLowerCase().includes('busca') || 
        instructionToUse.toLowerCase().includes('reporte') ||
        hiddenInstruction; // If hiddenInstruction exists (agents/scheduler), force complex mode
      
      if (isComplex) {
          const plan = await reasoningEngine.current.generateExecutionPlan(instructionToUse, provider);
          
          setMessages(prev => prev.map(msg => 
            msg.id === modelMsgId 
              ? { ...msg, text: `🧠 **Planificando (${provider}):** ${plan.goal}\n\nEjecutando ${plan.steps.length} pasos...`, isStreaming: false, thoughtProcess: plan }
              : msg
          ));
          
          if (onPlanUpdate) onPlanUpdate(plan);
          await executePlan(plan, modelMsgId);

      } else {
            // Standard Chat
            const chat: Chat = ai.chats.create({
              model: selectedModel,
              config: { systemInstruction: SYSTEM_INSTRUCTION }
            });

            const result = await chat.sendMessageStream({ message: instructionToUse });
            let fullText = '';
            for await (const chunk of result) {
              const c = chunk as GenerateContentResponse;
              const textChunk = c.text || '';
              fullText += textChunk;
              setMessages(prev => prev.map(msg => 
                msg.id === modelMsgId ? { ...msg, text: fullText } : msg
              ));
            }
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => prev.map(msg => 
        msg.id === modelMsgId 
          ? { ...msg, text: `Error: ${error instanceof Error ? error.message : "Fallo de comunicación"}`, isStreaming: false }
          : msg
      ));
    } finally {
      setIsLoading(false);
      setMessages(prev => prev.map(msg => 
        msg.id === modelMsgId ? { ...msg, isStreaming: false } : msg
      ));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleManualExecute(inputValue.trim());
    }
  };

  const renderAvatar = (role: Role) => {
    let typeClass = '';
    let icon = null;

    switch (role) {
      case Role.MODEL:
        typeClass = 'message__avatar--model';
        icon = <IconRobot />;
        break;
      case Role.SYSTEM:
        typeClass = 'message__avatar--system';
        icon = <IconAlertTriangle />;
        break;
      case Role.USER:
        typeClass = 'message__avatar--user';
        icon = <IconUser />;
        break;
    }

    return (
      <div className={`message__avatar ${typeClass}`}>
        {icon}
      </div>
    );
  };

  const renderAgentIcon = (type: string) => {
    switch (type) {
      case 'medical': return <IconMedical className="text-red-400" />;
      case 'code': return <IconCode className="text-purple-400" />;
      case 'chart': return <IconChart className="text-green-400" />;
      case 'briefcase': return <IconBriefcase className="text-orange-400" />;
      case 'search': return <IconStar className="text-yellow-400" />;
      default: return <IconRobot className="text-cyan-400" />;
    }
  };

  const selectedModelData = MODELS.find(m => m.id === selectedModel) || MODELS[0];
  const groupedModels = MODELS.reduce((acc, model) => {
    if (!acc[model.provider]) acc[model.provider] = [];
    acc[model.provider].push(model);
    return acc;
  }, {} as Record<string, Model[]>);

  return (
    <aside 
      className="chat-panel"
      style={{ marginLeft: isVisible ? '0' : '-380px' }}
    >
      <header className="chat-header">
        <div className="chat-header__left">
          <span className="chat-header__status"></span>
          <h1 className="pulsar-brand text-2xl">AUTONOBOT</h1>
        </div>
        <div className="flex gap-2">
            <button 
                className="chat-header__btn hover:text-red-400 hover:bg-red-500/10"
                onClick={handleClearHistory}
                title="Borrar historial"
            >
                <IconRefresh />
            </button>
            <button 
                className="chat-header__btn hover:bg-cyan-900/30 hover:text-cyan-400"
                onClick={onStartLive}
                title="Modo Voz"
            >
                <span className="text-xs mr-2 font-mono text-cyan-500">VOZ</span>
                <IconMicrophone />
            </button>
        </div>
      </header>

      {/* Model Selector */}
      <div className="model-selector pb-0" ref={dropdownRef}>
        <button 
          className={`model-selector__dropdown ${isDropdownOpen ? 'model-selector__dropdown--open' : ''}`}
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
        >
          <span className="text-sm">⚡</span>
          <span className="flex-1 text-sm font-medium text-cyan-400 text-left">{selectedModelData.name}</span>
          <IconChevronDown className={`transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
        </button>

        {isDropdownOpen && (
          <div className="model-selector__menu z-30 max-h-64 overflow-y-auto">
              {Object.entries(groupedModels).map(([provider, models]) => (
                <div key={provider}>
                  <div className="px-4 py-2 text-xs font-bold text-slate-500 uppercase tracking-wider bg-slate-900/50 border-b border-slate-800">
                    {provider}
                  </div>
                  {models.map(model => (
                    <button
                      key={model.id}
                      className={`model-selector__option ${selectedModel === model.id ? 'model-selector__option--active' : ''}`}
                      onClick={() => {
                        setSelectedModel(model.id);
                        setIsDropdownOpen(false);
                      }}
                    >
                      <span className={`model-selector__dot ${selectedModel === model.id ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]' : 'bg-slate-600'}`}></span>
                      <span className="font-medium flex-1">{model.name}</span>
                    </button>
                  ))}
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Agents Library Section */}
      <div className="px-4 pt-2 pb-2">
         <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Biblioteca de Agentes</h3>
            <button 
              onClick={() => setIsAgentModalOpen(true)}
              className="text-cyan-400 hover:text-cyan-300 p-1 rounded hover:bg-cyan-900/30 transition-colors"
              title="Crear Nuevo Agente"
            >
               <IconPlus className="w-4 h-4" />
            </button>
         </div>
         
         {assistants.length === 0 ? (
           <div 
             onClick={() => setIsAgentModalOpen(true)}
             className="text-xs text-slate-600 italic border border-dashed border-slate-800 rounded p-2 text-center cursor-pointer hover:border-slate-600 hover:text-slate-500 transition-colors"
           >
             + Crear flujo automatizado
           </div>
         ) : (
           <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-800">
             {assistants.map(agent => (
                <div 
                  key={agent.id}
                  onClick={() => handleExecuteAssistant(agent)}
                  className="flex-shrink-0 w-24 bg-slate-800/40 border border-slate-700/50 hover:border-cyan-500/50 hover:bg-slate-800/80 rounded p-2 flex flex-col items-center gap-1 cursor-pointer group relative transition-all"
                >
                  <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                     <button 
                       onClick={(e) => handleDeleteAgent(agent.id, e)}
                       className="text-slate-500 hover:text-red-400"
                     >
                       <IconTrash className="w-3 h-3" />
                     </button>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-slate-900 flex items-center justify-center border border-slate-700">
                    {renderAgentIcon(agent.icon)}
                  </div>
                  <span className="text-[10px] font-medium text-slate-300 text-center truncate w-full">{agent.title}</span>
                </div>
             ))}
           </div>
         )}
      </div>

      <div className="chat-messages">
        {messages.map((message) => (
          <div 
            key={message.id} 
            className={`message message--${message.role}`}
          >
            {renderAvatar(message.role)}
            <div className="message__content">
               {message.text}
               {message.thoughtProcess && (
                 <div className="mt-3 p-3 bg-slate-950/50 rounded border border-cyan-900/30 text-xs font-mono">
                    <div className="text-cyan-400 font-bold mb-2 uppercase tracking-wide">Plan de Ejecución</div>
                    <ul className="space-y-1">
                      {message.thoughtProcess.steps.map(step => (
                        <li key={step.id} className="flex gap-2">
                           <span className="text-slate-500">{step.id}.</span>
                           <span className={`text-slate-300 ${step.status === 'executing' ? 'text-cyan-400 font-bold' : ''}`}>{step.description}</span>
                        </li>
                      ))}
                    </ul>
                 </div>
               )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="message message--model">
            {renderAvatar(Role.MODEL)}
            <div className="message__content">
              <span className="typing-indicator">
                <span></span><span></span><span></span>
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-container">
        <div className="chat-input-wrapper">
          <button
            className={`chat-mic-btn ${isListening ? 'chat-mic-btn--active' : ''}`}
            onClick={handleVoiceInput}
            title={isListening ? "Detener grabación" : "Grabar en español"}
            disabled={isLoading}
          >
            <IconMicrophone />
          </button>
          
          <textarea
            ref={textareaRef}
            className="chat-input"
            placeholder="Ej: 'Analiza omardent.com y extrae tratamientos'..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={isLoading}
          />
          <button 
            className="chat-send-btn"
            onClick={() => handleManualExecute(inputValue.trim())}
            disabled={!inputValue.trim() || isLoading}
            aria-label="Enviar"
          >
            <IconPlayerPlay />
          </button>
        </div>
      </div>

      {/* CREATE AGENT MODAL */}
      {isAgentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-xl shadow-2xl overflow-hidden animate-holo-pop">
            <div className="bg-slate-800/50 p-4 border-b border-slate-700 flex justify-between items-center">
              <h3 className="font-bold text-cyan-400 flex items-center gap-2">
                <IconRobot /> Crear Nuevo Agente
              </h3>
              <button onClick={() => setIsAgentModalOpen(false)} className="text-slate-400 hover:text-white">
                <IconX />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
               <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nombre del Agente</label>
                 <input 
                    type="text" 
                    value={newAgent.title}
                    onChange={(e) => setNewAgent({...newAgent, title: e.target.value})}
                    placeholder="Ej. Odontología Bot"
                    className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-sm focus:border-cyan-500 focus:outline-none"
                 />
               </div>
               
               <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Icono</label>
                 <div className="flex gap-2">
                    {['robot', 'medical', 'code', 'chart', 'briefcase', 'search'].map((icon) => (
                      <button 
                        key={icon}
                        onClick={() => setNewAgent({...newAgent, icon: icon as any})}
                        className={`p-2 rounded border ${
                          newAgent.icon === icon 
                            ? 'bg-cyan-900/50 border-cyan-500 text-cyan-400' 
                            : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-600'
                        }`}
                      >
                         {renderAgentIcon(icon)}
                      </button>
                    ))}
                 </div>
               </div>

               <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Instrucción Maestra</label>
                 <textarea 
                    value={newAgent.instruction}
                    onChange={(e) => setNewAgent({...newAgent, instruction: e.target.value})}
                    placeholder="Describe el flujo de trabajo. Ej: 'Ve a omardent.com, busca tratamientos y genera un reporte en tabla...'"
                    className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-sm focus:border-cyan-500 focus:outline-none min-h-[100px]"
                 />
               </div>
            </div>

            <div className="p-4 bg-slate-800/30 border-t border-slate-700 flex justify-end gap-2">
              <button 
                onClick={() => setIsAgentModalOpen(false)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-white"
              >
                Cancelar
              </button>
              <button 
                onClick={handleCreateAgent}
                disabled={!newAgent.title || !newAgent.instruction}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold rounded disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-[0_0_15px_rgba(6,182,212,0.4)] transition-shadow"
              >
                Guardar Agente
              </button>
            </div>
          </div>
        </div>
      )}

    </aside>
  );
};