import React, { useState, useRef, useEffect } from 'react';
import { ai, TEXT_MODEL, SYSTEM_INSTRUCTION } from '../services/gemini';
import { Message, Role } from '../types';
import { Chat, GenerateContentResponse } from "@google/genai";

interface ChatViewProps {
  onStartLive: () => void;
}

export const ChatView: React.FC<ChatViewProps> = ({ onStartLive }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init',
      role: Role.MODEL,
      text: "Sistema en línea. AUTONOBOT inicializado (Modelo: Gemini 2.5 Flash). Listo para recibir instrucciones.",
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSend = async () => {
    if ((!input.trim() && !selectedImage) || isLoading) return;

    const userMsgId = Date.now().toString();
    const newUserMsg: Message = {
      id: userMsgId,
      role: Role.USER,
      text: input,
      timestamp: new Date(),
      image: selectedImage || undefined
    };

    setMessages(prev => [...prev, newUserMsg]);
    setInput('');
    const imageToSend = selectedImage;
    setSelectedImage(null); 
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

    try {
      // Reconstruct history for context
      // Note: In a real app, you might want to persist the chat session.
      // Here we create a new session with history for simplicity and to match the previous stateless style.
      const history = messages
        .filter(m => m.id !== 'init' && !m.isStreaming)
        .map(m => {
          const parts: any[] = [];
          if (m.text) parts.push({ text: m.text });
          if (m.image) {
            const base64Data = m.image.split(',')[1];
            // Assuming jpeg/png, checking header could be more robust
            const mimeType = m.image.split(';')[0].split(':')[1];
            parts.push({ inlineData: { mimeType, data: base64Data } });
          }
          return {
            role: m.role,
            parts
          };
        });

      const chat: Chat = ai.chats.create({
        model: TEXT_MODEL,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
        history: history as any
      });

      const messageParts: any[] = [];
      if (newUserMsg.text) messageParts.push({ text: newUserMsg.text });
      if (imageToSend) {
         const base64Data = imageToSend.split(',')[1];
         const mimeType = imageToSend.split(';')[0].split(':')[1];
         messageParts.push({ inlineData: { mimeType, data: base64Data } });
      }

      const result = await chat.sendMessageStream({ 
        message: messageParts.length === 1 && messageParts[0].text ? messageParts[0].text : messageParts 
      });

      let fullText = '';
      for await (const chunk of result) {
        const c = chunk as GenerateContentResponse;
        const textChunk = c.text || '';
        fullText += textChunk;
        
        setMessages(prev => prev.map(msg => 
          msg.id === modelMsgId 
            ? { ...msg, text: fullText }
            : msg
        ));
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

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200 font-sans relative overflow-hidden">
      {/* Background Decorative Grid */}
      <div className="absolute inset-0 z-0 opacity-10 pointer-events-none" 
           style={{ 
             backgroundImage: 'linear-gradient(#06b6d4 1px, transparent 1px), linear-gradient(90deg, #06b6d4 1px, transparent 1px)', 
             backgroundSize: '40px 40px' 
           }}>
      </div>

      {/* Header */}
      <header className="z-10 p-4 border-b border-cyan-900/50 bg-slate-950/80 backdrop-blur-md flex items-center justify-between shadow-[0_0_20px_rgba(6,182,212,0.1)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-950 flex items-center justify-center border border-cyan-500/30">
             <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V11a2 2 0 0 0 2 2h2a2 2 0 1 1 0 4h-2a2 2 0 0 1-2-2v-3.27A2 2 0 0 1 14 10V5.73A2 2 0 0 1 12 6a2 2 0 0 1-2-.27V10a2 2 0 0 1 2 2v3.27a2 2 0 0 1-2 1.73H8a2 2 0 1 1 0-4h2a2 2 0 0 0 2-2V5.73A2 2 0 0 1 10 4a2 2 0 0 1 2-2z"></path></svg>
          </div>
          <h1 className="text-xl font-bold font-mono tracking-widest text-cyan-50">AUTONOBOT</h1>
        </div>
        <button 
          onClick={onStartLive}
          className="flex items-center gap-2 px-4 py-2 bg-cyan-950 text-cyan-400 rounded hover:bg-cyan-900 transition-all border border-cyan-500/30 font-mono text-sm"
        >
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-cyan-500"></span>
          </span>
          MODO VOZ
        </button>
      </header>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto z-10 p-4 space-y-6">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === Role.USER ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] md:max-w-[70%] space-y-2`}>
              {/* Role Label */}
              <div className={`text-xs font-mono uppercase opacity-50 mb-1 flex items-center gap-2 ${msg.role === Role.USER ? 'justify-end' : ''}`}>
                {msg.role === Role.MODEL && <span className="text-cyan-400">●</span>}
                {msg.role}
                {msg.role === Role.USER && <span className="text-slate-400">●</span>}
              </div>

              {/* Message Content */}
              <div className={`p-4 rounded-lg backdrop-blur-sm border ${
                msg.role === Role.USER 
                  ? 'bg-slate-800/50 border-slate-700 text-slate-100 rounded-tr-none' 
                  : 'bg-cyan-950/20 border-cyan-900/50 text-cyan-50 rounded-tl-none shadow-[0_0_15px_rgba(6,182,212,0.05)]'
              }`}>
                {msg.image && (
                  <img src={msg.image} alt="User upload" className="max-w-full h-auto rounded mb-3 border border-white/10" />
                )}
                <div className="whitespace-pre-wrap font-mono text-sm md:text-base leading-relaxed">
                  {msg.text}
                </div>
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="z-20 p-4 bg-slate-950/90 border-t border-cyan-900/50 backdrop-blur">
        {selectedImage && (
           <div className="mb-2 flex items-center gap-2 bg-slate-900 p-2 rounded w-fit border border-slate-700">
             <span className="text-xs text-slate-400">Imagen Adjunta</span>
             <button onClick={() => setSelectedImage(null)} className="text-red-400 hover:text-red-300">×</button>
           </div>
        )}
        <div className="max-w-4xl mx-auto flex gap-3">
          <button 
             onClick={() => fileInputRef.current?.click()}
             className="p-3 rounded bg-slate-900 text-slate-400 border border-slate-700 hover:text-cyan-400 hover:border-cyan-500/50 transition-colors"
             title="Adjuntar Imagen"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImageSelect} 
              accept="image/*" 
              className="hidden" 
            />
          </button>
          
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ingresar comando..."
            className="flex-1 bg-slate-900 border border-slate-700 rounded px-4 py-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 font-mono transition-all"
            disabled={isLoading}
          />
          
          <button
            onClick={handleSend}
            disabled={isLoading || (!input.trim() && !selectedImage)}
            className={`px-6 py-2 rounded font-bold uppercase tracking-wider font-mono transition-all ${
              isLoading || (!input.trim() && !selectedImage)
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700' 
                : 'bg-cyan-600 text-white hover:bg-cyan-500 shadow-[0_0_10px_rgba(34,211,238,0.4)] border border-cyan-400'
            }`}
          >
            {isLoading ? '...' : 'ENVIAR'}
          </button>
        </div>
      </div>
    </div>
  );
};