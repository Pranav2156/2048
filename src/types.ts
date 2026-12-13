export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type PowerupType = 'SWAP' | 'REMOVE';

export interface PowerupCounts {
  undo: number;
  swap: number;
  remove: number;
}

export interface Tile {
  id: number;
  value: number;
  row: number; // 0 to 3
  col: number; // 0 to 3
  isNew?: boolean;
  isMerged?: boolean;
  deleted?: boolean;
  removing?: boolean;
  animDelayMs?: number;
  impactDir?: Direction;
  impactParity?: number; // Toggles 0/1 so consecutive blocked wall bumps always replay CSS keyframes
}

export type ThemeId =
  | 'classic'
  | 'cyberpunk'
  | 'nordic'
  | 'matcha'
  | 'sunset'
  | 'coffee'
  | 'synthwave'
  | 'midnight'
  | 'sakura'
  | 'ocean'
  | 'volcano'
  | 'royal'
  | 'gameboy'
  | 'honey'
  | 'lavender'
  | 'monochrome';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  category: 'light' | 'dark';
  previewColors: [string, string, string, string]; // 4 colors for swatch preview
  variables: Record<string, string>;
}

export type GameStatus = 'PLAYING' | 'WON' | 'GAME_OVER';

export interface ScorePopup {
  id: number;
  value: number;
}

export interface GameSnapshot {
  tiles: Tile[];
  score: number;
  status: GameStatus;
  wonAcknowledged: boolean;
  nextId: number;
}
