import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Universities from './pages/Universities';
import Compare from './pages/Compare';
import Careers from './pages/Careers';
import Guide from './pages/Guide';
import Scholarship from './pages/Scholarship';
import About from './pages/About';
import HowWeEarn from './pages/HowWeEarn';
import Reviews from './pages/Reviews';
import Contact from './pages/Contact';
import Legal from './pages/Legal';
const AdminApp = React.lazy(() =>
  import('./admin/Admin_screens/App.jsx').catch(async () => {
    await new Promise((r) => setTimeout(r, 300));
    return import('./admin/Admin_screens/App.jsx');
  })
);

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      const msg = String(this.state.error?.message || this.state.error || '');
      const isChunkErr = /dynamically imported module|Loading chunk/i.test(msg);
      return (
        <div className="w" style={{ padding: 40 }}>
          <h2>Something went wrong</h2>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{String(this.state.error?.stack || this.state.error)}</pre>
          {isChunkErr && (
            <p style={{ marginTop: 12, color: '#64748b' }}>
              A module failed to load (usually because the dev server restarted or an old tab cached outdated assets).
            </p>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              marginTop: 14,
              padding: '8px 16px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              background: '#1C246B',
              color: '#fff',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/index.html" element={<Navigate to="/" replace />} />
          <Route path="/universities" element={<Universities />} />
          <Route path="/universities.html" element={<Universities />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/compare.html" element={<Compare />} />
          <Route path="/careers" element={<Careers />} />
          <Route path="/careers.html" element={<Careers />} />
          <Route path="/guide" element={<Guide />} />
          <Route path="/guide.html" element={<Guide />} />
          <Route path="/scholarship" element={<Scholarship />} />
          <Route path="/scholarship.html" element={<Scholarship />} />
          <Route path="/about" element={<About />} />
          <Route path="/about.html" element={<About />} />
          <Route path="/how-we-earn" element={<HowWeEarn />} />
          <Route path="/how-we-earn.html" element={<HowWeEarn />} />
          <Route path="/reviews" element={<Reviews />} />
          <Route path="/reviews.html" element={<Reviews />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/contact.html" element={<Contact />} />
          <Route path="/admin/*" element={<React.Suspense fallback={null}><AdminApp /></React.Suspense>} />
          <Route path="/legal" element={<Legal />} />
          <Route path="/legal.html" element={<Legal />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
