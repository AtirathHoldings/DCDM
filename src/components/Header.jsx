import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import logoImg from '../assets/logo.jpg';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import {
  clearTabSessionActive,
  ensureTabId,
  invalidateRestoredTabSession,
  isSessionInvalidatedForTab,
  resolveTabSession,
} from '../lib/sessionGuard';

export default function Header({ activeMenu }) {
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}`;

  const [navState, setNavState] = useState({
    routeKey,
    menuOpen: false,
    openMenu: null,
    openSub: null,
  });
  const [hideHoverDd, setHideHoverDd] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [adminUser, setAdminUser] = useState(() => {
    try {
      if (isSessionInvalidatedForTab()) return null;
      if (sessionStorage.getItem('dc_admin_auth') !== '1') return null;
      const raw = sessionStorage.getItem('dc_admin_user');
      const parsed = raw ? JSON.parse(raw) : null;
      if (!parsed?.email) return null;
      return {
        name: parsed.name || parsed.email.split('@')[0],
        email: parsed.email,
      };
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let active = true;
    const allowedRoles = [
      'Super Admin',
      'Admin',
      'Counsellor',
      'Digital / Content Editor',
      'SUPER_ADMIN',
      'ADMIN',
      'COUNSELLOR',
      'EDITOR',
    ];
    const syncAdminSession = async (session) => {
      if (!active || document.prerendering || isSessionInvalidatedForTab()) return;
      const role = session?.user?.app_metadata?.role ?? null;
      if (session?.user && role && allowedRoles.includes(role)) {
        const isPrivileged = ['Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'].includes(role);
        if (isPrivileged) {
          const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (aalData?.currentLevel !== 'aal2') {
            clearTabSessionActive();
            if (active) setAdminUser(null);
            return;
          }
        }
        const u = session.user;
        const name =
          u.user_metadata?.display_name ||
          u.user_metadata?.full_name ||
          (u.email ? u.email.split('@')[0] : 'Admin');
        const nextUser = { name, email: u.email || '', role };
        try {
          ensureTabId();
          sessionStorage.setItem('dc_admin_auth', '1');
          sessionStorage.setItem('dc_admin_user', JSON.stringify(nextUser));
        } catch {
          // Ignore storage errors
        }
        if (active) setAdminUser({ name: nextUser.name, email: nextUser.email });
      } else if (active) {
        setAdminUser(null);
      }
    };
    resolveTabSession().then(async ({ keep, hadSession }) => {
      if (!active) return;
      if (!keep && hadSession) {
        await invalidateRestoredTabSession(supabase);
        if (active && window.location.pathname === '/') setAdminUser(null);
        return;
      }
      const { data } = await supabase.auth.getSession();
      syncAdminSession(data?.session ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      syncAdminSession(session);
    });
    return () => {
      active = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('dc_theme') || 'dark';
    } catch {
      return 'dark';
    }
  });
  const navRef = useRef(null);
  const toggleRef = useRef(null);
  const profileRef = useRef(null);

  const isSameRoute = navState.routeKey === routeKey;
  const menuOpen = isSameRoute ? navState.menuOpen : false;
  const openMenu = isSameRoute ? navState.openMenu : null;
  const openSub = isSameRoute ? navState.openSub : null;

  useEffect(() => {
    const light = theme === 'light';
    document.documentElement.classList.toggle('dcl', light);
    try {
      localStorage.setItem('dc_theme', light ? 'light' : 'dark');
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  useEffect(() => {
    function onDocClick(e) {
      if (navRef.current && !navRef.current.contains(e.target) && e.target !== toggleRef.current) {
        setNavState((prev) => ({ ...prev, openMenu: null, openSub: null }));
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        setNavState((prev) => ({ ...prev, openMenu: null, openSub: null }));
        setProfileOpen(false);
      }
    }
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  function toggleMenu(key) {
    setNavState((prev) => {
      const currentMenu = prev.routeKey === routeKey ? prev.openMenu : null;
      const currentSub = prev.routeKey === routeKey ? prev.openSub : null;
      const currentOpen = prev.routeKey === routeKey ? prev.menuOpen : false;
      const nextMenu = currentMenu === key ? null : key;
      return {
        routeKey,
        menuOpen: currentOpen,
        openMenu: nextMenu,
        openSub: key !== 'pm' ? null : currentSub,
      };
    });
  }

  function toggleSub(subKey) {
    setNavState((prev) => {
      const currentSub = prev.routeKey === routeKey ? prev.openSub : null;
      const currentMenu = prev.routeKey === routeKey ? prev.openMenu : null;
      const currentOpen = prev.routeKey === routeKey ? prev.menuOpen : false;
      return {
        routeKey,
        menuOpen: currentOpen,
        openMenu: currentMenu,
        openSub: currentSub === subKey ? null : subKey,
      };
    });
  }

  function closeMenusOnly() {
    setNavState((prev) => ({ ...prev, routeKey, openMenu: null, openSub: null }));
  }

  function closeAll() {
    setNavState({ routeKey, menuOpen: false, openMenu: null, openSub: null });
    setProfileOpen(false);
  }

  async function handleAdminLogout() {
    try {
      if (isSupabaseConfigured && supabase) {
        await supabase.auth.signOut();
      }
    } catch {
      // Ignore storage errors
    }
    clearTabSessionActive({ clearSupabaseAuth: true });
    setAdminUser(null);
    closeAll();
  }

  const avatarInitial = (adminUser?.name || 'A').trim().charAt(0).toUpperCase();

  return (
    <header className="topbar">
      <div className="w tbi">
        <Link
          className="logo"
          to="/"
          id="lg"
          aria-label="DegreeChahiye home"
          onClick={(e) => {
            if (location.pathname === '/') {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        >
          <img className="dc-logo-img" src={logoImg} alt="" width={44} height={44} style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />Degree<b>Chahiye</b>
        </Link>
        <button
          type="button"
          id="mtg"
          ref={toggleRef}
          className="mtg"
          aria-label="Open menu"
          aria-expanded={menuOpen}
          onClick={() =>
            setNavState((prev) => ({
              routeKey,
              menuOpen: prev.routeKey === routeKey ? !prev.menuOpen : true,
              openMenu: prev.routeKey === routeKey ? prev.openMenu : null,
              openSub: prev.routeKey === routeKey ? prev.openSub : null,
            }))
          }
        >
          ☰<span className="mtg-tx"> Menu</span>
        </button>
        <nav id="mnu" ref={navRef} aria-label="Main menu" className={menuOpen ? 'open' : ''}>
          <ul className="ml">
            <li className={`mi pm${activeMenu === 'pm' ? ' cur' : ''}`}>
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={openMenu === 'pm'}
                onClick={() => toggleMenu('pm')}
                onMouseEnter={() => { if (window.innerWidth > 1080) closeMenusOnly(); }}
              >
                Programmes<span aria-hidden="true"> ▾</span>
              </button>
              <ul className="dd">
                <li className="sub">
                  <button
                    type="button"
                    className="sb"
                    aria-haspopup="true"
                    aria-expanded={openSub === 'ug'}
                    onClick={() => toggleSub('ug')}
                  >
                    Under Graduate programmes<span aria-hidden="true">&#9656;</span>
                  </button>
                  <ul className="dd2">
                    <li><Link to="/universities?prog=BBA" onClick={closeAll}>BBA<small>Bachelor of Business Administration</small></Link></li>
                    <li><Link to="/universities?prog=BCA" onClick={closeAll}>BCA<small>Bachelor of Computer Applications</small></Link></li>
                    <li><Link to="/universities?prog=BCom" onClick={closeAll}>BCom<small>Bachelor of Commerce</small></Link></li>
                    <li><Link to="/universities?prog=BA" onClick={closeAll}>BA<small>Bachelor of Arts</small></Link></li>
                    <li><Link to="/universities?prog=BSc" onClick={closeAll}>BSc<small>Bachelor of Science</small></Link></li>
                  </ul>
                </li>
                <li className="sub">
                  <button
                    type="button"
                    className="sb"
                    aria-haspopup="true"
                    aria-expanded={openSub === 'pg'}
                    onClick={() => toggleSub('pg')}
                  >
                    Post Graduate programmes<span aria-hidden="true">&#9656;</span>
                  </button>
                  <ul className="dd2">
                    <li><Link to="/universities?prog=MBA" onClick={closeAll}>MBA<small>Master of Business Administration</small></Link></li>
                    <li><Link to="/universities?prog=MCA" onClick={closeAll}>MCA<small>Master of Computer Applications</small></Link></li>
                    <li><Link to="/universities?prog=MSc" onClick={closeAll}>MSc<small>Master of Science</small></Link></li>
                    <li><Link to="/universities?prog=MCom" onClick={closeAll}>MCom<small>Master of Commerce</small></Link></li>
                    <li><Link to="/universities?prog=MA" onClick={closeAll}>MA<small>Master of Arts</small></Link></li>
                  </ul>
                </li>
              </ul>
            </li>

            <li className={`mi${activeMenu === 'uni' ? ' cur' : ''}`}>
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={openMenu === 'uni'}
                onClick={() => toggleMenu('uni')}
                onMouseEnter={() => { if (window.innerWidth > 1080) closeMenusOnly(); }}
              >
                Universities<span aria-hidden="true"> ▾</span>
              </button>
              <ul className="dd">
                <li><Link to="/universities" onClick={closeAll}>Browse all universities</Link></li>
                <li><Link to="/universities#bud" onClick={closeAll}>Find by budget</Link></li>
                <li><Link to="/compare" onClick={closeAll}>Compare universities</Link></li>
                <li><Link to="/reviews" onClick={closeAll}>Student reviews</Link></li>
              </ul>
            </li>

            <li className={`mi${activeMenu === 'car' ? ' cur' : ''}`}>
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={openMenu === 'car'}
                onClick={() => toggleMenu('car')}
                onMouseEnter={() => { if (window.innerWidth > 1080) closeMenusOnly(); }}
              >
                Careers<span aria-hidden="true"> ▾</span>
              </button>
              <ul className="dd">
                <li><Link to="/careers" onClick={closeAll}>Placement reality check</Link></li>
                <li><Link to="/careers#pl-roles" onClick={closeAll}>Job roles by degree and experience</Link></li>
                <li><Link to="/careers#pl-src" onClick={closeAll}>Salary examples and sources</Link></li>
                <li><Link to="/guide" onClick={closeAll}>Choosing guide: things to note</Link></li>
              </ul>
            </li>

            <li
              className={`mi${activeMenu === 'tools' ? ' cur' : ''}`}
              onMouseLeave={() => setHideHoverDd(false)}
            >
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={openMenu === 'tools'}
                onClick={() => toggleMenu('tools')}
                onMouseEnter={() => { if (window.innerWidth > 1080) closeMenusOnly(); }}
              >
                Tools<span aria-hidden="true"> ▾</span>
              </button>
              <ul className="dd" style={hideHoverDd ? { display: 'none' } : undefined}>
                <li><Link to="/" onClick={closeAll}>Why do you want a degree?</Link></li>
                <li><Link to="/compare" onClick={closeAll}>Compare universities</Link></li>
                <li><Link to="/careers" onClick={closeAll}>Career explorer</Link></li>
                <li><Link to="/universities#bud" onClick={closeAll}>Find by budget</Link></li>
                <li>
                  <button
                    type="button"
                    data-act="chat"
                    data-a=""
                    onClick={() => {
                      closeAll();
                      setHideHoverDd(true);
                      const cb = document.getElementById('cb');
                      const cbt = document.getElementById('cbt');
                      if (cb && cb.hidden && cbt) cbt.click();
                    }}
                  >
                    Ask our assistant
                  </button>
                </li>
                <li><Link to="/scholarship" onClick={closeAll}>DegreeChahiye scholarship quiz (win up to ₹5,000)</Link></li>
              </ul>
            </li>

            <li className={`mi${activeMenu === 'about' ? ' cur' : ''}`}>
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={openMenu === 'about'}
                onClick={() => toggleMenu('about')}
                onMouseEnter={() => { if (window.innerWidth > 1080) closeMenusOnly(); }}
              >
                About<span aria-hidden="true"> ▾</span>
              </button>
              <ul className="dd">
                <li><Link to="/about" onClick={closeAll}>About DegreeChahiye</Link></li>
                <li><Link to="/how-we-earn" onClick={closeAll}>How do we earn?</Link></li>
                <li><Link to="/about" onClick={closeAll}>How we get our information</Link></li>
                <li><Link to="/contact" onClick={closeAll}>Contact us</Link></li>
                <li><Link to="/legal" onClick={closeAll}>Disclaimer, privacy and terms</Link></li>
              </ul>
            </li>

            <li className="mobo">
              <button
                type="button"
                className="tbcm tbsm"
                onClick={() => {
                  closeAll();
                  if (window.dcQuiz) window.dcQuiz();
                }}
              >
                ★ Get Scholarship
              </button>
              <Link className="tbcm" to="/contact" onClick={closeAll}>Complimentary Counselling</Link>
              {adminUser && (
                <div className="dc-mob-prof">
                  <div className="dc-mob-prof-info">
                    <span className="dc-hp-av">{avatarInitial}</span>
                    <div>
                      <strong>{adminUser.name}</strong>
                      <small>{adminUser.email}</small>
                    </div>
                  </div>
                  <div className="dc-mob-prof-acts">
                    <Link className="tbcm" to="/admin" onClick={closeAll}>Go To Dashboard</Link>
                    <button type="button" className="tbcm dc-mob-out" onClick={handleAdminLogout}>Logout</button>
                  </div>
                </div>
              )}
            </li>
          </ul>
        </nav>
        <button
          type="button"
          id="thm"
          className="thm"
          aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          title="Switch theme"
          onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        >
          {theme === 'light' ? '🌙' : '☀️'}
        </button>
        <div className="tba">
          <button
            type="button"
            className="btn tbs"
            id="gsb"
            onClick={() => {
              if (window.dcQuiz) window.dcQuiz();
            }}
          >
            <span className="stx" aria-hidden="true">★</span>
            <span className="lg">Get Scholarship</span>
            <span className="sm">Scholarship</span>
          </button>
          <Link className="btn tbc" to="/contact">
            <span className="lg">Complimentary Counselling</span>
            <span className="sm">Counselling</span>
          </Link>
          {adminUser && (
            <div className="dc-hp-wrap" ref={profileRef}>
              <button
                type="button"
                className="dc-hp-btn"
                aria-haspopup="true"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((v) => !v)}
              >
                <span className="dc-hp-av">{avatarInitial}</span>
                <span className="dc-hp-name">{adminUser.name}</span>
                <span className="dc-hp-caret" aria-hidden="true">▾</span>
              </button>
              {profileOpen && (
                <div className="dc-hp-dd" role="menu">
                  <div className="dc-hp-head">
                    <strong>{adminUser.name}</strong>
                    <span>{adminUser.email}</span>
                  </div>
                  <Link className="dc-hp-item" role="menuitem" to="/admin" onClick={closeAll}>
                    Go To Dashboard
                  </Link>
                  <button type="button" className="dc-hp-item dc-hp-out" role="menuitem" onClick={handleAdminLogout}>
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
