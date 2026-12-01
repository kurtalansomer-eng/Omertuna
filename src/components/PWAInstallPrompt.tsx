import React, { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const SESSION_DISMISS_KEY = 'kinetik_pwa_prompt_dismissed_v1';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'menu' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, isIOSSafari, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'menu'
            ? 'hud-btn inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30 whitespace-nowrap'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Uygulamayı Yükle</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'menu'
              ? 'hud-btn inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/60 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/25 whitespace-nowrap'
              : 'inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-300 hover:bg-cyan-500/25 whitespace-nowrap'
          }
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          <span>iPhone&apos;a Yükle</span>
        </button>

        {showIOSGuide && (
          <IOSInstallModal isIOSSafari={isIOSSafari} onClose={() => setShowIOSGuide(false)} />
        )}
      </>
    );
  }

  return null;
};

interface IOSInstallModalProps {
  isIOSSafari: boolean;
  onClose: () => void;
}

const IOSInstallModal: React.FC<IOSInstallModalProps> = ({ isIOSSafari, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060912]/80 p-4">
    <div className="hud-surface w-full max-w-sm rounded-2xl border-cyan-400/40 p-5 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-white">
              iPhone / iPad&apos;e Yükle
            </h3>
            <p className="text-[11px] text-cyan-300">Ana ekrana uygulama olarak ekle</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Talimatı kapat"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ol className="mt-4 space-y-2.5 text-xs text-slate-200">
        <li className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-[11px] font-bold text-slate-950">
            1
          </span>
          <span className="leading-relaxed">
            Safari araç çubuğundaki{' '}
            <strong className="inline-flex items-center gap-1 text-cyan-300">
              <Share className="inline h-3.5 w-3.5" /> Paylaş
            </strong>{' '}
            simgesine dokun.
          </span>
        </li>
        <li className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-[11px] font-bold text-slate-950">
            2
          </span>
          <span className="leading-relaxed">
            Menüyü aşağı kaydır ve{' '}
            <strong className="inline-flex items-center gap-1 text-cyan-300">
              <PlusSquare className="inline h-3.5 w-3.5" /> Ana Ekrana Ekle
            </strong>{' '}
            seçeneğine dokun.
          </span>
        </li>
        <li className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-[11px] font-bold text-slate-950">
            3
          </span>
          <span className="leading-relaxed">
            Sağ üstteki <strong className="text-white">Ekle</strong> düğmesine dokunarak tam ekran başlat.
          </span>
        </li>
      </ol>

      {!isIOSSafari && (
        <p className="mt-3 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          Ana Ekrana Ekle seçeneğini göremiyorsan bağlantıyı <strong>Safari</strong> tarayıcısında aç.
        </p>
      )}

      <button
        type="button"
        onClick={onClose}
        className="hud-btn font-display mt-4 w-full rounded-xl bg-cyan-400 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300"
      >
        ANLADIM
      </button>
    </div>
  </div>
);

export const PWAAutoPromptOverlay: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isIOSSafari, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_DISMISS_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Trigger native prompt automatically on first user tap on Android if browser blocked silent auto-prompt
  useEffect(() => {
    if (!isAndroid || !isInstallable || isInstalled || dismissed) return;

    const handleFirstGesture = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-pwa-dismiss="true"]')) return;
      void install();
    };

    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    return () => window.removeEventListener('pointerdown', handleFirstGesture);
  }, [isAndroid, isInstallable, isInstalled, dismissed, install]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(SESSION_DISMISS_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  };

  if (isInstalled || dismissed) return null;

  // Automatically display install instructions on iPhone / iPad screen
  if (isIOS) {
    return <IOSInstallModal isIOSSafari={isIOSSafari} onClose={handleDismiss} />;
  }

  // Automatically show prominent install card on Android / Chromium when installable
  if (isInstallable) {
    return (
      <div className="fixed bottom-16 right-4 left-4 sm:left-auto sm:w-88 z-40">
        <div className="hud-surface flex items-center justify-between gap-3 rounded-2xl border-emerald-400/50 p-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Kinetik Arena 3D"
              className="h-10 w-10 shrink-0 rounded-xl border border-slate-700"
            />
            <div className="min-w-0">
              <div className="font-display text-xs font-bold text-white truncate">
                Kinetik Arena 3D
              </div>
              <div className="text-[11px] text-emerald-300 truncate">
                Ana ekrana otomatik yükle
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void install()}
              className="hud-btn inline-flex items-center gap-1 rounded-xl bg-emerald-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Yükle</span>
            </button>
            <button
              type="button"
              data-pwa-dismiss="true"
              onClick={handleDismiss}
              aria-label="Kapat"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
