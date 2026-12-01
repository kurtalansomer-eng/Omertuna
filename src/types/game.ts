export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'VICTORY'
  | 'GAME_OVER';

export type GameMode = 'CAMPAIGN' | 'ENDLESS';
export type PlayerCount = 1 | 2;
export type CameraPreset = 'DYNAMIC' | 'OVERHEAD' | 'LOW_ANGLE';
export type RenderQuality = '2K' | 'HIGH_FPS';

export type PowerUpType = 'WIDE' | 'MULTI' | 'FIRE' | 'LASER' | 'SLOW' | 'LIFE';

export interface PowerUpMeta {
  type: PowerUpType;
  code: string;
  label: string;
  description: string;
  color: string;
  durationSec: number;
}

export const POWERUP_CATALOG: Record<PowerUpType, PowerUpMeta> = {
  WIDE: {
    type: 'WIDE',
    code: 'GEN',
    label: 'Geniş Raket',
    description: 'Raketi 14 sn boyunca genişletir',
    color: '#00E5FF',
    durationSec: 14,
  },
  MULTI: {
    type: 'MULTI',
    code: '3X',
    label: 'Çoklu Top',
    description: 'Aktif topu 3 topa çoğaltır',
    color: '#00F59B',
    durationSec: 0,
  },
  FIRE: {
    type: 'FIRE',
    code: 'ATŞ',
    label: 'Plazma Ateşi',
    description: '10 sn boyunca tuğlaları delip geçer',
    color: '#FF7A00',
    durationSec: 10,
  },
  LASER: {
    type: 'LASER',
    code: 'LZR',
    label: 'Çift Lazer',
    description: '12 sn boyunca enerji ışını ateşler',
    color: '#FF2A85',
    durationSec: 12,
  },
  SLOW: {
    type: 'SLOW',
    code: 'YVŞ',
    label: 'Zaman Freni',
    description: '10 sn boyunca top hızını düşürür',
    color: '#3B82F6',
    durationSec: 10,
  },
  LIFE: {
    type: 'LIFE',
    code: '+1',
    label: 'Ekstra Hak',
    description: 'Anında +1 can hakkı ekler',
    color: '#FFE600',
    durationSec: 0,
  },
};

export type BallSkinId =
  | 'TITANIUM'
  | 'PLASMA_CORE'
  | 'SOLAR_GOLD'
  | 'CRYSTAL_PRISM'
  | 'OBSIDIAN_VOLT'
  | 'NEBULA_ORBIT';

export interface BallSkinMeta {
  id: BallSkinId;
  name: string;
  subtitle: string;
  primaryColor: string;
  accentColor: string;
  emissiveColor: string;
}

export const BALL_SKINS: Record<BallSkinId, BallSkinMeta> = {
  TITANIUM: {
    id: 'TITANIUM',
    name: 'Titanyum Küre',
    subtitle: 'Parlak krom ve neon halkalı zırh',
    primaryColor: '#F1F5F9',
    accentColor: '#00E5FF',
    emissiveColor: '#00B8FF',
  },
  PLASMA_CORE: {
    id: 'PLASMA_CORE',
    name: 'Plazma Çekirdeği',
    subtitle: 'Jeodezik kafes içinde canlı enerji küresi',
    primaryColor: '#00F0FF',
    accentColor: '#A5F3FC',
    emissiveColor: '#00D4FF',
  },
  SOLAR_GOLD: {
    id: 'SOLAR_GOLD',
    name: 'Altın Reaktör',
    subtitle: 'Çift jiroskop halkalı güneş çekirdeği',
    primaryColor: '#FFB800',
    accentColor: '#FFF59D',
    emissiveColor: '#FF8A00',
  },
  CRYSTAL_PRISM: {
    id: 'CRYSTAL_PRISM',
    name: 'Kristal Prizma',
    subtitle: 'Yönlü safir kesim elmas çekirdek',
    primaryColor: '#38BDF8',
    accentColor: '#E0F2FE',
    emissiveColor: '#2979FF',
  },
  OBSIDIAN_VOLT: {
    id: 'OBSIDIAN_VOLT',
    name: 'Volkanik Çekirdek',
    subtitle: 'Koyu obsidyen ve kor enerji kuşağı',
    primaryColor: '#27273A',
    accentColor: '#FF2A6D',
    emissiveColor: '#FF1744',
  },
  NEBULA_ORBIT: {
    id: 'NEBULA_ORBIT',
    name: 'Galaksi Uydusu',
    subtitle: 'Eğik gezegen halkalı mor uydu',
    primaryColor: '#C026D3',
    accentColor: '#FF66C4',
    emissiveColor: '#D500F9',
  },
};

