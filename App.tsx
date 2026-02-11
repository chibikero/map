
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { WorldState, MapPoint, Empire, Biome, ToolType, MapConfig, WorldInfo } from './types.ts';
import { generateWorldLore, generateLocationLore } from './services/geminiService.ts';
import MapCanvas from './components/MapCanvas.tsx';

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

const SPEED_OPTIONS = [
  { label: '1x', interval: 200 },
  { label: '2x', interval: 100 },
  { label: '4x', interval: 50 },
  { label: '8x', interval: 20 },
];

const App: React.FC = () => {
  const [config, setConfig] = useState<MapConfig>({ seed: Math.floor(Math.random() * 1000000), resolution: 60, islandMode: true, roughness: 0.5 });
  const [currentSpeedIdx, setCurrentSpeedIdx] = useState(1);
  const [world, setWorld] = useState<WorldState>({
    points: generatePoints({ seed: 123, resolution: 60, islandMode: true, roughness: 0.5 }),
    empires: [],
    year: 1,
    history: [{ year: 1, event: "始まりの霧の中から世界が現れた。" }],
    isPaused: true,
    simulationSpeed: SPEED_OPTIONS[1].interval,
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
  
  const [mobileMenu, setMobileMenu] = useState<'NONE' | 'EMPIRES' | 'HISTORY' | 'TOOLS' | 'GITHUB'>('NONE');
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const toggleSpeed = () => {
    const nextIdx = (currentSpeedIdx + 1) % SPEED_OPTIONS.length;
    setCurrentSpeedIdx(nextIdx);
    setWorld(prev => ({ ...prev, simulationSpeed: SPEED_OPTIONS[nextIdx].interval }));
  };

  const initWorld = useCallback(async () => {
    setIsGenerating(true);
    setIsGameOver(false);
    setActiveBattles([]);
    setMobileMenu('NONE');
    const newPoints = generatePoints(config);
    try {
      const info = await generateWorldLore(`Seed:${config.seed}, Island:${config.islandMode}`);
      setWorld(prev => ({
        ...prev,
        points: newPoints,
        empires: [],
        year: 1,
        worldInfo: info,
        history: [{ year: 1, event: `${info.worldName}の歴史が今、幕を開ける。` }]
      }));
    } catch (e) {
      console.error("Lore generation failed", e);
      setWorld(prev => ({
        ...prev,
        points: newPoints,
        empires: [],
        year: 1,
        worldInfo: { worldName: "名もなき大地", currentEraName: "混沌の紀", historySummary: "AIとの接続に失敗しましたが、世界は息づいています。", majorCities: [] },
        history: [{ year: 1, event: `新しい世界が誕生した。` }]
      }));
    } finally {
      setIsGenerating(false);
    }
  }, [config]);

  useEffect(() => { initWorld(); }, [config.seed]);

  const rankedEmpires = useMemo(() => {
    return [...world.empires].sort((a, b) => b.power - a.power);
  }, [world.empires]);

  const shareToGitHub = async () => {
    const markdown = `# 🌍 ${world.worldInfo?.worldName || 'CHIBIKERO World'} - 第${world.year}紀 興亡録\n\n` +
      `## 📜 世界の現状\n${world.worldInfo?.historySummary || '平和な大地に国家が誕生しました。'}\n\n` +
      `## 🏰 勢力ランキング\n` +
      rankedEmpires.map((e, i) => `${i + 1}. **${e.name}** (勢力値: ${Math.floor(e.power)}) ${e.isAlive ? '✅ 生存' : '💀 滅亡'}`).join('\n') +
      `\n\n## 📖 直近の歴史\n` +
      world.history.slice(0, 10).map(h => `- **${h.year}年**: ${h.event}`).join('\n') +
      `\n\n--- \n*Generated by CHIBIKERO Fantasy Map*`;

    try {
      await navigator.clipboard.writeText(markdown);
      setCopyStatus("GitHub用の記録をコピーしました！");
      setTimeout(() => {
        setCopyStatus(null);
        window.open('https://gist.github.com/', '_blank');
      }, 1500);
    } catch (err) {
      alert("コピーに失敗しました。");
    }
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
    setActiveTool('INSPECT'); // 建国後は調査モードに戻す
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

        nextEmpires.forEach(emp => {
          if (!emp.isAlive || Math.random() > 0.3) return;
          const myPoints = [];
          for(let y=0; y<nextPoints.length; y++) for(let x=0; x<nextPoints[0].length; x++) if(nextPoints[y][x].empireId === emp.id) myPoints.push({x,y});
          if (myPoints.length > 0) {
            const src = myPoints[Math.floor(Math.random() * myPoints.length)];
            const [dx, dy] = [[0,1],[0,-1],[1,0],[-1,0]][Math.floor(Math.random()*4)];
            const tx = src.x + dx, ty = src.y + dy;
            if (tx >= 0 && tx < nextPoints[0].length && ty >= 0 && ty < nextPoints.length) {
              const target = nextPoints[ty][tx];
              if (!target.empireId) target.empireId = emp.id;
              else if (target.empireId !== emp.id && !emp.alliedIds.includes(target.empireId)) {
                const enemy = nextEmpires.find(e => e.id === target.empireId);
                if (enemy && Math.random() < (emp.power / (emp.power + enemy.power) + 0.1)) {
                  newBattles.push({ x: tx, y: ty, life: 20, attackerColor: emp.color, defenderColor: enemy.color, attackerCapital: emp.capital });
                  target.empireId = emp.id;
                  if (enemy.capital.x === tx && enemy.capital.y === ty) {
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
        });

        setActiveBattles(prev => [...prev.map(b => ({...b, life: b.life - 1})).filter(b => b.life > 0), ...newBattles]);
        const nextHistory = [...prev.history];
        newEvents.forEach(e => nextHistory.unshift({ year: prev.year, event: e }));
        return { ...prev, points: nextPoints, empires: nextEmpires, year: prev.year + 1, history: nextHistory.slice(0, 150) };
      });
    }, world.simulationSpeed);
    return () => clearInterval(timer);
  }, [world.isPaused, world.simulationSpeed, isGameOver]);

  return (
    <div className="flex flex-col md:flex-row h-screen bg-[#1a1410] text-[#f4e4bc] overflow-hidden font-serif">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-80 bg-[#2c1810] border-r border-[#3e2418] flex flex-col shadow-2xl z-[100] transition-transform duration-300 md:relative md:translate-x-0 ${mobileMenu === 'EMPIRES' ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="p-6 border-b border-white/5">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-black text-[#e9c46a] tracking-tighter uppercase font-fantasy">CHIBIKERO</h1>
            <button className="md:hidden text-2xl text-[#e9c46a]" onClick={() => setMobileMenu('NONE')}>&times;</button>
          </div>
        </div>

        {/* Desktop Tools */}
        <div className="px-6 py-4 space-y-4 border-b border-white/5 bg-black/20">
          <label className="text-[10px] text-[#e9c46a] font-bold uppercase tracking-widest block">神の権能</label>
          <div className="grid grid-cols-2 gap-2">
            <button 
              onClick={() => setActiveTool('INSPECT')}
              className={`py-2 px-3 rounded flex flex-col items-center gap-1 border transition-all ${activeTool === 'INSPECT' ? 'bg-[#e9c46a] text-[#2c1810] border-[#e9c46a] shadow-[0_0_15px_rgba(233,196,106,0.3)]' : 'bg-[#3e2418] border-white/10 hover:bg-[#4e3428]'}`}
            >
              <i className="fas fa-search text-xs"></i>
              <span className="text-[10px] font-bold">地名調査</span>
            </button>
            <button 
              onClick={() => setActiveTool('SPAWN_EMPIRE')}
              className={`py-2 px-3 rounded flex flex-col items-center gap-1 border transition-all ${activeTool === 'SPAWN_EMPIRE' ? 'bg-[#e9c46a] text-[#2c1810] border-[#e9c46a] shadow-[0_0_15px_rgba(233,196,106,0.3)]' : 'bg-[#3e2418] border-white/10 hover:bg-[#4e3428]'}`}
            >
              <i className="fas fa-crown text-xs"></i>
              <span className="text-[10px] font-bold">国家建国</span>
            </button>
          </div>
          <p className="text-[9px] text-[#e9c46a]/60 text-center italic">
            {activeTool === 'SPAWN_EMPIRE' ? "地図の空いている場所をクリックして建国" : "地図をクリックして土地の伝説を調査"}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2 custom-scrollbar">
          <label className="text-[10px] text-[#e9c46a] font-bold uppercase tracking-widest mb-2 block">勢力分布</label>
          {rankedEmpires.map((emp, i) => (
            <div key={emp.id} className={`p-3 bg-black/40 border-l-4 transition-all ${emp.isAlive ? 'hover:bg-black/60' : 'opacity-20 grayscale'}`} style={{ borderLeftColor: emp.color }}>
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-bold truncate pr-2 flex items-center">
                  {i === 0 && emp.isAlive && <i className="fas fa-crown text-[#e9c46a] mr-1"></i>}
                  {emp.name}
                </span>
                <span className="text-[10px] font-mono text-[#e9c46a] font-bold">{Math.floor(emp.power)}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="p-6 border-t border-white/5 space-y-4">
           <button onClick={shareToGitHub} className="w-full flex items-center justify-center gap-2 bg-[#24292e] hover:bg-[#2f363d] text-white text-[10px] font-bold py-3 rounded transition-colors uppercase tracking-widest">
             <i className="fab fa-github"></i> GitHubに世界を記録
           </button>
           {copyStatus && <p className="text-[10px] text-green-400 text-center animate-pulse">{copyStatus}</p>}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative min-w-0">
        <header className="flex justify-between items-center p-4 md:p-8 bg-black/20 backdrop-blur-sm z-10">
          <div>
            <h2 className="text-3xl md:text-5xl font-black text-white font-fantasy">{world.year}年</h2>
            <p className="text-[10px] md:text-xs text-[#e9c46a]/60 italic">「{world.worldInfo?.worldName || 'Loading...'}」</p>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            <div className="flex items-center gap-1 bg-[#2c1810] p-1 rounded-full border border-white/10 shadow-inner">
              <button 
                onClick={toggleSpeed} 
                className="px-3 py-1.5 bg-[#e9c46a] text-[#2c1810] text-[10px] font-black rounded-full hover:brightness-110 transition-all flex items-center gap-1"
              >
                <i className="fas fa-forward"></i>
                {SPEED_OPTIONS[currentSpeedIdx].label}
              </button>
            </div>
            
            <button onClick={initWorld} className="p-2 md:px-4 md:py-2 bg-[#3e2418] rounded border border-white/10 text-xs hover:bg-[#4e3428]"><i className="fas fa-redo"></i></button>
            
            <button onClick={() => setWorld(p => ({ ...p, isPaused: !p.isPaused }))} className={`px-4 py-2 font-bold rounded border-2 text-xs transition-all shadow-lg ${world.isPaused ? 'bg-[#e9c46a] text-[#2c1810] border-[#e9c46a]' : 'bg-red-900/80 text-white border-red-500 animate-pulse'}`}>
              {world.isPaused ? '運命を進める' : '時間を止める'}
            </button>
          </div>
        </header>

        <div className="flex-1 flex items-center justify-center relative p-2 md:p-4 overflow-hidden touch-none">
          {isGenerating ? (
            <div className="text-center animate-pulse text-[#e9c46a]"><i className="fas fa-spinner fa-spin text-3xl mb-4"></i><p className="text-xs font-bold">世界を創造中...</p></div>
          ) : (
            <MapCanvas points={world.points} empires={world.empires} activeBattles={activeBattles} onPointClick={async (x, y) => {
              if (isGameOver) return;
              const point = world.points[y][x];
              if (activeTool === 'INSPECT') {
                setSelectedPoint(point);
                setPointLore(await generateLocationLore(point.biome, world.worldInfo?.worldName || "世界"));
              } else if (activeTool === 'SPAWN_EMPIRE' && !point.empireId) {
                setNamingCoords({ x, y });
              }
            }} />
          )}

          {namingCoords && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-md z-[110] flex items-center justify-center p-4">
              <div className="parchment-bg p-8 border-4 border-[#3e2418] max-w-sm w-full shadow-2xl">
                <h3 className="text-xl font-black text-[#2c1810] mb-4 font-fantasy">建国の聖典</h3>
                <input autoFocus type="text" placeholder="国家の御名..." value={empireInputName} onChange={(e) => setEmpireInputName(e.target.value)} className="w-full bg-transparent border-b-2 border-[#3e2418] p-2 mb-6 focus:outline-none text-[#2c1810] font-bold" />
                <div className="flex gap-2">
                  <button onClick={() => spawnEmpire(namingCoords.x, namingCoords.y, empireInputName)} className="flex-1 bg-[#3e2418] text-[#f4e4bc] py-2 font-bold">建国</button>
                  <button onClick={() => setNamingCoords(null)} className="flex-1 border-2 border-[#3e2418] text-[#2c1810] py-2 font-bold">中断</button>
                </div>
              </div>
            </div>
          )}

          {selectedPoint && (
            <div className="absolute bottom-4 inset-x-4 md:left-1/2 md:-translate-x-1/2 parchment-bg p-4 md:p-6 md:w-96 shadow-2xl border-2 border-[#3e2418] z-[120] text-[#2c1810]">
               <button onClick={() => setSelectedPoint(null)} className="absolute top-1 right-2 text-xl">&times;</button>
               <h4 className="text-sm font-black border-b border-[#3e2418]/20 mb-2 font-fantasy uppercase tracking-widest">{selectedPoint.biome}</h4>
               <p className="text-xs italic leading-relaxed">「{pointLore}」</p>
            </div>
          )}
        </div>

        {/* Mobile Nav */}
        <nav className="md:hidden h-16 bg-[#2c1810] border-t border-[#3e2418] flex items-center z-[90]">
          <button onClick={() => setMobileMenu('EMPIRES')} className={`flex-1 text-[10px] font-bold flex flex-col items-center gap-1 ${mobileMenu === 'EMPIRES' ? 'text-[#e9c46a]' : 'text-gray-500'}`}><i className="fas fa-crown"></i>勢力</button>
          <button onClick={() => { setActiveTool(t => t === 'INSPECT' ? 'SPAWN_EMPIRE' : 'INSPECT'); setMobileMenu('NONE'); }} className={`flex-1 text-[10px] font-bold flex flex-col items-center gap-1 ${activeTool === 'SPAWN_EMPIRE' ? 'text-[#e9c46a]' : 'text-gray-500'}`}><i className="fas fa-magic"></i>建国/調査</button>
          <button onClick={() => setMobileMenu('HISTORY')} className={`flex-1 text-[10px] font-bold flex flex-col items-center gap-1 ${mobileMenu === 'HISTORY' ? 'text-[#e9c46a]' : 'text-gray-500'}`}><i className="fas fa-scroll"></i>歴史</button>
          <button onClick={shareToGitHub} className="flex-1 text-[10px] font-bold text-gray-500 flex flex-col items-center gap-1"><i className="fab fa-github"></i>GitHub</button>
        </nav>
      </main>

      {/* History Drawer */}
      <aside className={`fixed inset-y-0 right-0 w-80 bg-[#2c1810] border-l border-[#3e2418] flex flex-col z-[100] transition-transform duration-300 md:relative md:translate-x-0 ${mobileMenu === 'HISTORY' ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}`}>
        <div className="p-6 border-b border-white/5 flex justify-between items-center">
          <h3 className="text-[10px] font-bold text-[#e9c46a] uppercase tracking-widest">歴史の興亡録</h3>
          <button className="md:hidden text-2xl text-[#e9c46a]" onClick={() => setMobileMenu('NONE')}>&times;</button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 text-[11px] custom-scrollbar">
          {world.history.map((h, i) => (
            <div key={i} className="flex gap-3 pb-2 border-b border-white/5">
              <span className="text-[#e9c46a] font-mono font-bold">{h.year}</span>
              <p className="text-gray-400 leading-snug">{h.event}</p>
            </div>
          ))}
        </div>
      </aside>

      {mobileMenu !== 'NONE' && <div className="md:hidden fixed inset-0 bg-black/60 z-[95]" onClick={() => setMobileMenu('NONE')} />}

      <style>{`
        .parchment-bg { background-color: #f4e4bc; background-image: url("https://www.transparenttextures.com/patterns/papyros.png"); }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #3e2418; border-radius: 2px; }
      `}</style>
    </div>
  );
};

export default App;
