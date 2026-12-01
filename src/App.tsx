import { useCallback, useEffect, useState } from 'react';
import {
  ActiveBuffs,
  BALL_SKINS,
  BallSkinId,
  CameraPreset,
  GAME_THEMES,
  GameMode,
  GameState,
  HighScoreEntry,
  HudSnapshot,
  LIVES_PER_LEVEL,
  PHYSICS_FPS,
  POWERUP_CATALOG,
  PlayerCount,
  RenderQuality,
  TOTAL_CAMPAIGN_LEVELS,
  ThemeId,
} from './types/game';
import { Arena3D } from './components/Arena3D';
import { GameOverlays } from './components/GameOverlays';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAAutoPromptOverlay, PWAInstallButton } from './components/PWAInstallPrompt';
import { useIsMobile } from './hooks/useIsMobile';
import {
  loadBallSkin,
  loadCameraPreset,
  loadHighScores,
  loadPlayerCount,
  loadRenderQuality,
  loadTheme,
  saveBallSkin,
  saveCameraPreset,
  saveHighScore,
  savePlayerCount,
  saveRenderQuality,
  saveTheme,
} from './game/storage';
import { soundEngine } from './audio/soundEngine';
import { ChevronDown, ChevronUp, Crosshair, Heart, Home, Pause, Play, Volume2, VolumeX } from 'lucide-react';

function renderBuffSummary(buffs: ActiveBuffs): Array<{ label: string; sec: number; color: string }> {
  const list: Array<{ label: string; sec: number; color: string }> = [];
  if (buffs.wideRemaining > 0) {
    list.push({ label: 'GENİŞ', sec: Math.ceil(buffs.wideRemaining), color: POWERUP_CATALOG.WIDE.color });
  }
  if (buffs.fireRemaining > 0) {
    list.push({ label: 'ATEŞ', sec: Math.ceil(buffs.fireRemaining), color: POWERUP_CATALOG.FIRE.color });
  }
  if (buffs.laserRemaining > 0) {
    list.push({ label: 'LAZER', sec: Math.ceil(buffs.laserRemaining), color: POWERUP_CATALOG.LASER.color });
  }
  if (buffs.slowRemaining > 0) {
    list.push({ label: 'YAVAŞ', sec: Math.ceil(buffs.slowRemaining), color: POWERUP_CATALOG.SLOW.color });
  }
  return list;
}

const SKIN_OPTIONS = Object.values(BALL_SKINS);
const THEME_OPTIONS = Object.values(GAME_THEMES);

