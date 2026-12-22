import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { mountAppController } from '../lib/controller';
import { activatePublicStyles, setRouteStyleMode } from '../lib/routeStyles';
import Header from './Header';
import Footer from './Footer';
import ShellWidgets from './ShellWidgets';

export default function PageLayout({ pageKey, title, dataPage, activeMenu, children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef(null);
  const navigateRef = useRef(navigate);

  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  useLayoutEffect(() => {
    setRouteStyleMode('public');
  }, [pageKey]);

  useEffect(() => {
    activatePublicStyles();
    document.title = title;
    document.body.setAttribute('data-page', dataPage);

    const cb = document.getElementById('cb');
    const cbm = document.getElementById('cbm');
    const cbt = document.getElementById('cbt');
    const pq = document.getElementById('pq');
    const qz = document.getElementById('qz');
    if (cb) cb.hidden = true;
    if (cbm) cbm.innerHTML = '';
    if (cbt) cbt.setAttribute('aria-expanded', 'false');
    if (pq) pq.hidden = true;
    if (qz) qz.hidden = true;

    const cleanup = mountAppController({
      onNavigate: (target) => navigateRef.current(target),
    });

    const mainEl = mainRef.current;
    function onMainClick(e) {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      if (a.classList.contains('srcg') || a.target === '_blank') return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:') || href === '#') return;
      if (href.startsWith('#')) {
        const el = document.getElementById(href.slice(1));
        if (el) {
          e.preventDefault();
          el.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      }
      if (href.startsWith('/')) {
        e.preventDefault();
        navigateRef.current(href);
      }
    }
    if (mainEl) mainEl.addEventListener('click', onMainClick);

    return () => {
      if (mainEl) mainEl.removeEventListener('click', onMainClick);
      cleanup();
    };
  }, [pageKey, location.search, title, dataPage]);

  useEffect(() => {
    if (location.hash && location.hash.length > 1) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 60);
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [location.pathname, location.hash]);

  return (
    <>
      <Header activeMenu={activeMenu} />
      <main id="main" ref={mainRef} key={`${pageKey}${location.search}`}>
        {children}
      </main>
      <Footer />
      <ShellWidgets key={`widgets-${pageKey}${location.search}`} />
    </>
  );
}
