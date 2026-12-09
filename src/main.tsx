import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Tier 1 Google Maps Platform auth & quota runtime listeners
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(
    new CustomEvent('gmp-maps-error', {
      detail: {
        code: 'AUTH_FAILURE',
        message: 'Google Maps authentication or billing check failed (gm_authFailure).',
      },
    })
  );
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(
      new CustomEvent('gmp-maps-error', {
        detail: {
          code: 'OVER_QUOTA',
          message: msg,
        },
      })
    );
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  } else if (
    msg.includes('ApiNotActivatedMapError') ||
    msg.includes('InvalidKeyMapError') ||
    msg.includes('RefererNotAllowedMapError') ||
    msg.includes('ApiProjectMapError')
  ) {
    window.dispatchEvent(
      new CustomEvent('gmp-maps-error', {
        detail: {
          code: 'MAPS_JS_ERROR',
          message: msg,
        },
      })
    );
  }
};

createRoot(document.getElementById('root')!).render(<App />);