export type ThemeId =
  | 'OBSIDIAN_STUDIO'
  | 'ALABASTER_GALLERY'
  | 'ARCTIC_ICE'
  | 'VOLCANIC_FORGE';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  sceneBg: string;
  floorColor: string;
  gridColor: string;
  floorAccentColor: string;
  railColor: string;
  railTrimColor: string;
  keyLightColor: string;
  rimLightColor: string;
  hemiSkyColor: string;
  hemiGroundColor: string;
  p1Accent: string;
  p2Accent: string;
  uiBg: string;
  swatchColor: string;
}

export const GAME_THEMES: Record<ThemeId, ThemePalette> = {
  OBSIDIAN_STUDIO: {
    id: 'OBSIDIAN_STUDIO',
    name: 'Prizma Stüdyo',
    sceneBg: '#0B1022',
    floorColor: '#131C36',
    gridColor: '#2B3F72',
    floorAccentColor: '#00E5FF',
    railColor: '#2B3759',
    railTrimColor: '#00E5FF',
    keyLightColor: '#FFF9F0',
    rimLightColor: '#A855F7',
    hemiSkyColor: '#7DD3FC',
    hemiGroundColor: '#1E1B4B',
    p1Accent: '#00E5FF',
    p2Accent: '#FF7A00',
    uiBg: '#0B1022',
    swatchColor: '#00E5FF',
  },
  ALABASTER_GALLERY: {
    id: 'ALABASTER_GALLERY',
    name: 'Aydınlık Galeri',
    sceneBg: '#CBDDF2',
    floorColor: '#EBF2FA',
    gridColor: '#8FB1D9',
    floorAccentColor: '#2979FF',
    railColor: '#3B5273',
    railTrimColor: '#FF7A00',
    keyLightColor: '#FFFBEB',
    rimLightColor: '#38BDF8',
    hemiSkyColor: '#FFFFFF',
    hemiGroundColor: '#64748B',
    p1Accent: '#0091EA',
    p2Accent: '#FF5722',
    uiBg: '#1E293B',
    swatchColor: '#E2E8F0',
  },
  ARCTIC_ICE: {
    id: 'ARCTIC_ICE',
    name: 'Kutup Kristali',
    sceneBg: '#071F33',
    floorColor: '#0E334F',
    gridColor: '#1F6A96',
    floorAccentColor: '#00F5D4',
    railColor: '#27597A',
    railTrimColor: '#00F5D4',
    keyLightColor: '#F0FDFA',
    rimLightColor: '#38BDF8',
    hemiSkyColor: '#A5F3FC',
    hemiGroundColor: '#082F49',
    p1Accent: '#00F5D4',
    p2Accent: '#FF2A85',
    uiBg: '#071F33',
    swatchColor: '#00F5D4',
  },
  VOLCANIC_FORGE: {
    id: 'VOLCANIC_FORGE',
    name: 'Süpernova Döküm',
    sceneBg: '#1D0A18',
    floorColor: '#2E1226',
    gridColor: '#6E264E',
    floorAccentColor: '#FFB800',
    railColor: '#52223C',
    railTrimColor: '#FF7A00',
    keyLightColor: '#FFF0D6',
    rimLightColor: '#FF2A6D',
    hemiSkyColor: '#FDBA74',
    hemiGroundColor: '#2D0F1E',
    p1Accent: '#00E5FF',
    p2Accent: '#FFB800',
    uiBg: '#1D0A18',
    swatchColor: '#FF7A00',
  },
};

export interface BrickData {
  id: number;
  x: number;
  z: number;
  w: number;
  d: number;
  hp: number;
  maxHp: 1 | 2;
  color: string;
  points: number;
}

export interface ActiveBuffs {
  wideRemaining: number;
  fireRemaining: number;
  laserRemaining: number;
  slowRemaining: number;
}

export interface LevelConfig {
  levelNumber: number;
  name: string;
  rows: number;
  cols: number;
  baseBallSpeed: number;
  paddleWidth: number;
  dropChance: number;
  bricks: BrickData[];
}

export interface PlayerHudState {
  score: number;
  lives: number;
  buffs: ActiveBuffs;
  hasStuckBall: boolean;
  eliminated: boolean;
}

export interface HudSnapshot {
  p1: PlayerHudState;
  p2: PlayerHudState;
  level: number;
  levelName: string;
  rowCount: number;
  bricksLeft: number;
  totalBricks: number;
  physicsHz: number;
  renderFps: number;
  renderResolution: string;
}

export interface HighScoreEntry {
  id: string;
  name: string;
  score: number;
  mode: GameMode;
  playerCount: PlayerCount;
  levelReached: number;
  wonCampaign: boolean;
  dateIso: string;
}

export const ARENA_HALF_W = 11;
export const ARENA_HALF_D = 15;
export const P1_PADDLE_Z = 13.0;
export const P2_PADDLE_Z = -13.0;
export const PHYSICS_FPS = 200;
export const LIVES_PER_LEVEL = 3;
export const MAX_LIVES = 5;
export const TOTAL_CAMPAIGN_LEVELS = 10;
