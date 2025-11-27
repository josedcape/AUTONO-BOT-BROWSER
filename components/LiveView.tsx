import React, { useEffect, useRef, useState } from 'react';
import { ai, LIVE_MODEL, SYSTEM_INSTRUCTION } from '../services/gemini';
import { Visualizer } from './Visualizer';
import { LiveStatus } from '../types';
import { LiveServerMessage, Modality, Blob as GenAIBlob } from '@google/genai';
import { IconX } from './Icons';

interface LiveViewProps {
  onClose: () => void;
}

export const LiveView: React.FC<LiveViewProps> = ({ onClose }) => {
  const [status, setStatus] = useState<LiveStatus>(LiveStatus.DISCONNECTED);
  const [error, setError] = useState<string | null>(null);

  // Audio Refs
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  useEffect(() => {
    let isMounted = true;

    const initLiveSession = async () => {
      try {
        setStatus(LiveStatus.CONNECTING);
        
        // 1. Setup Audio Contexts
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        
        const inputCtx = new AudioContextClass({ sampleRate: 16000 });
        inputAudioContextRef.current = inputCtx;
        
        const outputCtx = new AudioContextClass({ sampleRate: 24000 });
        outputAudioContextRef.current = outputCtx;

        // Analysers
        const inputAnalyser = inputCtx.createAnalyser();
        inputAnalyser.fftSize = 256;
        inputAnalyserRef.current = inputAnalyser;

        const outputAnalyser = outputCtx.createAnalyser();
        outputAnalyser.fftSize = 256;
        outputAnalyserRef.current = outputAnalyser;

        // 2. Get User Media
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        // 3. Connect to Gemini Live
        const sessionPromise = ai.live.connect({
          model: LIVE_MODEL,
          callbacks: {
            onopen: () => {
              if (!isMounted) return;
              console.log("Live Session Opened");
              setStatus(LiveStatus.LISTENING);

              const source = inputCtx.createMediaStreamSource(stream);
              sourceNodeRef.current = source;
              source.connect(inputAnalyser); 

              const processor = inputCtx.createScriptProcessor(4096, 1, 1);
              scriptProcessorRef.current = processor;

              processor.onaudioprocess = (e) => {
                const inputData = e.inputBuffer.getChannelData(0);
                const pcmBlob = createBlob(inputData);
                sessionPromise.then(session => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
              };

              source.connect(processor);
              processor.connect(inputCtx.destination);
            },
            onmessage: async (message: LiveServerMessage) => {
              if (!isMounted) return;

              const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
              if (base64Audio) {
                setStatus(LiveStatus.SPEAKING);
                
                const ctx = outputAudioContextRef.current;
                if (!ctx) return;

                nextStartTimeRef.current = Math.max(
                  nextStartTimeRef.current,
                  ctx.currentTime
                );

                const audioBuffer = await decodeAudioData(
                  decode(base64Audio),
                  ctx,
                  24000,
                  1
                );

                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                
                if (outputAnalyserRef.current) {
                   source.connect(outputAnalyserRef.current);
                   outputAnalyserRef.current.connect(ctx.destination);
                } else {
                   source.connect(ctx.destination);
                }

                source.addEventListener('ended', () => {
                  sourcesRef.current.delete(source);
                  if (sourcesRef.current.size === 0) {
                      setStatus(LiveStatus.LISTENING);
                  }
                });

                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourcesRef.current.add(source);
              }

              const interrupted = message.serverContent?.interrupted;
              if (interrupted) {
                for (const src of sourcesRef.current) {
                  src.stop();
                }
                sourcesRef.current.clear();
                nextStartTimeRef.current = 0;
                setStatus(LiveStatus.LISTENING);
              }
            },
            onerror: (err) => {
              console.error("Live API Error:", err);
              if (isMounted) {
                  setError("Error de conexión");
                  setStatus(LiveStatus.ERROR);
              }
            },
            onclose: (e) => {
               console.log("Live Session Closed", e);
               if (isMounted && status !== LiveStatus.ERROR) {
                   setStatus(LiveStatus.DISCONNECTED);
               }
            }
          },
          config: {
             responseModalities: [Modality.AUDIO],
             speechConfig: {
                 voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } }
             },
             systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] }
          }
        });
        
      } catch (err) {
        console.error("Init Error", err);
        if (isMounted) {
            setError("No se pudo acceder al micrófono o conectar.");
            setStatus(LiveStatus.ERROR);
        }
      }
    };

    initLiveSession();

    return () => {
      isMounted = false;
      cleanup();
    };
  }, []);

  const cleanup = () => {
    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    scriptProcessorRef.current?.disconnect();
    sourceNodeRef.current?.disconnect();
    inputAudioContextRef.current?.close();
    outputAudioContextRef.current?.close();
  };

  function createBlob(data: Float32Array): GenAIBlob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        int16[i] = data[i] * 32768;
    }
    return {
        data: encode(new Uint8Array(int16.buffer)),
        mimeType: 'audio/pcm;rate=16000',
    };
  }

  function encode(bytes: Uint8Array) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function decode(base64: string) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  async function decodeAudioData(
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
  ): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) {
            channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
        }
    }
    return buffer;
  }

  const activeAnalyser = status === LiveStatus.SPEAKING 
    ? outputAnalyserRef.current 
    : inputAnalyserRef.current;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-xl">
      <div className="absolute top-4 right-4">
        <button 
          onClick={onClose}
          className="p-3 bg-red-500/10 text-red-400 rounded-full hover:bg-red-500/20 transition-colors border border-red-500/50"
        >
          <IconX />
        </button>
      </div>

      <div className="text-center space-y-8">
        <h2 className="text-2xl font-mono text-cyan-400 tracking-widest uppercase">
            {status}
        </h2>
        
        <div className="relative flex items-center justify-center">
             <div className="relative">
                <Visualizer 
                    isActive={status === LiveStatus.LISTENING || status === LiveStatus.SPEAKING} 
                    analyser={activeAnalyser || undefined} 
                />
                
                <div className={`absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-slate-900 border-2 transition-colors duration-300 flex items-center justify-center shadow-[0_0_30px_rgba(0,212,255,0.3)]
                    ${status === LiveStatus.LISTENING ? 'border-cyan-500 animate-[pulse_1.5s_cubic-bezier(0.4,0,0.6,1)_infinite]' : ''}
                    ${status === LiveStatus.CONNECTING ? 'border-purple-500 animate-spin' : ''}
                    ${status === LiveStatus.SPEAKING ? 'border-green-500' : ''}
                `}>
                    <div className="w-24 h-24 rounded-full bg-cyan-950/50 flex items-center justify-center">
                        {status === LiveStatus.CONNECTING ? (
                             <svg className="animate-spin h-10 w-10 text-purple-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                               <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                               <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                             </svg>
                        ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" className={`w-12 h-12 transition-colors duration-300 ${status === LiveStatus.SPEAKING ? 'text-green-400' : 'text-cyan-400'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                                <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                                <line x1="12" y1="19" x2="12" y2="23"></line>
                                <line x1="8" y1="23" x2="16" y2="23"></line>
                            </svg>
                        )}
                    </div>
                </div>
             </div>
        </div>

        {error && (
            <div className="text-red-400 max-w-md mx-auto px-4 py-2 bg-red-950/30 border border-red-500/30 rounded">
                Error: {error}
            </div>
        )}

        <p className="text-slate-400 font-mono text-sm max-w-sm mx-auto h-6">
            {status === LiveStatus.CONNECTING && "Estableciendo conexión segura..."}
            {status === LiveStatus.LISTENING && "Escuchando..."}
            {status === LiveStatus.SPEAKING && "Recibiendo transmisión..."}
        </p>
      </div>
    </div>
  );
};