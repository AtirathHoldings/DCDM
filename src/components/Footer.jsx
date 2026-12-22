import React from 'react';
import { Link } from 'react-router-dom';
import logoImg from '../assets/logo.jpg';

export default function Footer() {
  return (
    <div className="ftr">
      <div className="w">
        <div className="ftg">
          <div>
            <Link className="logo" to="/"><img className="dc-logo-img" src={logoImg} alt="" width={44} height={44} style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />Degree<b>Chahiye</b></Link>
            <p>
              Compare UGC-DEB approved online degrees, see where each fee comes from, and talk to a counsellor who is free for you.
            </p>
            <div className="ft-social">
              <a href="https://www.linkedin.com/company/degedu-solutions/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>
              </a>
              <a href="https://www.instagram.com/degree_chahiye_degree_milega?hvrq=eDl0dnQ1YWs1cWZt" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/></svg>
              </a>
              <a href="https://www.facebook.com/degreechahiyedegreemilega/?rdid=JjKLrVzoSZZFh7P7&checkpoint_src=any" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02z"/></svg>
              </a>
              <a href="https://mail.google.com/mail/?view=cm&fs=1&to=abhirup.anand@degreechahiye.com" target="_blank" rel="noopener noreferrer" aria-label="Mail" title="Mail">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>
              </a>
            </div>
          </div>
          <div>
            <h4>Quick links</h4>
            <ul>
              <li><Link to="/universities">Universities</Link></li>
              <li><Link to="/scholarship">Scholarship quiz</Link></li>
              <li><Link to="/universities#bud">Find my Budget</Link></li>
              <li><Link to="/compare">Compare Universities</Link></li>
              <li><Link to="/reviews#rvform">Write a review</Link></li>
            </ul>
          </div>
          <div>
            <h4>Company</h4>
            <ul>
              <li><Link to="/about">About us</Link></li>
              <li><Link to="/careers">Careers</Link></li>
              <li><Link to="/guide">FAQ&apos;s</Link></li>
              <li><Link to="/reviews">Testimonials</Link></li>
              <li><Link to="/contact">Contact us</Link></li>
            </ul>
          </div>
          <div>
            <h4>Legal</h4>
            <ul>
              <li><Link to="/legal">Disclaimer</Link></li>
              <li><Link to="/legal#privacy">Privacy Policy</Link></li>
              <li><Link to="/legal#terms">Terms of use</Link></li>
              <li><Link to="/how-we-earn">How we earn</Link></li>
            </ul>
          </div>
          <div className="ft-col-admin">
            <Link to="/admin" className="btn ft-admin">
              Admin login
            </Link>
            <div className="ft-badges">
              <a href="https://www.naac.gov.in/index.php/en/" target="_blank" rel="noopener noreferrer" aria-label="NAAC">
                <svg viewBox="0 0 112 36" width="112" height="36" aria-hidden="true">
                  <rect width="110" height="36" rx="8" fill="#10132e" stroke="#f5a524" strokeWidth="1.5" />
                  <circle cx="18" cy="18" r="9" fill="#f5a524" />
                  <path d="M14 18l3 3 5-6" fill="none" stroke="#10132e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  <text x="34" y="16" fill="#fff" fontFamily="Sora,sans-serif" fontSize="11" fontWeight="800">NAAC</text>
                  <text x="34" y="27" fill="#cdd1f5" fontFamily="Nunito Sans,sans-serif" fontSize="8" fontWeight="700">ACCREDITED</text>
                </svg>
              </a>
              <a href="https://www.nirfindia.org" target="_blank" rel="noopener noreferrer" aria-label="NIRF">
                <svg viewBox="0 0 112 36" width="112" height="36" aria-hidden="true">
                  <rect width="110" height="36" rx="8" fill="#10132e" stroke="#0e9f8e" strokeWidth="1.5" />
                  <circle cx="18" cy="18" r="9" fill="#0e9f8e" />
                  <path d="M18 12l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#fff" />
                  <text x="34" y="16" fill="#fff" fontFamily="Sora,sans-serif" fontSize="11" fontWeight="800">NIRF</text>
                  <text x="34" y="27" fill="#cdd1f5" fontFamily="Nunito Sans,sans-serif" fontSize="8" fontWeight="700">2025 Rankings</text>
                </svg>
              </a>
            </div>
          </div>
        </div>
        <div className="ft-addr">
          <h3>Degedu Solutions Private Limited</h3>
          <p>
            11th Floor, Workzone, Industry House, Camac Street, Elgin, Kolkata - 700017, West Bengal, India &middot;{' '}
            <a
              href="https://www.google.com/maps/search/?api=1&query=Workzone%2C+Industry+House%2C+Camac+Street%2C+Elgin%2C+Kolkata+700017"
              target="_blank"
              rel="noopener noreferrer"
            >
              View on map
            </a>
          </p>
        </div>
        <div className="ftb">
          <p>&copy; 2026 Degedu Solutions Private Limited. DegreeChahiye is a brand of Degedu Solutions Private Limited and degreechahiye.com is owned by it.</p>
        </div>
      </div>
    </div>
  );
}
