
import React from 'react';
import { CorridorScene } from '../types';

interface VisualSceneProps {
  scene: CorridorScene;
  isLoading: boolean;
}

const VisualScene: React.FC<VisualSceneProps> = ({ scene, isLoading }) => {
  const getEffectClasses = () => {
    if (isLoading) return 'opacity-20 blur-md scale-110';
    
    switch (scene.visualEffect) {
      case 'flicker': return 'flicker';
      case 'blur': return 'blur-sm';
      case 'distort': return 'scale-110 skew-x-1 rotate-1';
      case 'red-tint': return 'sepia hue-rotate-[320deg] saturate-150';
      case 'upside-down': return 'rotate-180';
      default: return '';
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-black flex items-center justify-center">
      {/* Background Image with Effects */}
      <div 
        className={`absolute inset-0 transition-all duration-700 ease-in-out ${getEffectClasses()}`}
        style={{
          backgroundImage: `url(${scene.imageUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: scene.visualEffect === 'red-tint' ? 'sepia(1) hue-rotate(-50deg) saturate(3)' : 'grayscale(0.8) contrast(1.2)'
        }}
      />
      
      {/* Dark Vignet */}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black opacity-60" />
      <div className="absolute inset-0 bg-gradient-to-r from-black via-transparent to-black opacity-60" />

      {/* Loading Indicator */}
      {isLoading && (
        <div className="absolute flex flex-col items-center justify-center z-10">
          <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-white text-sm tracking-widest animate-pulse">GENERATING PASSAGEWAY...</p>
        </div>
      )}

      {/* Perspective Lines (Simple CSS realization) */}
      <div className="absolute inset-0 pointer-events-none border-[1px] border-white/5 opacity-30" 
           style={{ clipPath: 'polygon(0% 0%, 50% 50%, 0% 100%, 0% 0%, 100% 0%, 50% 50%, 100% 100%, 100% 0%)' }} />
    </div>
  );
};

export default VisualScene;
