
export enum Biome {
  DEEP_SEA = 'DEEP_SEA',
  SEA = 'SEA',
  BEACH = 'BEACH',
  PLAINS = 'PLAINS',
  FOREST = 'FOREST',
  MOUNTAIN = 'MOUNTAIN',
  SNOW = 'SNOW',
  DESERT = 'DESERT'
}

export type TerrainType = 'OCEAN' | 'PLAIN' | 'FOREST' | 'MOUNTAIN';

export type ToolType = 'BRUSH_PLAIN' | 'BRUSH_FOREST' | 'BRUSH_MOUNTAIN' | 'BRUSH_OCEAN' | 'SPAWN_EMPIRE' | 'ERASER' | 'INSPECT';

export interface MapPoint {
  x: number;
  y: number;
  height: number;
  biome: Biome;
  empireId: string | null;
}

export interface MapConfig {
  seed: number;
  resolution: number;
  islandMode: boolean;
  roughness: number;
}

export interface WorldInfo {
  worldName: string;
  currentEraName: string;
  historySummary: string;
  majorCities: { name: string; description: string }[];
}

export interface Empire {
  id: string;
  name: string;
  color: string;
  power: number;
  diplomacy: number;
  isAlive: boolean;
  capital: { x: number, y: number };
  description?: string;
  alliedIds: string[];
}

export interface WorldHistory {
  year: number;
  event: string;
}

// Fix: Added missing CorridorScene interface to resolve import errors in components/VisualScene.tsx and components/GameHUD.tsx
export interface CorridorScene {
  id: string;
  description: string;
  imageUrl: string;
  visualEffect?: 'flicker' | 'blur' | 'distort' | 'red-tint' | 'upside-down';
  ambientSound: string;
}

export interface WorldState {
  points: MapPoint[][];
  empires: Empire[];
  year: number;
  history: WorldHistory[];
  isPaused: boolean;
  simulationSpeed: number;
  worldInfo: WorldInfo | null;
}

export interface AIAction {
  type: 'CHANGE_TERRAIN' | 'SPAWN_EMPIRE' | 'DESTROY_EMPIRE' | 'MESSAGE';
  params: any;
  message: string;
}

export enum GameStatus {
  PLAYING = 'PLAYING',
  SUCCESS = 'SUCCESS',
  FAIL = 'FAIL',
  WIN = 'WIN'
}
