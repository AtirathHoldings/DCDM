import React, { useState, useEffect } from 'react';
import { WHATSAPP } from '../data/universities';
import { buildWhatsAppUrl } from '../lib/whatsapp';

export default function ShellWidgets() {
  const [showIntro, setShowIntro] = useState(false);
  useEffect(() => {
    const tIn = setTimeout(() => setShowIntro(true), 80);
    const tOut = setTimeout(() => setShowIntro(false), 2200);
    return () => {
      clearTimeout(tIn);
      clearTimeout(tOut);
    };
  }, []);

  return (
    <>
      <a
        id="wafl"
        className="wafl"
        href={buildWhatsAppUrl(WHATSAPP, "Hi, I'd like to talk to a counsellor about an online degree.")}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
      >
        <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true">
          <path
            fill="#25D366"
            d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-2.9-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.200zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.700 6.700 0 0 1-3.300-2.900c-.2-.4.2-.4.700-1.300.1-.2 0-.3 0-.5l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.300-.2.300-.9.900-.9 2.200s.9 2.500 1.100 2.700c.1.200 1.900 2.900 4.600 4.100 1.700.7 2.400.8 3.200.6.500-.1 1.500-.6 1.700-1.200.2-.6.2-1.100.2-1.200-.1-.2-.2-.2-.5-.4z"
          />
        </svg>
        <span className={`dc-intro-tag dc-intro-wa${showIntro ? ' on' : ''}`}>
          <span>Chat with us on</span>
          <b>WhatsApp</b>
        </span>
      </a>
      <button id="cbt" className="cbt" aria-label="Open chat assistant" aria-expanded="false" aria-controls="cb">
        <span className={`dc-intro-tag dc-intro-cb${showIntro ? ' on' : ''}`}>
          <span>Ask our</span>
          <b>Assistant</b>
        </span>
        <svg viewBox="0 0 24 24" width="38" height="38" fill="none" aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="#2563eb" />
          <circle cx="9.5" cy="11.5" r="1.2" fill="#fff" />
          <circle cx="12.5" cy="11.5" r="1.2" fill="#fff" />
          <circle cx="15.5" cy="11.5" r="1.2" fill="#fff" />
        </svg>
      </button>
      <div id="cbn" className="cbnudge" hidden>
        <button type="button" id="cbnb">Try asking: <b>MBA under ₹2 lakh</b></button>
        <button type="button" id="cbnx" aria-label="Dismiss">✕</button>
      </div>
      <div id="cb" className="cb" role="dialog" aria-label="DegreeChahiye chat assistant" hidden>
        <div className="cbh">
          <b>DegreeChahiye Assistant</b>
          <span>
            <button id="cbc" className="cbcs" type="button">Talk to a counsellor</button>{' '}
            <button id="cbx" type="button" aria-label="Close chat">✕</button>
          </span>
        </div>
        <div id="cbm" className="cbm" aria-live="polite"></div>
        <div className="cbf">
          <input id="cbi" placeholder="Ask fees, eligibility, ranks..." aria-label="Message" />
          <button id="cbs" className="btn" type="button">Send</button>
        </div>
      </div>

      <div id="pq" className="pq" role="dialog" aria-modal="true" aria-labelledby="pqt" hidden>
        <div className="pqc" id="pqc">
          <button type="button" className="pqx" id="pqx" aria-label="Close">&#10005;</button>
          <div id="pqf">
            <span className="cbadge">COMPLIMENTARY COUNSELLING</span>
            <h3 id="pqt">Not sure which degree or university to pick?</h3>
            <p className="pqs" id="pqsub">Tell us a little about you. A counsellor will share fees, eligibility and an honest shortlist, with no pressure.</p>
            <label htmlFor="pqn">Name *</label><input id="pqn" autoComplete="name" />
            <label htmlFor="pqp">Phone *</label><input id="pqp" type="tel" autoComplete="tel" inputMode="numeric" />
            <label htmlFor="pqe">Email ID *</label><input id="pqe" type="email" autoComplete="email" placeholder="you@example.com" />
            <label htmlFor="pqq">Highest educational qualification *</label>
            <select id="pqq" defaultValue="">
              <option value="">Select qualification</option>
              <option>10th pass</option>
              <option>12th pass</option>
              <option>Diploma</option>
              <option>Graduate (Bachelor&apos;s)</option>
              <option>Post-graduate (Master&apos;s)</option>
              <option>Doctorate</option>
            </select>
            <label htmlFor="pqg">Programme *</label>
            <select id="pqg" defaultValue="">
              <option value="">Select programme</option>
              <option>MBA</option>
              <option>MCA</option>
              <option>MSc</option>
              <option>BBA</option>
              <option>BCA</option>
              <option>BCom</option>
              <option>MCom</option>
              <option>MA</option>
              <option>BA</option>
              <option>BSc</option>
            </select>
            <label className="pqk"><input type="checkbox" id="pqc2" /> I agree to be contacted by a counsellor about my inquiry.</label>
            <div style={{ position: 'absolute', left: '-9999px' }} aria-hidden="true"><label htmlFor="cf-hp-popup">Website</label><input id="cf-hp-popup" name="website" type="text" tabIndex={-1} autoComplete="off" /></div>
            <div id="cf-ts-popup"></div>
            <button type="button" className="btn pqb" id="pqgo">Request a call</button>
            <p className="pqm" id="pqm" role="alert"></p>
            <p className="pqo">
              <button type="button" id="pqno">Not now</button> &middot;{' '}
              <button type="button" id="pqoff">Stop showing these</button>
            </p>
          </div>
          <div id="pqd" hidden>
            <h3>Thank you!</h3>
            <p className="pqs" id="pqdp">We are opening WhatsApp with your details. A counsellor will get back to you soon.</p>
            <a id="pqsrc" className="btn" target="_blank" rel="noopener noreferrer" hidden>Open the university&apos;s page</a>{' '}
            <a id="pqwa" className="btn o" target="_blank" rel="noopener noreferrer" hidden>Send my details on WhatsApp</a>{' '}
            <button type="button" className="btn o" id="pqok">Close</button>
          </div>
        </div>
      </div>

      <div id="qz" className="qz" role="dialog" aria-modal="true" aria-labelledby="qzt" hidden>
        <div className="qzc">
          <div className="qzh">
            <b id="qzt">DegreeChahiye Scholarship Quiz</b>
            <span id="qzm" className="qzm"></span>
            <span id="qztm" className="qztm"></span>
            <button type="button" id="qzx" className="qzx" aria-label="Close">&#10005;</button>
          </div>
          <div id="qzb" className="qzb"></div>
        </div>
      </div>
    </>
  );
}
