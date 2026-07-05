import { createRoot } from 'react-dom/client';

import App from './App';

import './index.css';

// Note: no service worker registration here — this build runs inside the
// Capacitor Android WebView as a packaged native app, not a hosted PWA,
// so a service worker would only add stale-cache risk with no benefit.

createRoot(document.getElementById('root')!).render(<App />);
