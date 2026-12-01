import {
  BALL_SKINS,
  BallSkinId,
  CameraPreset,
  GAME_THEMES,
  GameMode,
  HighScoreEntry,
  PlayerCount,
  RenderQuality,
  ThemeId,
} from '../types/game';

const HIGH_SCORES_KEY = 'kinetic_arena_3d_scores_v1';
const MUTED_KEY = 'kinetic_arena_3d_muted_v1';
const P1_SKIN_KEY = 'kinetic_arena_3d_p1_skin_v1';
const P2_SKIN_KEY = 'kinetic_arena_3d_p2_skin_v1';
const THEME_KEY = 'kinetic_arena_3d_theme_v1';
const PLAYER_COUNT_KEY = 'kinetic_arena_3d_players_v1';
const CAMERA_KEY = 'kinetic_arena_3d_camera_v1';
const QUALITY_KEY = 'kinetic_arena_3d_quality_v1';
const MAX_STORED_SCORES = 16;

export function loadHighScores(mode?: GameMode): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(HIGH_SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HighScoreEntry[];
    if (!Array.isArray(parsed)) return [];
    const filtered = mode ? parsed.filter((e) => e.mode === mode) : parsed;
    return filtered.sort((a, b) => b.score - a.score).slice(0, 5);
  } catch {
    return [];
  }
}

export function saveHighScore(entry: Omit<HighScoreEntry, 'id' | 'dateIso'>): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(HIGH_SCORES_KEY);
    const existing: HighScoreEntry[] = raw ? (JSON.parse(raw) as HighScoreEntry[]) : [];
    const safeList = Array.isArray(existing) ? existing : [];

    const newEntry: HighScoreEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: entry.name.trim().slice(0, 18) || 'OYUNCU',
      dateIso: new Date().toISOString(),
    };

    const byModeCampaign = safeList
      .filter((e) => e.mode === 'CAMPAIGN')
      .concat(newEntry.mode === 'CAMPAIGN' ? [newEntry] : [])
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    const byModeEndless = safeList
      .filter((e) => e.mode === 'ENDLESS')
      .concat(newEntry.mode === 'ENDLESS' ? [newEntry] : [])
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    const merged = [...byModeCampaign, ...byModeEndless].slice(0, MAX_STORED_SCORES);
    localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(merged));
    return loadHighScores(entry.mode);
  } catch {
    return [];
  }
}

export function getBestScore(mode: GameMode): number {
  const list = loadHighScores(mode);
  return list.length > 0 ? list[0].score : 0;
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTED_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function loadBallSkin(player: 1 | 2): BallSkinId {
  try {
    const key = player === 1 ? P1_SKIN_KEY : P2_SKIN_KEY;
    const val = localStorage.getItem(key) as BallSkinId | null;
    if (val && val in BALL_SKINS) return val;
  } catch {
    // Ignore storage errors
  }
  return player === 1 ? 'PLASMA_CORE' : 'SOLAR_GOLD';
}

export function saveBallSkin(player: 1 | 2, skin: BallSkinId): void {
  try {
    const key = player === 1 ? P1_SKIN_KEY : P2_SKIN_KEY;
    localStorage.setItem(key, skin);
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeId {
  try {
    const val = localStorage.getItem(THEME_KEY) as ThemeId | null;
    if (val && val in GAME_THEMES) return val;
  } catch {
    // Ignore storage errors
  }
  return 'OBSIDIAN_STUDIO';
}

export function saveTheme(theme: ThemeId): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadPlayerCount(): PlayerCount {
  try {
    const val = localStorage.getItem(PLAYER_COUNT_KEY);
    if (val === '1') return 1;
    if (val === '2') return 2;
  } catch {
    // Ignore storage errors
  }
  return 2;
}

export function savePlayerCount(count: PlayerCount): void {
  try {
    localStorage.setItem(PLAYER_COUNT_KEY, String(count));
  } catch {
    // Ignore storage errors
  }
}

export function loadCameraPreset(): CameraPreset {
  try {
    const val = localStorage.getItem(CAMERA_KEY) as CameraPreset | null;
    if (val === 'DYNAMIC' || val === 'OVERHEAD' || val === 'LOW_ANGLE') return val;
  } catch {
    // Ignore storage errors
  }
  return 'DYNAMIC';
}

export function saveCameraPreset(preset: CameraPreset): void {
  try {
    localStorage.setItem(CAMERA_KEY, preset);
  } catch {
    // Ignore storage errors
  }
}

export function loadRenderQuality(): RenderQuality {
  try {
    const val = localStorage.getItem(QUALITY_KEY) as RenderQuality | null;
    if (val === '2K' || val === 'HIGH_FPS') return val;
  } catch {
    // Ignore storage errors
  }
  return '2K';
}

export function saveRenderQuality(quality: RenderQuality): void {
  try {
    localStorage.setItem(QUALITY_KEY, quality);
  } catch {
    // Ignore storage errors
  }
}
