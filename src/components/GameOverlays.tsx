import React, { useState } from 'react';
import {
  BALL_SKINS,
  BallSkinId,
  GAME_THEMES,
  GameMode,
  GameState,
  HighScoreEntry,
  LIVES_PER_LEVEL,
  PlayerCount,
  TOTAL_CAMPAIGN_LEVELS,
  ThemeId,
} from '../types/game';
import { Home, Play, RotateCcw, Trophy, Users, User } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallPrompt';

interface GameOverlaysProps {
  gameState: GameState;
  mode: GameMode;
  playerCount: PlayerCount;
  isMobile: boolean;
  p1BallSkin: BallSkinId;
  p2BallSkin: BallSkinId;
  theme: ThemeId;
  currentLevel: number;
  clearedLevelName: string;
  p1Score: number;
  p2Score: number;
  p1Lives: number;
  p2Lives: number;
  highScores: HighScoreEntry[];
  onSelectMode: (mode: GameMode) => void;
  onSelectPlayerCount: (count: PlayerCount) => void;
  onSelectBallSkin: (player: 1 | 2, skin: BallSkinId) => void;
  onSelectTheme: (theme: ThemeId) => void;
  onStartGame: () => void;
  onResume: () => void;
  onNextLevel: () => void;
  onRestartRun: () => void;
  onBackToMenu: () => void;
  onSaveHighScore: (name: string) => void;
}

const SKIN_LIST = Object.values(BALL_SKINS);
const THEME_LIST = Object.values(GAME_THEMES);

