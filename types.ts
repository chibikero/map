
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

export type ToolType = 'SPAWN_EMPIRE' | 'INSPECT';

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

export interface WorldState {
  points: MapPoint[][];
  empires: Empire[];
  year: number;
  history: WorldHistory[];
  isPaused: boolean;
  simulationSpeed: number;
  worldInfo: WorldInfo | null;
}

// Added to resolve errors in VisualScene.tsx and GameHUD.tsx
/**
 * Represents the current status of the game loop.
 */
export enum GameStatus {
  PLAYING = 'PLAYING',
  SUCCESS = 'SUCCESS',
  FAIL = 'FAIL',
  WIN = 'WIN'
}

// Added to resolve errors in VisualScene.tsx and GameHUD.tsx
/**
 * Represents a scene in the corridor environment with its visual and auditory attributes.
 */
export interface CorridorScene {
  id: string;
  description: string;
  ambientSound: string;
  imageUrl: string;
  visualEffect?: 'flicker' | 'blur' | 'distort' | 'red-tint' | 'upside-down' | 'none';
}
