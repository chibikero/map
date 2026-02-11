
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { WorldState, MapPoint, Empire, Biome, ToolType, MapConfig, WorldInfo } from './types';
import { generateWorldLore, generateLocationLore } from './services/geminiService';
import MapCanvas from './components/MapCanvas';

const createNoise = (x: number, y: number, seed: number) => {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
  return n - Math.floor(n);
};

const generatePoints = (config: MapConfig): MapPoint[][] => {
  const { seed, resolution, islandMode, roughness } = config;
  const points: MapPoint[][] = [];
  const height = Math.floor(resolution * 0.75);
  
  for (let y = 0; y < height; y++) {
    const row: MapPoint[] = [];
    for (let x = 0; x < resolution; x++) {
      let h = 0;
      let amp = 1;
      let freq = 1;
      for (let i = 0; i < 4; i++) {
        h += createNoise(x * freq * 0.1, y * freq * 0.1, seed + i) * amp;
        amp *= roughness;
        freq *= 2;
      }
      
      if (islandMode) {
        const dx = x / resolution - 0.5;
        const dy = y / height - 0.5;
        const dist = Math.sqrt(dx * dx + dy * dy) * 2;
        h = h * (1 - dist);
      }

      let biome: Biome = Biome.SEA;
      if (h < 0.15) biome = Biome.DEEP_SEA;
      else if (h < 0.3) biome = Biome.SEA;
      else if (h < 0.35) biome = Biome.BEACH;
      else if (h < 0.55) biome = Biome.PLAINS;
      else if (h < 0.75) biome = Biome.FOREST;
      else if (h < 0.9) biome = Biome.MOUNTAIN;
      else biome = Biome.SNOW;

      row.push({ x, y, height: h, biome, empireId: null });
    }
    points.push(row);
  }
  return points;
};

const DEFAULT_EMPIRE_NAMES = ["アルカディア", "バハムート連合", "ゼフィリア", "ガイア公国", "ノーチラス", "イグニス", "ルミナス", "エリュシオン", "クロノス帝国", "アトランティス"];
const EMPIRE_COLORS = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#84cc16", "#f43f5e"];

