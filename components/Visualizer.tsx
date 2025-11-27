import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  isActive: boolean;
  analyser?: AnalyserNode;
}

export const Visualizer: React.FC<VisualizerProps> = ({ isActive, analyser }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      if (!isActive) {
        // Idle state: gentle pulse
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const time = Date.now() * 0.002;
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const radius = 30 + Math.sin(time) * 5;

        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.strokeStyle = '#00D4FF'; // --color-accent-cyan
        ctx.lineWidth = 2;
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#33DDFF';
        ctx.stroke();
        
        animationRef.current = requestAnimationFrame(draw);
        return;
      }

      if (analyser) {
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(dataArray);

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const radius = 40;
        
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.strokeStyle = '#00D4FF';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw frequency bars in a circle
        const bars = 60;
        const step = Math.floor(bufferLength / bars);
        
        for (let i = 0; i < bars; i++) {
          const value = dataArray[i * step] / 2; // Scale down
          const angle = (i / bars) * 2 * Math.PI;
          
          const x1 = centerX + Math.cos(angle) * radius;
          const y1 = centerY + Math.sin(angle) * radius;
          const x2 = centerX + Math.cos(angle) * (radius + value);
          const y2 = centerY + Math.sin(angle) * (radius + value);

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = `rgba(0, 212, 255, ${0.5 + value / 255})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isActive, analyser]);

  return (
    <canvas 
      ref={canvasRef} 
      width={300} 
      height={300} 
      className="w-64 h-64 md:w-80 md:h-80"
    />
  );
};
