import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isIOSSafari: boolean;
}

const listeners = new Set<() => void>();
let initialized = false;
let autoPromptAttempted = false;

const state: PWAState = {
  deferredPrompt: null,
  isInstalled: false,
  isIOS: false,
  isAndroid: false,
  isIOSSafari: true,
};

function notify() {
  listeners.forEach((fn) => fn());
}

function initPWAListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  state.isInstalled = isStandalone;

  const ua = window.navigator.userAgent.toLowerCase();
  const isIPadOS =
    navigator.platform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;
  const iosDevice = /iphone|ipad|ipod/.test(ua) || isIPadOS;
  const androidDevice = /android/.test(ua);
  const nonSafariOnIOS = /crios|fxios|edgios|opios|instagram|fbav|fban/.test(ua);

  state.isIOS = iosDevice;
  state.isAndroid = androidDevice;
  state.isIOSSafari = iosDevice && !nonSafariOnIOS;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    const promptEvent = e as BeforeInstallPromptEvent;
    state.deferredPrompt = promptEvent;
    notify();

    // On Android, attempt native prompt automatically once if allowed by browser policy
    if (androidDevice && !state.isInstalled && !autoPromptAttempted) {
      autoPromptAttempted = true;
      promptEvent
        .prompt()
        .then(() => promptEvent.userChoice)
        .then((choice) => {
          if (choice.outcome === 'accepted') {
            state.isInstalled = true;
            state.deferredPrompt = null;
            notify();
          }
        })
        .catch(() => {
          // Browser requires user gesture; deferredPrompt remains ready for auto-banner / button
        });
    }
  });

  window.addEventListener('appinstalled', () => {
    state.isInstalled = true;
    state.deferredPrompt = null;
    notify();
  });
}

export function usePWAInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    initPWAListeners();
    const update = () => setTick((t) => t + 1);
    listeners.add(update);
    update();
    return () => {
      listeners.delete(update);
    };
  }, []);

  const install = useCallback(async () => {
    const promptEvent = state.deferredPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        state.isInstalled = true;
        state.deferredPrompt = null;
        notify();
        return true;
      }
    } catch {
      // Ignore prompt cancellation or gesture errors
    }
    return false;
  }, []);

  return {
    isInstallable: !!state.deferredPrompt,
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    isAndroid: state.isAndroid,
    isIOSSafari: state.isIOSSafari,
    install,
  };
}