export default function App() {
  const isMobile = useIsMobile();
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('CAMPAIGN');
  const [playerCount, setPlayerCount] = useState<PlayerCount>(() => loadPlayerCount());
  const effectivePlayerCount: PlayerCount = isMobile ? 1 : playerCount;
  const [p1BallSkin, setP1BallSkin] = useState<BallSkinId>(() => loadBallSkin(1));
  const [p2BallSkin, setP2BallSkin] = useState<BallSkinId>(() => loadBallSkin(2));
  const [theme, setTheme] = useState<ThemeId>(() => loadTheme());
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(() => loadCameraPreset());
  const [renderQuality, setRenderQuality] = useState<RenderQuality>(() => loadRenderQuality());
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );

  const [currentLevel, setCurrentLevel] = useState<number>(1);
  const [runToken, setRunToken] = useState<number>(1);
  const [levelToken, setLevelToken] = useState<number>(0);
  const [fireToken, setFireToken] = useState<number>(0);

  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [highScores, setHighScores] = useState<HighScoreEntry[]>(() =>
    loadHighScores('CAMPAIGN'),
  );

  const [resultInfo, setResultInfo] = useState({
    levelName: 'Başlangıç Hattı',
    p1Score: 0,
    p2Score: 0,
    p1Lives: LIVES_PER_LEVEL,
    p2Lives: LIVES_PER_LEVEL,
  });

  const [hud, setHud] = useState<HudSnapshot>({
    p1: {
      score: 0,
      lives: LIVES_PER_LEVEL,
      buffs: { wideRemaining: 0, fireRemaining: 0, laserRemaining: 0, slowRemaining: 0 },
      hasStuckBall: true,
      eliminated: false,
    },
    p2: {
      score: 0,
      lives: LIVES_PER_LEVEL,
      buffs: { wideRemaining: 0, fireRemaining: 0, laserRemaining: 0, slowRemaining: 0 },
      hasStuckBall: true,
      eliminated: false,
    },
    level: 1,
    levelName: 'Başlangıç Hattı',
    rowCount: 3,
    bricksLeft: 36,
    totalBricks: 36,
    physicsHz: PHYSICS_FPS,
    renderFps: 60,
    renderResolution: '2560×1440',
  });

  const refreshScores = useCallback((targetMode: GameMode) => {
    setHighScores(loadHighScores(targetMode));
  }, []);

  const handleSelectMode = (nextMode: GameMode) => {
    setMode(nextMode);
    refreshScores(nextMode);
  };

  // Reset arena cleanly if viewport transitions between mobile (1P forced) and desktop
  useEffect(() => {
    setRunToken((t) => t + 1);
    if (isMobile) {
      setDockCollapsed(true);
    }
  }, [isMobile]);

  const handleSelectPlayerCount = (count: PlayerCount) => {
    if (isMobile) return;
    setPlayerCount(count);
    savePlayerCount(count);
    setRunToken((t) => t + 1);
  };

  const handleSelectBallSkin = (player: 1 | 2, skin: BallSkinId) => {
    if (player === 1) {
      setP1BallSkin(skin);
    } else {
      setP2BallSkin(skin);
    }
    saveBallSkin(player, skin);
  };

  const handleSelectTheme = (nextTheme: ThemeId) => {
    setTheme(nextTheme);
    saveTheme(nextTheme);
  };

  const handleSelectCamera = (preset: CameraPreset) => {
    setCameraPreset(preset);
    saveCameraPreset(preset);
  };

  const handleToggleQuality = () => {
    const next: RenderQuality = renderQuality === '2K' ? 'HIGH_FPS' : '2K';
    setRenderQuality(next);
    saveRenderQuality(next);
  };

  const handleStartGame = () => {
    soundEngine.unlock();
    refreshScores(mode);
    setCurrentLevel(1);
    setRunToken((t) => t + 1);
    setGameState('PLAYING');
  };

  const handleRestartRun = () => {
    soundEngine.unlock();
    setCurrentLevel(1);
    setRunToken((t) => t + 1);
    setGameState('PLAYING');
  };

  const handleNextLevel = useCallback(() => {
    soundEngine.unlock();
    setCurrentLevel((lvl) => lvl + 1);
    setLevelToken((t) => t + 1);
    setGameState('PLAYING');
  }, []);

  const handleBackToMenu = () => {
    setCurrentLevel(1);
    setRunToken((t) => t + 1);
    setGameState('TITLE_MENU');
    refreshScores(mode);
  };

  const handleTogglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
    if (!nextMuted) {
      soundEngine.unlock();
      soundEngine.playWallHit();
    }
  };

  const handleLevelClear = useCallback(
    (payload: {
      clearedLevel: number;
      levelName: string;
      p1Score: number;
      p2Score: number;
      p1Lives: number;
      p2Lives: number;
    }) => {
      setResultInfo({
        levelName: payload.levelName,
        p1Score: payload.p1Score,
        p2Score: payload.p2Score,
        p1Lives: payload.p1Lives,
        p2Lives: payload.p2Lives,
      });
      setGameState('LEVEL_CLEAR');
    },
    [],
  );

  const handleVictory = useCallback(
    (payload: {
      p1Score: number;
      p2Score: number;
      p1Lives: number;
      p2Lives: number;
    }) => {
      setResultInfo({
        levelName: 'Final Çekirdeği',
        p1Score: payload.p1Score,
        p2Score: payload.p2Score,
        p1Lives: payload.p1Lives,
        p2Lives: payload.p2Lives,
      });
      setGameState('VICTORY');
    },
    [],
  );

  const handleGameOver = useCallback(
    (payload: { p1Score: number; p2Score: number; levelReached: number }) => {
      setResultInfo((prev) => ({
        ...prev,
        p1Score: payload.p1Score,
        p2Score: payload.p2Score,
      }));
      setGameState('GAME_OVER');
    },
    [],
  );

  const handleSaveHighScore = (name: string) => {
    const total =
      effectivePlayerCount === 2 ? resultInfo.p1Score + resultInfo.p2Score : resultInfo.p1Score;
    const updated = saveHighScore({
      name,
      score: total,
      mode,
      playerCount: effectivePlayerCount,
      levelReached: currentLevel,
      wonCampaign: gameState === 'VICTORY',
    });
    setHighScores(updated);
  };

  // Keyboard shortcuts for dock toggle (H) and Enter on LEVEL_CLEAR
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gameState === 'LEVEL_CLEAR' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNextLevel();
      } else if ((e.key === 'h' || e.key === 'H') && gameState === 'PLAYING') {
        setDockCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, handleNextLevel]);

  const p1Buffs = renderBuffSummary(hud.p1.buffs);
  const p2Buffs = renderBuffSummary(hud.p2.buffs);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#090D16] text-slate-100">
      {/* Isolated Full-Viewport 3D WebGL Canvas */}
      <div className="absolute inset-0 z-0">
        <Arena3D
          gameState={gameState}
          mode={mode}
          playerCount={effectivePlayerCount}
          p1BallSkin={p1BallSkin}
          p2BallSkin={p2BallSkin}
          theme={theme}
          cameraPreset={cameraPreset}
          renderQuality={renderQuality}
          currentLevel={currentLevel}
          runToken={runToken}
          levelToken={levelToken}
          fireToken={fireToken}
          onHudUpdate={setHud}
          onLevelClear={handleLevelClear}
          onVictory={handleVictory}
          onGameOver={handleGameOver}
          onTogglePause={handleTogglePause}
        />
      </div>

      {/* Top Unobtrusive Floating HUD */}
      <header className="pointer-events-none absolute top-0 left-2.5 right-2.5 sm:left-3 sm:right-3 pt-[max(0.65rem,env(safe-area-inset-top))] z-10 flex items-start justify-between gap-2 sm:gap-3">
        {/* Player 1 Telemetry Card */}
        <div className="hud-surface pointer-events-auto rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 min-w-0 sm:min-w-[175px]">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <span className="text-[11px] sm:text-xs font-bold text-cyan-400 whitespace-nowrap">
              {effectivePlayerCount === 2 ? '1. OYUNCU' : 'OYUNCU'}
            </span>
            <div className="flex items-center gap-0.5 sm:gap-1">
              {Array.from({ length: Math.max(LIVES_PER_LEVEL, hud.p1.lives) }).map((_, i) => (
                <Heart
                  key={i}
                  className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${
                    i < hud.p1.lives ? 'fill-rose-500 text-rose-500' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="mt-0.5 flex items-baseline justify-between gap-2 sm:gap-3">
            <span className="font-mono-num text-base sm:text-lg font-bold text-white">
              {hud.p1.score.toLocaleString('tr-TR')}
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-400 truncate">
              {hud.p1.eliminated
                ? 'Elendi'
                : hud.p1.hasStuckBall && gameState === 'PLAYING'
                  ? isMobile
                    ? 'Dokun'
                    : 'Space / Tık'
                  : isMobile
                    ? 'Sürükle'
                    : 'A · D / Fare'}
            </span>
          </div>
          {p1Buffs.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1.5 sm:gap-2 text-[10px] font-mono-num font-bold">
              {p1Buffs.map((b) => (
                <span key={b.label} style={{ color: b.color }}>
                  {b.label} {b.sec}s
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Compact Mobile Center Readout */}
        <div className="hud-surface pointer-events-auto flex md:hidden flex-col items-center rounded-xl px-2.5 py-1.5 text-center">
          <div className="font-display text-[11px] font-bold text-white whitespace-nowrap">
            {mode === 'CAMPAIGN' ? `Sv ${hud.level}/${TOTAL_CAMPAIGN_LEVELS}` : `Dalga ${hud.level}`}
          </div>
          <div className="font-mono-num text-[10px] font-semibold text-cyan-400 whitespace-nowrap">
            {hud.bricksLeft} Tuğla · {hud.renderFps} FPS
          </div>
        </div>

        {/* Desktop Center Level & 2K / FPS Readout */}
        <div className="hud-surface pointer-events-auto hidden md:flex items-center gap-4 rounded-xl px-4 py-2 text-xs">
          <div>
            <div className="font-display font-bold text-white">
              {mode === 'CAMPAIGN'
                ? `Seviye ${hud.level} / ${TOTAL_CAMPAIGN_LEVELS}`
                : `Sonsuz · Dalga ${hud.level}`}
            </div>
            <div className="text-[11px] text-slate-400">
              {hud.levelName} · {hud.rowCount} Sıra
            </div>
          </div>
          <div className="h-6 w-px bg-slate-800" aria-hidden="true" />
          <div className="text-center">
            <div className="text-[10px] text-slate-400">Tuğla</div>
            <div className="font-mono-num font-bold text-cyan-400">
              {hud.bricksLeft}/{hud.totalBricks}
            </div>
          </div>
          <div className="h-6 w-px bg-slate-800" aria-hidden="true" />
          <div className="text-center">
            <div className="text-[10px] text-slate-400">
              {renderQuality === '2K' ? '2K Görüntü' : 'Performans'}
            </div>
            <div className="font-mono-num font-bold text-emerald-400">
              {hud.renderFps} FPS · {hud.physicsHz}Hz
            </div>
          </div>
        </div>

        {/* Right: Player 2 Telemetry Card (desktop 2P) OR Best Score + Mobile Pause */}
        {effectivePlayerCount === 2 ? (
          <div className="hud-surface pointer-events-auto rounded-xl px-3.5 py-2 min-w-[175px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-orange-400">2. OYUNCU (ÜST)</span>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.max(LIVES_PER_LEVEL, hud.p2.lives) }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`h-3.5 w-3.5 ${
                      i < hud.p2.lives ? 'fill-orange-500 text-orange-500' : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="mt-0.5 flex items-baseline justify-between gap-3">
              <span className="font-mono-num text-lg font-bold text-white">
                {hud.p2.score.toLocaleString('tr-TR')}
              </span>
              <span className="text-[11px] text-slate-400">
                {hud.p2.eliminated ? 'Elendi' : hud.p2.hasStuckBall && gameState === 'PLAYING' ? '↑ / Enter' : '← · → Oklar'}
              </span>
            </div>
            {p2Buffs.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-2 text-[10px] font-mono-num font-bold">
                {p2Buffs.map((b) => (
                  <span key={b.label} style={{ color: b.color }}>
                    {b.label} {b.sec}s
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="hud-surface pointer-events-auto flex items-center gap-2 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-right">
            <div>
              <div className="text-[10px] sm:text-[11px] text-slate-400 whitespace-nowrap">Rekor</div>
              <div className="font-mono-num text-sm sm:text-lg font-bold text-amber-400">
                {Math.max(
                  highScores[0]?.score ?? 0,
                  hud.p1.score,
                ).toLocaleString('tr-TR')}
              </div>
            </div>
            {isMobile && (gameState === 'PLAYING' || gameState === 'PAUSED') && (
              <button
                type="button"
                onClick={handleTogglePause}
                aria-label={gameState === 'PAUSED' ? 'Devam et' : 'Duraklat'}
                className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-200"
              >
                {gameState === 'PAUSED' ? (
                  <Play className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Pause className="h-4 w-4 text-amber-400" />
                )}
              </button>
            )}
          </div>
        )}
      </header>

      {/* Mobile Floating Launch / Fire Button */}
      {isMobile &&
        gameState === 'PLAYING' &&
        !hud.p1.eliminated &&
        (hud.p1.hasStuckBall || hud.p1.buffs.laserRemaining > 0) && (
          <button
            type="button"
            onClick={() => setFireToken((t) => t + 1)}
            className="hud-btn fixed right-3 bottom-[max(4.2rem,calc(env(safe-area-inset-bottom)+3.5rem))] z-10 inline-flex items-center gap-1.5 rounded-2xl border border-cyan-300/60 bg-cyan-400 px-4 py-3 font-display text-xs font-extrabold text-slate-950 shadow-lg"
          >
            <Crosshair className="h-4 w-4" />
            <span>{hud.p1.hasStuckBall ? 'FIRLAT' : 'ATEŞ'}</span>
          </button>
        )}

      {/* Collapsible Unified Bottom Control Dock */}
      {gameState !== 'TITLE_MENU' && (
        <div
          className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2 flex flex-col items-center max-w-[95vw]"
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="hud-surface mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg rounded-b-sm px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white whitespace-nowrap"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>{isMobile ? 'Ayarlar' : 'Kontrolleri Göster'}</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>{isMobile ? 'Gizle' : 'Kontrolleri Gizle'}</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="hud-surface flex flex-wrap items-center justify-center gap-2 sm:gap-3 rounded-2xl px-3 py-2 sm:px-4 text-xs">
              {/* P1 Ball Skin */}
              <label className="flex items-center gap-1.5 text-slate-300">
                <span className="text-[11px] font-semibold text-cyan-400 whitespace-nowrap">
                  {effectivePlayerCount === 2 ? '1P Top:' : 'Top:'}
                </span>
                <select
                  value={p1BallSkin}
                  onChange={(e) => handleSelectBallSkin(1, e.target.value as BallSkinId)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white focus:border-cyan-400 focus:outline-none"
                >
                  {SKIN_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              {/* P2 Ball Skin (desktop 2P only) */}
              {effectivePlayerCount === 2 && (
                <label className="flex items-center gap-1.5 text-slate-300">
                  <span className="text-[11px] font-semibold text-orange-400 whitespace-nowrap">
                    2P Top:
                  </span>
                  <select
                    value={p2BallSkin}
                    onChange={(e) => handleSelectBallSkin(2, e.target.value as BallSkinId)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white focus:border-orange-400 focus:outline-none"
                  >
                    {SKIN_OPTIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="h-4 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

              {/* Theme Swatches */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-400 whitespace-nowrap">Tema:</span>
                {THEME_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTheme(t.id)}
                    title={t.name}
                    aria-label={t.name}
                    className={`h-5 w-5 rounded-full border transition-transform ${
                      theme === t.id ? 'scale-110 border-white ring-2 ring-cyan-400/60' : 'border-slate-600'
                    }`}
                    style={{ backgroundColor: t.swatchColor }}
                  />
                ))}
              </div>

              <div className="h-4 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

              {/* Camera Angle */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-0.5 border border-slate-800">
                {(
                  [
                    { id: 'DYNAMIC', label: 'Dinamik' },
                    { id: 'OVERHEAD', label: 'Kuş Bakışı' },
                    { id: 'LOW_ANGLE', label: 'Alçak' },
                  ] as Array<{ id: CameraPreset; label: string }>
                ).map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handleSelectCamera(cam.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                      cameraPreset === cam.id
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              <div className="h-4 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

              {/* 2K Quality / Max FPS Toggle */}
              <button
                type="button"
                onClick={handleToggleQuality}
                title={`Çözünürlük: ${hud.renderResolution}`}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors ${
                  renderQuality === '2K'
                    ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-300'
                    : 'border-emerald-400/70 bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {renderQuality === '2K' ? '2K UHD' : 'Max FPS'}
              </button>

              <div className="h-4 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

              {/* Mute, Install, Pause, Menu */}
              <div className="flex items-center gap-1.5">
                <PWAInstallButton variant="compact" />

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:text-white whitespace-nowrap"
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5 text-slate-400" /> : <Volume2 className="h-3.5 w-3.5 text-cyan-400" />}
                </button>

                {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    aria-label={gameState === 'PAUSED' ? 'Devam et' : 'Duraklat'}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:text-white whitespace-nowrap"
                  >
                    {gameState === 'PAUSED' ? (
                      <Play className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Pause className="h-3.5 w-3.5 text-amber-400" />
                    )}
                    <span>{gameState === 'PAUSED' ? 'Devam' : 'Duraklat'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleBackToMenu}
                  aria-label="Ana menüye dön"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:text-white whitespace-nowrap"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>Menü</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Title, Pause, Level Clear, Victory & Game Over Overlays */}
      <GameOverlays
        gameState={gameState}
        mode={mode}
        playerCount={effectivePlayerCount}
        isMobile={isMobile}
        p1BallSkin={p1BallSkin}
        p2BallSkin={p2BallSkin}
        theme={theme}
        currentLevel={currentLevel}
        clearedLevelName={resultInfo.levelName}
        p1Score={resultInfo.p1Score}
        p2Score={resultInfo.p2Score}
        p1Lives={resultInfo.p1Lives}
        p2Lives={resultInfo.p2Lives}
        highScores={highScores}
        onSelectMode={handleSelectMode}
        onSelectPlayerCount={handleSelectPlayerCount}
        onSelectBallSkin={handleSelectBallSkin}
        onSelectTheme={handleSelectTheme}
        onStartGame={handleStartGame}
        onResume={handleTogglePause}
        onNextLevel={handleNextLevel}
        onRestartRun={handleRestartRun}
        onBackToMenu={handleBackToMenu}
        onSaveHighScore={handleSaveHighScore}
      />

      {/* Automatic Android / iOS PWA Install Prompts & Offline Indicator */}
      <PWAAutoPromptOverlay />
      <OfflineIndicator />
    </div>
  );
}