const App: React.FC = () => {
  const [config, setConfig] = useState<MapConfig>({ seed: Math.floor(Math.random() * 1000000), resolution: 60, islandMode: true, roughness: 0.5 });
  const [world, setWorld] = useState<WorldState>({
    points: generatePoints({ seed: 123, resolution: 60, islandMode: true, roughness: 0.5 }),
    empires: [],
    year: 1,
    history: [{ year: 1, event: "始まりの霧の中から世界が現れた。" }],
    isPaused: true,
    simulationSpeed: 100,
    worldInfo: null
  });

  const [activeTool, setActiveTool] = useState<ToolType>('INSPECT');
  const [selectedPoint, setSelectedPoint] = useState<MapPoint | null>(null);
  const [pointLore, setPointLore] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [namingCoords, setNamingCoords] = useState<{ x: number, y: number } | null>(null);
  const [empireInputName, setEmpireInputName] = useState("");
  const [isGameOver, setIsGameOver] = useState(false);
  const [activeBattles, setActiveBattles] = useState<{x: number, y: number, life: number, attackerColor: string, defenderColor: string, attackerCapital?: {x: number, y: number}}[]>([]);
  
  const [mobileMenu, setMobileMenu] = useState<'NONE' | 'EMPIRES' | 'HISTORY' | 'TOOLS'>('NONE');

  const initWorld = useCallback(async () => {
    setIsGenerating(true);
    setIsGameOver(false);
    setActiveBattles([]);
    setMobileMenu('NONE');
    const newPoints = generatePoints(config);
    const info = await generateWorldLore(`Seed:${config.seed}, Island:${config.islandMode}`);
    setWorld(prev => ({
      ...prev,
      points: newPoints,
      empires: [],
      year: 1,
      worldInfo: info,
      history: [{ year: 1, event: `${info.worldName}の歴史が今、幕を開ける。` }]
    }));
    setIsGenerating(false);
  }, [config]);

  useEffect(() => { initWorld(); }, [config.seed]);

  const rankedEmpires = useMemo(() => {
    return [...world.empires].sort((a, b) => b.power - a.power);
  }, [world.empires]);

  const exportWorld = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(world));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href",     dataStr);
    downloadAnchorNode.setAttribute("download", `chibikero_world_${world.year}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const spawnEmpire = (x: number, y: number, nameInput: string) => {
    const point = world.points[y][x];
    if (point.empireId) return;
    const id = Math.random().toString(36).substr(2, 9);
    const name = nameInput.trim() || DEFAULT_EMPIRE_NAMES[world.empires.length % DEFAULT_EMPIRE_NAMES.length];
    const color = EMPIRE_COLORS[world.empires.length % EMPIRE_COLORS.length];
    const newEmp: Empire = {
      id, name, color, power: 1, diplomacy: Math.floor(Math.random() * 30) + 20, isAlive: true, capital: { x, y }, alliedIds: []
    };
    setWorld(prev => {
      const nextPoints = [...prev.points.map(r => [...r])];
      nextPoints[y][x].empireId = id;
      return {
        ...prev,
        points: nextPoints,
        empires: [...prev.empires, newEmp],
        history: [{ year: prev.year, event: `${name}が(${x},${y})に建国された。` }, ...prev.history]
      };
    });
    setNamingCoords(null);
    setEmpireInputName("");
  };

  useEffect(() => {
    if (world.isPaused || isGameOver) return;
    const timer = setInterval(() => {
      setWorld(prev => {
        const nextPoints = prev.points.map(r => r.map(p => ({ ...p })));
        const nextEmpires = prev.empires.map(e => ({ ...e }));
        const newEvents: string[] = [];
        const newBattles: any[] = [];
        const aliveEmpires = nextEmpires.filter(e => e.isAlive);
        
        if (aliveEmpires.length === 0) return prev;

        const territoryCounts: Record<string, number> = {};
        nextPoints.forEach(row => row.forEach(p => {
          if (p.empireId) territoryCounts[p.empireId] = (territoryCounts[p.empireId] || 0) + 1;
        }));
        nextEmpires.forEach(emp => {
          emp.power = territoryCounts[emp.id] || 0;
          if (emp.power === 0 && emp.isAlive) {
            emp.isAlive = false;
            newEvents.push(`${emp.name}の全領土が失われ、国家は崩壊した。`);
          }
        });

        const sortedByPower = [...aliveEmpires].sort((a, b) => b.power - a.power);
        const topEmpireId = sortedByPower[0]?.id;

        if (prev.year > 50 && aliveEmpires.length === 1) {
          setIsGameOver(true);
          newEvents.push(`${aliveEmpires[0].name}が世界のすべてを手に入れた。`);
        }

        if (Math.random() > 0.998 && aliveEmpires.length > 2) {
          const e1 = aliveEmpires[Math.floor(Math.random() * aliveEmpires.length)];
          const e2 = aliveEmpires[Math.floor(Math.random() * aliveEmpires.length)];
          
          if (e1.id !== e2.id && e1.id !== topEmpireId && e2.id !== topEmpireId && !e1.alliedIds.includes(e2.id)) {
            let areNeighbors = false;
            for (let y = 0; y < nextPoints.length; y++) {
              for (let x = 0; x < nextPoints[0].length; x++) {
                if (nextPoints[y][x].empireId === e1.id) {
                  const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
                  for (const [dx, dy] of dirs) {
                    const nx = x + dx, ny = y + dy;
                    if (nx >= 0 && nx < nextPoints[0].length && ny >= 0 && ny < nextPoints.length) {
                      if (nextPoints[ny][nx].empireId === e2.id) {
                        areNeighbors = true;
                        break;
                      }
                    }
                  }
                }
                if (areNeighbors) break;
              }
              if (areNeighbors) break;
            }

            if (areNeighbors) {
              const avgDiplomacy = (e1.diplomacy + e2.diplomacy) / 2;
              const topEmp = nextEmpires.find(e => e.id === topEmpireId);
              const powerGapToTop = (topEmp?.power || 0) / (e1.power + e2.power + 1);
              const allianceChance = (avgDiplomacy / 200) * (powerGapToTop > 1.5 ? 2.0 : 0.6);
              
              if (avgDiplomacy > 45 && Math.random() < allianceChance) {
                e1.alliedIds.push(e2.id);
                e2.alliedIds.push(e1.id);
                newEvents.push(`${e1.name}と${e2.name}は、${topEmp?.name}の脅威に対抗すべく同盟を結んだ。`);
              }
            }
          }
        }

        nextEmpires.forEach(emp => {
          if (!emp.isAlive) return;
          if (Math.random() > 0.9998) { 
            const myPoints = [];
            for(let y=0; y<nextPoints.length; y++) for(let x=0; x<nextPoints[0].length; x++) if(nextPoints[y][x].empireId === emp.id) myPoints.push({x,y});
            if (myPoints.length > 20) {
              const targetTile = myPoints[Math.floor(Math.random() * myPoints.length)];
              if (targetTile.x !== emp.capital.x || targetTile.y !== emp.capital.y) {
                nextPoints[targetTile.y][targetTile.x].empireId = null;
              }
            }
          }

          if (Math.random() > 0.3) return;
          const myPoints = [];
          for(let y=0; y<nextPoints.length; y++) for(let x=0; x<nextPoints[0].length; x++) if(nextPoints[y][x].empireId === emp.id) myPoints.push({x,y});
          
          if (myPoints.length > 0) {
            const src = myPoints[Math.floor(Math.random() * myPoints.length)];
            const dirs = [[0,1],[0,-1],[1,0],[-1,0]];
            const [dx, dy] = dirs[Math.floor(Math.random()*4)];
            const tx = src.x + dx, ty = src.y + dy;

            if (tx >= 0 && tx < nextPoints[0].length && ty >= 0 && ty < nextPoints.length) {
              const target = nextPoints[ty][tx];
              if (!target.empireId) {
                target.empireId = emp.id;
              } else if (target.empireId !== emp.id) {
                if (emp.alliedIds.includes(target.empireId)) return;
                const enemy = nextEmpires.find(e => e.id === target.empireId);
                if (enemy) {
                  const winChance = emp.power / (emp.power + enemy.power);
                  if (Math.random() < winChance + 0.1) {
                    newBattles.push({ x: tx, y: ty, life: 20, attackerColor: emp.color, defenderColor: enemy.color, attackerCapital: emp.capital });
                    const isCapital = enemy.capital.x === tx && enemy.capital.y === ty;
                    target.empireId = emp.id;
                    if (isCapital) {
                      const remaining = [];
                      for(let ry=0; ry<nextPoints.length; ry++) for(let rx=0; rx<nextPoints[0].length; rx++) if(nextPoints[ry][rx].empireId === enemy.id) remaining.push({x: rx, y: ry});
                      if (remaining.length > 0) {
                        enemy.capital = remaining[Math.floor(Math.random() * remaining.length)];
                        newEvents.push(`${emp.name}が${enemy.name}の都を占拠。`);
                      }
                    }
                  }
                }
              }
            }
          }
        });

        setActiveBattles(prev => [...prev.map(b => ({...b, life: b.life - 1})).filter(b => b.life > 0), ...newBattles]);
        const nextHistory = [...prev.history];
        newEvents.forEach(e => nextHistory.unshift({ year: prev.year, event: e }));
        return { ...prev, points: nextPoints, empires: nextEmpires, year: prev.year + 1, history: nextHistory.slice(0, 150) };
      });
    }, world.simulationSpeed);
    return () => clearInterval(timer);
  }, [world.isPaused, world.simulationSpeed, isGameOver]);

  const toggleMobileMenu = (menu: 'EMPIRES' | 'HISTORY' | 'TOOLS') => {
    setMobileMenu(prev => prev === menu ? 'NONE' : menu);
  };

  return (
    <div className="flex flex-col md:flex-row h-screen bg-[#1a1410] text-[#f4e4bc] overflow-hidden font-serif">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-80 bg-[#2c1810] border-r border-[#3e2418] flex flex-col shadow-2xl z-[100] transition-transform duration-300 md:relative md:translate-x-0 ${mobileMenu === 'EMPIRES' ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="p-6 pb-2">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <h1 className="text-xl md:text-2xl font-black text-[#e9c46a] tracking-tighter uppercase font-fantasy">CHIBIKERO</h1>
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="text-[#e9c46a] opacity-50 hover:opacity-100 transition-opacity">
                <i className="fab fa-github text-lg"></i>
              </a>
            </div>
            <button className="md:hidden text-2xl text-[#e9c46a]" onClick={() => setMobileMenu('NONE')}>&times;</button>
          </div>
          
          <div className="space-y-4 bg-black/30 p-4 rounded border border-white/5 mb-4 hidden md:block">
             <label className="block text-[10px] text-[#e9c46a] font-bold uppercase tracking-widest">歴史の進行速度</label>
             <div className="flex gap-1 bg-black/20 p-1 rounded">
               {[{ label: '標準', val: 100 }, { label: '高速', val: 20 }, { label: '神速', val: 1 }].map(s => (
                 <button key={s.label} onClick={() => setWorld(p => ({ ...p, simulationSpeed: s.val }))} className={`flex-1 py-1 text-[10px] font-bold transition-all rounded ${world.simulationSpeed === s.val ? 'bg-[#e9c46a] text-[#2c1810]' : 'hover:bg-white/5 text-gray-400'}`}>{s.label}</button>
               ))}
             </div>
          </div>

          <div className="space-y-2 mb-4 hidden md:block">
            <label className="block text-[10px] text-gray-500 font-bold uppercase">神の権能</label>
            <div className="grid grid-cols-2 gap-2">
              <ToolBtn active={activeTool === 'INSPECT'} onClick={() => setActiveTool('INSPECT')} label="観察" icon="fa-eye" />
              <ToolBtn active={activeTool === 'SPAWN_EMPIRE'} onClick={() => setActiveTool('SPAWN_EMPIRE')} label="建国" icon="fa-flag" />
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col px-6 min-h-0">
          <label className="block text-[10px] text-[#e9c46a] font-bold uppercase tracking-widest mb-2 shrink-0">世界の諸勢力</label>
          <div className="flex-1 overflow-y-auto space-y-2 pb-4 custom-scrollbar">
            {rankedEmpires.map((emp, i) => (
              <div key={emp.id} className={`p-3 bg-black/40 border-l-4 transition-all ${emp.isAlive ? 'hover:bg-black/60' : 'opacity-20 grayscale'}`} style={{ borderLeftColor: emp.color }}>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold truncate pr-2 flex items-center">
                    {i === 0 && emp.isAlive && <i className="fas fa-crown text-[#e9c46a] mr-1"></i>}
                    {emp.name}
                  </span>
                  <span className="text-[10px] font-mono text-[#e9c46a] shrink-0 font-bold">{Math.floor(emp.power)}</span>
                </div>
                <div className="flex justify-between items-center text-[8px] opacity-60">
                  <span>外交: {Math.floor(emp.diplomacy)}</span>
                  {emp.alliedIds.length > 0 && <span className="text-cyan-400 font-bold">同盟中</span>}
                </div>
              </div>
            ))}
          </div>
          
          {/* Sidebar Footer with Export/Github */}
          <div className="py-4 border-t border-white/5 space-y-2 hidden md:block">
            <button onClick={exportWorld} className="w-full text-left text-[10px] font-bold text-[#e9c46a]/60 hover:text-[#e9c46a] transition-colors flex items-center gap-2">
              <i className="fas fa-download"></i> 世界データをエクスポート
            </button>
            <div className="text-[8px] text-gray-600 uppercase tracking-tighter">
              Genesis v1.2.4 • Connected to GEMINI
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative min-w-0">
        <header className="flex justify-between items-center p-4 md:p-8 bg-[#2c1810]/50 backdrop-blur-sm z-10">
          <div className="flex flex-col">
             <div className="flex items-baseline gap-2 md:gap-4">
               <span className="text-3xl md:text-5xl font-black text-white drop-shadow-lg font-fantasy">{world.year} <span className="text-base md:text-xl">年</span></span>
             </div>
             {world.worldInfo && <p className="text-[10px] md:text-xs text-[#e9c46a]/60 italic truncate max-w-[150px] md:max-w-none">「{world.worldInfo.worldName}」</p>}
          </div>
          
          <div className="flex gap-2">
            <button onClick={initWorld} title="再創造" className="p-2 md:px-4 md:py-2 bg-[#3e2418] rounded border border-white/10 text-xs hover:bg-[#4e3428]"><i className="fas fa-redo md:hidden"></i><span className="hidden md:inline">世界を再創造</span></button>
            <button onClick={() => setWorld(p => ({ ...p, isPaused: !p.isPaused }))} disabled={isGameOver} className={`px-4 py-2 md:px-8 md:py-3 font-bold rounded shadow-xl transition-all flex items-center gap-2 border-2 text-xs ${world.isPaused ? 'bg-[#e9c46a] text-[#2c1810] border-[#e9c46a]' : 'bg-red-900/80 text-white border-red-500 animate-pulse'}`}>
              <i className={`fas ${world.isPaused ? 'fa-play' : 'fa-pause'}`}></i>
              <span className="hidden md:inline">{world.isPaused ? '刻を進める' : '静止'}</span>
            </button>
          </div>
        </header>

        {/* Map Area */}
        <div className="flex-1 flex items-center justify-center relative p-2 md:p-4 overflow-hidden touch-none">
          {isGenerating ? (
            <div className="text-center animate-pulse">
              <div className="w-12 h-12 border-4 border-[#e9c46a] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-xs font-bold text-[#e9c46a]">世界を編集中...</p>
            </div>
          ) : (
            <div className="w-full h-full max-w-full max-h-full flex items-center justify-center">
               <MapCanvas points={world.points} empires={world.empires} activeBattles={activeBattles} onPointClick={async (x, y) => {
                if (isGameOver) return;
                const point = world.points[y][x];
                if (activeTool === 'INSPECT') {
                  setSelectedPoint(point);
                  setPointLore(await generateLocationLore(point.biome, world.worldInfo?.worldName || "世界"));
                } else if (activeTool === 'SPAWN_EMPIRE' && !point.empireId) setNamingCoords({ x, y });
              }} />
            </div>
          )}

          {/* Overlays */}
          {isGameOver && (
            <div className="absolute inset-0 bg-black/80 backdrop-blur-xl z-[150] flex items-center justify-center p-4">
               <div className="parchment-bg text-[#2c1810] p-6 md:p-12 border-4 md:border-8 border-[#3e2418] shadow-2xl max-w-lg w-full text-center">
                  <h2 className="text-3xl md:text-5xl font-black mb-4 font-fantasy uppercase">歴史の終焉</h2>
                  <p className="text-sm md:text-xl italic mb-8 font-serif">
                    {world.empires.find(e => e.isAlive)?.name}が覇を唱え、全ての争いは収束した。
                  </p>
                  <button onClick={initWorld} className="w-full bg-[#3e2418] text-[#f4e4bc] py-3 md:py-4 font-bold">新たな世界へ</button>
               </div>
            </div>
          )}

          {namingCoords && (
            <div className="absolute inset-x-0 bottom-0 md:inset-0 bg-black/50 md:bg-black/70 backdrop-blur-md z-[110] flex items-end md:items-center justify-center">
              <div className="parchment-bg text-[#2c1810] p-6 md:p-10 border-t-4 md:border-4 border-[#3e2418] shadow-2xl max-w-md w-full rounded-t-2xl md:rounded-none">
                <h2 className="text-xl md:text-2xl font-black mb-4 font-fantasy">建国の儀</h2>
                <input autoFocus type="text" placeholder="国家名を入力..." value={empireInputName} onChange={(e) => setEmpireInputName(e.target.value)} className="w-full bg-white/60 border-2 border-[#3e2418] p-3 md:p-4 mb-6 focus:outline-none focus:bg-white font-bold" />
                <div className="flex gap-3">
                  <button onClick={() => spawnEmpire(namingCoords.x, namingCoords.y, empireInputName)} className="flex-1 bg-[#3e2418] text-[#f4e4bc] py-3 font-bold">建国</button>
                  <button onClick={() => setNamingCoords(null)} className="flex-1 border-2 border-[#3e2418] py-3 font-bold">断念</button>
                </div>
              </div>
            </div>
          )}

          {selectedPoint && (
            <div className="absolute bottom-4 inset-x-4 md:left-1/2 md:-translate-x-1/2 parchment-bg text-[#2c1810] p-4 md:p-8 md:w-[28rem] shadow-2xl border-2 md:border-4 border-[#3e2418] z-[120] rounded-lg">
               <button onClick={() => setSelectedPoint(null)} className="absolute top-1 right-3 text-xl">&times;</button>
               <h3 className="text-base md:text-xl font-black border-b border-[#2c1810]/30 mb-1 uppercase font-fantasy">{selectedPoint.biome}</h3>
               <p className="text-xs md:text-base italic font-serif leading-relaxed">「{pointLore}」</p>
            </div>
          )}
        </div>

        {/* Mobile Navigation Bar */}
        <nav className="md:hidden flex h-16 bg-[#2c1810] border-t border-[#3e2418] z-[90]">
          <NavBtn active={mobileMenu === 'EMPIRES'} onClick={() => toggleMobileMenu('EMPIRES')} icon="fa-crown" label="勢力" />
          <NavBtn active={mobileMenu === 'TOOLS'} onClick={() => toggleMobileMenu('TOOLS')} icon="fa-magic" label="権能" />
          <NavBtn active={mobileMenu === 'HISTORY'} onClick={() => toggleMobileMenu('HISTORY')} icon="fa-scroll" label="記録" />
          <NavBtn active={false} onClick={() => window.open('https://github.com', '_blank')} icon="fa-brands fa-github" label="GitHub" />
        </nav>

        {/* Mobile Tools Quick Menu */}
        {mobileMenu === 'TOOLS' && (
          <div className="md:hidden absolute bottom-16 inset-x-0 bg-[#2c1810]/95 backdrop-blur-md p-4 border-t border-[#3e2418] z-[80] grid grid-cols-2 gap-4">
             <ToolBtn active={activeTool === 'INSPECT'} onClick={() => {setActiveTool('INSPECT'); setMobileMenu('NONE');}} label="観察" icon="fa-eye" />
             <ToolBtn active={activeTool === 'SPAWN_EMPIRE'} onClick={() => {setActiveTool('SPAWN_EMPIRE'); setMobileMenu('NONE');}} label="建国" icon="fa-flag" />
             <button onClick={exportWorld} className="col-span-2 py-2 text-[10px] font-bold text-[#e9c46a] border border-[#e9c46a]/20 rounded"><i className="fas fa-download mr-2"></i>世界をエクスポート</button>
             <div className="col-span-2 flex gap-1 bg-black/40 p-1 rounded">
               {[{ label: '標準', val: 100 }, { label: '高速', val: 20 }, { label: '神速', val: 1 }].map(s => (
                 <button key={s.label} onClick={() => setWorld(p => ({ ...p, simulationSpeed: s.val }))} className={`flex-1 py-2 text-[10px] font-bold rounded ${world.simulationSpeed === s.val ? 'bg-[#e9c46a] text-[#2c1810]' : 'text-gray-400'}`}>{s.label}</button>
               ))}
             </div>
          </div>
        )}
      </main>

      {/* History Sidebar */}
      <aside className={`fixed inset-y-0 right-0 w-80 bg-[#2c1810] border-l border-[#3e2418] p-6 flex flex-col z-[100] transition-transform duration-300 md:relative md:translate-x-0 ${mobileMenu === 'HISTORY' ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}`}>
        <div className="flex justify-between items-center mb-6 pb-2 border-b border-white/5">
          <h3 className="text-[10px] font-bold text-[#e9c46a] uppercase tracking-widest flex items-center gap-2">
            <i className="fas fa-scroll"></i> <span>興亡録</span>
          </h3>
          <button className="md:hidden text-2xl text-[#e9c46a]" onClick={() => setMobileMenu('NONE')}>&times;</button>
        </div>
        <div className="flex-1 overflow-y-auto space-y-4 text-[11px] pb-10 custom-scrollbar">
          {world.history.map((h, i) => (
            <div key={i} className={`flex gap-3 pb-2 border-b border-white/5 ${i === 0 ? 'bg-white/5 p-1 rounded' : ''}`}>
              <span className="text-[#e9c46a] font-mono font-bold shrink-0">{h.year}</span>
              <p className="text-gray-400 leading-relaxed">{h.event}</p>
            </div>
          ))}
        </div>
      </aside>

      {/* Mobile Menu Backdrop */}
      {mobileMenu !== 'NONE' && (
        <div className="md:hidden fixed inset-0 bg-black/60 z-[95]" onClick={() => setMobileMenu('NONE')} />
      )}

      <style>{`
        .parchment-bg { background-color: #f4e4bc; background-image: url("https://www.transparenttextures.com/patterns/papyros.png"); }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #3e2418; border-radius: 2px; }
        @media (max-width: 768px) {
          body { overflow: hidden; position: fixed; width: 100%; height: 100%; }
        }
      `}</style>
    </div>
  );
};

const ToolBtn = ({ active, onClick, label, icon }: any) => (
  <button onClick={onClick} className={`p-3 md:p-4 rounded border text-[10px] font-bold uppercase flex flex-col items-center gap-2 transition-all ${active ? 'bg-[#e9c46a] text-[#2c1810] border-[#e9c46a]' : 'border-[#3e2418] text-[#f4e4bc] opacity-60'}`}>
    <i className={`fas ${icon} text-base md:text-lg`}></i>{label}
  </button>
);

const NavBtn = ({ active, onClick, icon, label }: any) => (
  <button onClick={onClick} className={`flex-1 flex flex-col items-center justify-center gap-1 transition-colors ${active ? 'text-[#e9c46a]' : 'text-gray-500'}`}>
    <i className={`fas ${icon} text-lg`}></i>
    <span className="text-[10px] font-bold uppercase">{label}</span>
  </button>
);

export default App;