export const GameOverlays: React.FC<GameOverlaysProps> = ({
  gameState,
  mode,
  playerCount,
  isMobile,
  p1BallSkin,
  p2BallSkin,
  theme,
  currentLevel,
  clearedLevelName,
  p1Score,
  p2Score,
  p1Lives,
  p2Lives,
  highScores,
  onSelectMode,
  onSelectPlayerCount,
  onSelectBallSkin,
  onSelectTheme,
  onStartGame,
  onResume,
  onNextLevel,
  onRestartRun,
  onBackToMenu,
  onSaveHighScore,
}) => {
  const [playerName, setPlayerName] = useState('TAKIM');
  const [scoreSaved, setScoreSaved] = useState(false);

  if (gameState === 'PLAYING') return null;

  const combinedScore = playerCount === 2 ? p1Score + p2Score : p1Score;
  const qualifiesForLeaderboard =
    combinedScore > 0 &&
    (highScores.length < 5 || combinedScore > highScores[highScores.length - 1].score);

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (scoreSaved) return;
    onSaveHighScore(playerName);
    setScoreSaved(true);
  };

  const duelWinnerLabel =
    p1Score > p2Score
      ? '1. Oyuncu Önde'
      : p2Score > p1Score
        ? '2. Oyuncu Önde'
        : 'Berabere';

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060912]/80 p-3 sm:p-4">
      {gameState === 'TITLE_MENU' && (
        <div className="hud-surface w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl p-4 sm:p-7 text-center">
          <div className="mb-1 flex items-center justify-center gap-2 text-xs font-medium text-cyan-300">
            <span>2K UHD 3D</span>
            <span aria-hidden="true">·</span>
            <span>200 Hz Fizik</span>
          </div>

          <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            KİNETİK ARENA 3D
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            Her seviyede {LIVES_PER_LEVEL} can hakkı · Artan zorluk · Tüm tuğlaları kır ve kazan.
          </p>

          {/* Player Count (desktop only) & Campaign Mode selectors */}
          <div className={`mt-4 sm:mt-5 grid grid-cols-1 ${!isMobile ? 'sm:grid-cols-2' : ''} gap-3`}>
            {!isMobile && (
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/80 p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => onSelectPlayerCount(2)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    playerCount === 2
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>2 Kişilik</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPlayerCount(1)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    playerCount === 1
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  <span>Tek Kişilik</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/80 p-1 border border-slate-800">
              <button
                type="button"
                onClick={() => onSelectMode('CAMPAIGN')}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'CAMPAIGN'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {TOTAL_CAMPAIGN_LEVELS} Seviye
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('ENDLESS')}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'ENDLESS'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Sonsuz Mod
              </button>
            </div>
          </div>

          {/* Ball Costumes & 3D Theme Selector */}
          <div className="mt-3.5 sm:mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 text-left">
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-cyan-400">
                <span>{isMobile || playerCount === 1 ? 'Top Kostümü' : '1. Oyuncu Topu'}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SKIN_LIST.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectBallSkin(1, s.id)}
                    title={s.subtitle}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors truncate ${
                      p1BallSkin === s.id
                        ? 'border-cyan-400 bg-slate-800 text-white'
                        : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: s.primaryColor }}
                    />
                    <span className="truncate">{s.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            {!isMobile && playerCount === 2 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-orange-400">
                  <span>2. Oyuncu Topu</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {SKIN_LIST.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectBallSkin(2, s.id)}
                      title={s.subtitle}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors truncate ${
                        p2BallSkin === s.id
                          ? 'border-orange-400 bg-slate-800 text-white'
                          : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: s.primaryColor }}
                      />
                      <span className="truncate">{s.name.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
                <div className="mb-2 text-xs font-semibold text-slate-300">En Yüksek Skorlar</div>
                {highScores.length === 0 ? (
                  <p className="text-[11px] text-slate-500">Henüz kayıtlı skor yok.</p>
                ) : (
                  <ol className="space-y-1 text-[11px]">
                    {highScores.slice(0, 3).map((e, idx) => (
                      <li key={e.id} className="flex justify-between text-slate-300">
                        <span className="truncate">
                          {idx + 1}. {e.name}
                        </span>
                        <span className="font-mono-num text-amber-400">
                          {e.score.toLocaleString('tr-TR')}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
              <div className="mb-2 text-xs font-semibold text-slate-300">3D Arena Teması</div>
              <div className="grid grid-cols-1 gap-1.5">
                {THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTheme(t.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors truncate ${
                      theme === t.id
                        ? 'border-white/70 bg-slate-800 text-white'
                        : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                      style={{ backgroundColor: t.swatchColor }}
                    />
                    <span className="truncate">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setScoreSaved(false);
              onStartGame();
            }}
            className="hud-btn font-display mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-6 py-3.5 text-sm font-bold tracking-wide text-slate-950 hover:bg-cyan-300 whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>OYUNA BAŞLA</span>
          </button>

          <div className="mt-2.5 flex justify-center">
            <PWAInstallButton variant="menu" />
          </div>

          {/* Controls Summary */}
          <div className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
            {isMobile ? (
              <span>
                Parmağını sağa ve sola kaydırarak raketi yönet · Ekrana dokunarak topu ve lazeri ateşle
              </span>
            ) : playerCount === 2 ? (
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                <span>
                  <strong className="text-cyan-400">1. Oyuncu:</strong> A / D veya Fare · W / Space (Fırlat &amp; Lazer)
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-orange-400">2. Oyuncu:</strong> ← / → Ok Tuşları · ↑ / Enter (Fırlat &amp; Lazer)
                </span>
              </div>
            ) : (
              <span>
                Fare veya A / D / ← / → Ok Tuşları ile raketi hareket ettir · Tık veya Space ile fırlat
              </span>
            )}
          </div>
        </div>
      )}

      {gameState === 'PAUSED' && (
        <div className="hud-surface w-full max-w-sm rounded-2xl p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-white">DURAKLATILDI</h2>
          <p className="mt-1.5 text-sm text-slate-400">
            {mode === 'CAMPAIGN'
              ? `Seviye ${currentLevel} / ${TOTAL_CAMPAIGN_LEVELS}`
              : `Sonsuz Dalga ${currentLevel}`}
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="hud-btn font-display inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>DEVAM ET</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setScoreSaved(false);
                onRestartRun();
              }}
              className="hud-btn inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-700 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Baştan Başla</span>
            </button>
            <button
              type="button"
              onClick={onBackToMenu}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white whitespace-nowrap"
            >
              <Home className="h-4 w-4" />
              <span>Ana Menü</span>
            </button>
          </div>
        </div>
      )}

      {gameState === 'LEVEL_CLEAR' && (
        <div className="hud-surface w-full max-w-md rounded-2xl border-emerald-500/40 p-6 text-center">
          <div className="text-xs font-semibold text-emerald-400">
            {mode === 'CAMPAIGN'
              ? `SEVİYE ${currentLevel} / ${TOTAL_CAMPAIGN_LEVELS}`
              : `DALGA ${currentLevel}`}
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{clearedLevelName}</span>
          </div>

          <h2 className="font-display mt-2 text-3xl font-extrabold text-white">KAZANDIN!</h2>
          <p className="mt-1 text-sm text-slate-300">Tüm tuğlalar temizlendi.</p>

          <div
            className={`mt-5 grid gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-left ${
              playerCount === 2 ? 'grid-cols-2' : 'grid-cols-2'
            }`}
          >
            <div>
              <div className="text-xs text-cyan-400">1. Oyuncu Skoru</div>
              <div className="font-mono-num text-lg font-bold text-white">
                {p1Score.toLocaleString('tr-TR')}
              </div>
              <div className="text-[11px] text-slate-400">+{p1Lives * 150} hak bonusu</div>
            </div>
            {playerCount === 2 ? (
              <div>
                <div className="text-xs text-orange-400">2. Oyuncu Skoru</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {p2Score.toLocaleString('tr-TR')}
                </div>
                <div className="text-[11px] text-slate-400">+{p2Lives * 150} hak bonusu</div>
              </div>
            ) : (
              <div>
                <div className="text-xs text-slate-400">Kalan Hak</div>
                <div className="font-mono-num text-lg font-bold text-emerald-400">
                  {p1Lives} hak
                </div>
                <div className="text-[11px] text-slate-400">Sonraki seviyede 3 hak</div>
              </div>
            )}
          </div>

          {playerCount === 2 && (
            <p className="mt-3 text-xs font-medium text-slate-300">
              {duelWinnerLabel} · Sonraki seviyede her iki oyuncunun 3 can hakkı yenilenir.
            </p>
          )}

          <button
            type="button"
            onClick={onNextLevel}
            className="hud-btn font-display mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-300 whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>SONRAKİ SEVİYE</span>
          </button>
        </div>
      )}

      {gameState === 'VICTORY' && (
        <div className="hud-surface w-full max-w-md rounded-2xl border-amber-400/50 p-6 text-center">
          <div className="mx-auto mb-2 inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Trophy className="h-4 w-4" />
            <span>10 SEVİYE TAMAMLANDI</span>
          </div>

          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-amber-400">
            KAZANDIN!
          </h2>
          <p className="mt-1.5 text-sm text-slate-200">
            {playerCount === 2
              ? `${p1Score === p2Score ? 'İki oyuncu berabere!' : p1Score > p2Score ? '1. Oyuncu kazandı!' : '2. Oyuncu kazandı!'}`
              : 'Tüm tuğlaları temizleyip final çekirdeğini fethettin!'}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
            <div>
              <div className="text-xs text-cyan-400">1. Oyuncu</div>
              <div className="font-mono-num text-xl font-bold text-white">
                {p1Score.toLocaleString('tr-TR')}
              </div>
            </div>
            {playerCount === 2 ? (
              <div>
                <div className="text-xs text-orange-400">2. Oyuncu</div>
                <div className="font-mono-num text-xl font-bold text-white">
                  {p2Score.toLocaleString('tr-TR')}
                </div>
              </div>
            ) : (
              <div>
                <div className="text-xs text-slate-400">Toplam Skor</div>
                <div className="font-mono-num text-xl font-bold text-amber-400">
                  {combinedScore.toLocaleString('tr-TR')}
                </div>
              </div>
            )}
          </div>

          {qualifiesForLeaderboard && !scoreSaved && (
            <form onSubmit={handleSaveSubmit} className="mt-4 flex gap-2">
              <input
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Adınız / Takım Adı"
                aria-label="Yüksek skor için isim"
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                className="hud-btn rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 whitespace-nowrap shrink-0"
              >
                Kaydet
              </button>
            </form>
          )}
          {scoreSaved && (
            <p className="mt-3 text-xs font-semibold text-emerald-400">
              Skor yüksek skor tablosuna eklendi.
            </p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setScoreSaved(false);
                onRestartRun();
              }}
              className="hud-btn font-display inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>TEKRAR OYNA</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setScoreSaved(false);
                onBackToMenu();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:text-white whitespace-nowrap"
            >
              <Home className="h-4 w-4" />
              <span>Ana Menü</span>
            </button>
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="hud-surface w-full max-w-md rounded-2xl border-rose-500/40 p-6 text-center">
          <div className="text-xs font-semibold text-rose-400">
            {mode === 'CAMPAIGN'
              ? `Ulaşılan Seviye: ${currentLevel} / ${TOTAL_CAMPAIGN_LEVELS}`
              : `Ulaşılan Dalga: ${currentLevel}`}
          </div>

          <h2 className="font-display mt-2 text-3xl font-extrabold text-rose-400">
            OYUN BİTTİ
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            {playerCount === 2
              ? 'İki oyuncunun da can hakları tükendi.'
              : 'Bu seviyedeki 3 can hakkın tükendi.'}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
            <div>
              <div className="text-xs text-cyan-400">1. Oyuncu</div>
              <div className="font-mono-num text-xl font-bold text-white">
                {p1Score.toLocaleString('tr-TR')}
              </div>
            </div>
            {playerCount === 2 ? (
              <div>
                <div className="text-xs text-orange-400">2. Oyuncu</div>
                <div className="font-mono-num text-xl font-bold text-white">
                  {p2Score.toLocaleString('tr-TR')}
                </div>
              </div>
            ) : (
              <div>
                <div className="text-xs text-slate-400">Skor</div>
                <div className="font-mono-num text-xl font-bold text-amber-400">
                  {combinedScore.toLocaleString('tr-TR')}
                </div>
              </div>
            )}
          </div>

          {qualifiesForLeaderboard && !scoreSaved && (
            <form onSubmit={handleSaveSubmit} className="mt-4 flex gap-2">
              <input
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Adınız"
                aria-label="Yüksek skor için isim"
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                className="hud-btn rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 whitespace-nowrap shrink-0"
              >
                Kaydet
              </button>
            </form>
          )}
          {scoreSaved && (
            <p className="mt-3 text-xs font-semibold text-emerald-400">
              Skor yüksek skor tablosuna eklendi.
            </p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setScoreSaved(false);
                onRestartRun();
              }}
              className="hud-btn font-display inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>TEKRAR OYNA</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setScoreSaved(false);
                onBackToMenu();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:text-white whitespace-nowrap"
            >
              <Home className="h-4 w-4" />
              <span>Ana Menü</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
