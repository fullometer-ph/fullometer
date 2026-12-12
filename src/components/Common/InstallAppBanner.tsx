import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

const INSTALL_BANNER_DISMISSED_KEY = 'fullometer_install_banner_dismissed_v1';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const InstallAppBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(INSTALL_BANNER_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [isIOS, setIsIOS] = useState<boolean>(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);
    setIsIOS(/iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, 'true');
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        handleDismiss();
      }
      setDeferredPrompt(null);
    } else {
      setShowGuide(true);
    }
  };

  if (dismissed || isInstalled) return null;

  return (
    <>
      <div className="bg-[var(--surface)] border-b border-[var(--line)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./logo.png"
              alt="FullOMeter"
              width={28}
              height={28}
              className="w-7 h-7 object-contain rounded-lg shrink-0"
            />
            <p className="text-[14px] text-[var(--ink)] truncate">
              Install FullOMeter for faster offline access at stops
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstall}
              className="min-h-[40px] px-3 rounded-xl bg-[var(--accent)] hover:opacity-95 text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Install</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install banner"
              className="min-w-[44px] min-h-[44px] rounded-xl text-[var(--ink-muted)] hover:bg-[var(--accent-soft)] flex items-center justify-center cursor-pointer transition"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install FullOMeter"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 space-y-4 text-[var(--ink)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[16px] font-semibold">Install FullOMeter</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--accent-soft)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[14px] text-[var(--ink-muted)] leading-relaxed">
              {isIOS
                ? 'Tap Share in Safari, then choose "Add to Home Screen" for instant access.'
                : 'Open your browser menu and choose "Install app" or "Add to Home screen".'}
            </p>
            <button
              type="button"
              onClick={() => {
                setShowGuide(false);
                handleDismiss();
              }}
              className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] text-white text-[14px] font-semibold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
