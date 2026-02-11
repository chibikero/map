
import React from 'react';
import { GameStatus, CorridorScene } from '../types';

interface GameHUDProps {
  exitNumber: number;
  status: GameStatus;
  scene?: CorridorScene;
  onAction: (action: 'forward' | 'backward') => void;
  isLoading: boolean;
}

const GameHUD: React.FC<GameHUDProps> = ({ exitNumber, status, scene, onAction, isLoading }) => {
  const isFallback = scene?.id.startsWith('fallback-');

  return (
    <div className="absolute inset-0 flex flex-col pointer-events-none p-8 z-20">
      {/* Top Bar */}
      <div className="flex justify-between items-start w-full">
        <div className="bg-black/80 p-4 border border-white/20 backdrop-blur-sm">
          <h1 className="text-2xl font-bold tracking-tighter">{exitNumber}番出口</h1>
          <p className="text-[10px] text-gray-400">地下鉄駅構内 01号通路</p>
        </div>
        
        <div className="bg-black/80 p-4 border border-white/20 backdrop-blur-sm text-right flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isLoading ? 'bg-yellow-500 animate-pulse' : (isFallback ? 'bg-orange-500' : 'bg-green-500')}`} />
            <p className="text-xs font-bold uppercase tracking-widest">
              {isLoading ? '同期中...' : (isFallback ? 'オフライン/制限モード' : 'ライブ配信')}
            </p>
          </div>
          {isFallback && <p className="text-[8px] text-orange-400">API制限のためローカルデータで動作中</p>}
          <p className="text-[10px] text-gray-400 mt-1">{new Date().toLocaleTimeString()}</p>
        </div>
      </div>

      {/* Center - Status Message */}
      <div className="flex-1 flex flex-col items-center justify-center">
        {status === GameStatus.FAIL && (
          <div className="bg-red-900/90 text-white px-8 py-6 border-2 border-red-500 animate-bounce backdrop-blur-md pointer-events-auto text-center">
            <h2 className="text-3xl font-black mb-2">異変を見逃した</h2>
            <p className="text-sm text-gray-200">引き返さなかったため、通路がリセットされました。0番出口に戻ります。</p>
          </div>
        )}
        {status === GameStatus.SUCCESS && !isLoading && (
          <div className="bg-green-900/80 text-white px-6 py-2 border border-green-500 animate-pulse backdrop-blur-sm">
            <p className="text-xs uppercase tracking-widest font-bold">進捗を確認</p>
          </div>
        )}
      </div>

      {/* Bottom - Controls and Description */}
      <div className="mt-auto w-full flex flex-col md:flex-row items-end justify-between gap-4">
        {/* Description Panel */}
        <div className="bg-black/80 p-6 border border-white/20 backdrop-blur-md max-w-xl flex-1 pointer-events-auto">
          {scene ? (
            <>
              <h3 className="text-lg font-bold text-yellow-500 mb-2 uppercase tracking-wide">
                <i className="fas fa-eye mr-2"></i> 観察
              </h3>
              <p className="text-sm leading-relaxed text-gray-200 h-24 overflow-y-auto pr-2 custom-scrollbar">
                {scene.description}
              </p>
              <div className="mt-4 pt-4 border-t border-white/10 flex gap-4 text-[10px] text-gray-500 italic">
                <span><i className="fas fa-volume-up mr-1"></i> {scene.ambientSound}</span>
              </div>
            </>
          ) : (
            <div className="animate-pulse h-32 flex items-center justify-center">
               <p className="text-gray-500 uppercase tracking-widest">映像入力を待機中...</p>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4 pointer-events-auto">
          <button 
            disabled={isLoading || status === GameStatus.WIN}
            onClick={() => onAction('backward')}
            className={`flex flex-col items-center justify-center w-24 h-24 border transition-all 
              ${isLoading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-white hover:text-black'} 
              bg-black/60 border-white/40 group`}
          >
            <i className="fas fa-arrow-left mb-2 text-xl group-hover:-translate-x-1 transition-transform"></i>
            <span className="text-[10px] font-bold">引き返す</span>
          </button>
          
          <button 
            disabled={isLoading || status === GameStatus.WIN}
            onClick={() => onAction('forward')}
            className={`flex flex-col items-center justify-center w-24 h-24 border transition-all 
              ${isLoading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-white hover:text-black'} 
              bg-black/60 border-white/40 group`}
          >
            <i className="fas fa-arrow-right mb-2 text-xl group-hover:translate-x-1 transition-transform"></i>
            <span className="text-[10px] font-bold">進む</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default GameHUD;
