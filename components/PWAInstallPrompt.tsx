'use client';

import { useEffect, useState } from 'react';
import { Download, X, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'dc-pwa-install-dismissed-at';
const DISMISS_DAYS = 7;

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  // Register service worker once on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    // Detect iOS — they don't support beforeinstallprompt, need manual instructions
    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    setIsIOS(ios);

    // Don't show if already running as standalone app
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-expect-error iOS-specific
      window.navigator.standalone === true;
    if (isStandalone) return;

    // Don't show if recently dismissed
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    const daysSince = (Date.now() - dismissedAt) / (1000 * 60 * 60 * 24);
    if (dismissedAt && daysSince < DISMISS_DAYS) return;

    // Register SW
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        console.log('[pwa] SW registered:', reg.scope);
      })
      .catch((err) => {
        console.warn('[pwa] SW registration failed:', err);
      });

    // Listen for install eligibility (Android/Chrome/Edge)
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Wait 5s before showing — let the user explore first
      setTimeout(() => setShow(true), 5000);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    // iOS — show our own banner since Safari doesn't fire beforeinstallprompt
    if (ios) {
      setTimeout(() => setShow(true), 5000);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const install = async () => {
    if (isIOS) {
      setIosHint(true);
      return;
    }
    if (!deferredPrompt) return;
    setInstalling(true);
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setShow(false);
    }
    setInstalling(false);
    setDeferredPrompt(null);
  };

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setShow(false);
    setIosHint(false);
  };

  if (!show) return null;

  return (
    <>
      {/* iOS instructions modal */}
      {iosHint && (
        <div
          className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-fade-in"
          onClick={dismiss}
        >
          <div
            className="card-elevated max-w-sm w-full p-6 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-brand flex items-center justify-center shadow-glow-brand">
                <Smartphone className="h-5 w-5 text-white" />
              </div>
              <h3 className="text-lg font-bold tracking-tight">Install on iPhone</h3>
            </div>
            <ol className="space-y-2 text-sm text-ink-muted">
              <li className="flex gap-2">
                <span className="font-bold text-dc-blue">1.</span>
                Tap the Share button{' '}
                <span className="inline-flex items-center justify-center w-5 h-5 bg-dc-blue-soft text-dc-blue rounded text-xs font-bold">⬆</span>{' '}
                at the bottom of Safari.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-dc-blue">2.</span>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-dc-blue">3.</span>
                Tap <strong>Add</strong>. DC Quotes will appear on your home screen.
              </li>
            </ol>
            <button onClick={dismiss} className="btn-ghost w-full mt-5">
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Floating install banner */}
      {!iosHint && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-50 animate-slide-up">
          <div className="card-elevated p-4 flex items-center gap-3 shadow-floating">
            <div className="w-11 h-11 rounded-xl bg-gradient-brand flex items-center justify-center shadow-glow-brand flex-shrink-0">
              <Download className="h-5 w-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-ink leading-tight">
                Install DC Quotes
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                {isIOS
                  ? 'Add to home screen for full-screen access'
                  : 'One-tap install · works offline · no app store'}
              </p>
            </div>
            <button
              onClick={dismiss}
              className="text-ink-faint hover:text-ink-muted transition-colors p-1 -m-1 flex-shrink-0"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              onClick={install}
              disabled={installing}
              className="btn-brand text-xs px-3 py-1.5 flex-shrink-0 disabled:opacity-50"
            >
              {installing ? '...' : 'Install'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
