
import React, { useRef, useEffect } from 'react';
import { MapPoint, Empire, Biome } from '../types';

interface MapCanvasProps {
  points: MapPoint[][];
  empires: Empire[];
  activeBattles?: {x: number, y: number, life: number, attackerColor: string, defenderColor: string, attackerCapital?: {x: number, y: number}}[];
  onPointClick: (x: number, y: number) => void;
}

const BIOME_COLORS: Record<string, string> = {
  DEEP_SEA: '#1e3a8a',
  SEA: '#2563eb',
  BEACH: '#fde047',
  PLAINS: '#4ade80',
  FOREST: '#166534',
  MOUNTAIN: '#57534e',
  SNOW: '#f8fafc',
  DESERT: '#fbbf24'
};

const MapCanvas: React.FC<MapCanvasProps> = ({ points, empires, activeBattles = [], onPointClick }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastPointsRef = useRef<string[][]>([]);
  const animationsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const currentPoints = points.map(row => row.map(p => p.empireId || ""));
    if (lastPointsRef.current.length > 0) {
      points.forEach((row, y) => {
        row.forEach((point, x) => {
          const lastId = lastPointsRef.current[y][x];
          if (point.empireId && point.empireId !== lastId) {
            animationsRef.current.set(`${x},${y}`, 1.0);
          }
        });
      });
    }
    lastPointsRef.current = currentPoints;

    let animationFrameId: number;

    const render = () => {
      const width = points[0].length;
      const height = points.length;
      const tileSize = canvas.width / width;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 1. 地形描画
      points.forEach((row, y) => {
        row.forEach((point, x) => {
          ctx.fillStyle = BIOME_COLORS[point.biome];
          ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
          if (point.height > 0.75) {
             ctx.fillStyle = 'rgba(255,255,255,0.1)';
             ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
          }
        });
      });

      // 2. 国家領土
      points.forEach((row, y) => {
        row.forEach((point, x) => {
          if (point.empireId) {
            const empire = empires.find(e => e.id === point.empireId);
            if (empire && empire.isAlive) {
              const animKey = `${x},${y}`;
              const animIntensity = animationsRef.current.get(animKey) || 0;

              ctx.fillStyle = empire.color;
              ctx.globalAlpha = 0.4;
              ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
              
              if (animIntensity > 0) {
                ctx.fillStyle = '#ffffff';
                ctx.globalAlpha = animIntensity * 0.4;
                ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
                animationsRef.current.set(animKey, animIntensity - 0.08);
                if (animIntensity <= 0.05) animationsRef.current.delete(animKey);
              }
              
              ctx.globalAlpha = 1.0;
              ctx.strokeStyle = empire.color;
              ctx.lineWidth = 0.5;
              ctx.strokeRect(x * tileSize, y * tileSize, tileSize, tileSize);
            }
          }
        });
      });

      // 3. 戦闘演出
      activeBattles.forEach(battle => {
        ctx.save();
        const bx = battle.x * tileSize + tileSize / 2;
        const by = battle.y * tileSize + tileSize / 2;
        const lifeFactor = battle.life / 20;

        if (battle.attackerCapital) {
          const cx = battle.attackerCapital.x * tileSize + tileSize / 2;
          const cy = battle.attackerCapital.y * tileSize + tileSize / 2;
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = battle.attackerColor;
          ctx.globalAlpha = lifeFactor * 0.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.strokeStyle = battle.attackerColor;
        ctx.lineWidth = 2;
        ctx.globalAlpha = lifeFactor * 0.8;
        ctx.beginPath();
        ctx.arc(bx, by, tileSize * (2.5 - lifeFactor * 2), 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < 6; i++) {
          const angle = (Date.now() / 80 + i * Math.PI / 3) % (Math.PI * 2);
          const dist = tileSize * (0.3 + (1 - lifeFactor) * 2);
          ctx.globalAlpha = lifeFactor;
          ctx.fillStyle = i % 2 === 0 ? battle.attackerColor : '#ffffff';
          ctx.beginPath();
          ctx.arc(bx + Math.cos(angle) * dist, by + Math.sin(angle) * dist, tileSize * 0.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = lifeFactor;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, tileSize * 0.5, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
      });

      // 4. 首都の描画
      // 最強の国家を特定
      const sortedEmpires = [...empires].filter(e => e.isAlive).sort((a, b) => b.power - a.power);
      const topEmpireId = sortedEmpires[0]?.id;

      empires.forEach(emp => {
        if (emp.isAlive) {
          const bx = emp.capital.x * tileSize + tileSize / 2;
          const by = emp.capital.y * tileSize + tileSize / 2;
          const size = tileSize * 0.8;
          
          ctx.save();
          ctx.shadowBlur = 8;
          ctx.shadowColor = 'rgba(0,0,0,0.5)';
          
          if (emp.id === topEmpireId) {
            // 王冠の描画
            ctx.fillStyle = '#e9c46a'; // ゴールド
            ctx.strokeStyle = '#2c1810';
            ctx.lineWidth = 1;
            
            ctx.beginPath();
            // ベース
            ctx.rect(bx - size/2, by - size/4, size, size/2);
            // 3つのトゲ
            ctx.moveTo(bx - size/2, by - size/4);
            ctx.lineTo(bx - size/2, by - size/1.2);
            ctx.lineTo(bx - size/4, by - size/4);
            ctx.lineTo(bx, by - size/1.2);
            ctx.lineTo(bx + size/4, by - size/4);
            ctx.lineTo(bx + size/2, by - size/1.2);
            ctx.lineTo(bx + size/2, by - size/4);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            
            // 装飾の宝玉
            ctx.fillStyle = emp.color;
            ctx.beginPath();
            ctx.arc(bx, by, size/6, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // 円のマーク
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = emp.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(bx, by, size/2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            
            // 内側の小さな点
            ctx.fillStyle = emp.color;
            ctx.beginPath();
            ctx.arc(bx, by, size/4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      });

      if (animationsRef.current.size > 0 || activeBattles.length > 0) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    render();
    return () => { if (animationFrameId) cancelAnimationFrame(animationFrameId); };
  }, [points, empires, activeBattles]);

  return (
    <div className="relative group">
      <canvas
        ref={canvasRef}
        width={1000}
        height={750}
        onClick={(e) => {
          const rect = canvasRef.current?.getBoundingClientRect();
          if (!rect) return;
          const x = Math.floor((e.clientX - rect.left) / (rect.width / points[0].length));
          const y = Math.floor((e.clientY - rect.top) / (rect.height / points.length));
          onPointClick(x, y);
        }}
        className="w-full h-auto border-8 border-[#3e2418] shadow-2xl rounded-lg bg-[#1e3a8a] cursor-crosshair transition-all duration-300"
      />
      <div className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-20 bg-[url('https://www.transparenttextures.com/patterns/papyros.png')]"></div>
    </div>
  );
};

export default MapCanvas;
