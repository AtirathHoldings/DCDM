import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { invalidateRestoredTabSession, resolveTabSession } from './lib/sessionGuard';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';

if (!window.location.pathname.startsWith('/admin')) {
  import('../app.css');
}
import App from './App.jsx';

async function bootstrap() {
  const { keep, hadSession } = await resolveTabSession();
  if (!keep && hadSession) {
    await invalidateRestoredTabSession(isSupabaseConfigured ? supabase : null);
    if (window.location.pathname !== '/') {
      return;
    }
  }

  if (!window.location.pathname.startsWith('/admin')) {
    await import('../app.css');
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

bootstrap();
