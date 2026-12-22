import React from 'react';
import PageLayout from '../components/PageLayout';
import { PAGES } from '../data/pages';

export default function Universities() {
  const page = PAGES.universities;
  return (
    <PageLayout pageKey="universities" title={page.title} dataPage={page.dataPage} activeMenu={page.activeMenu}>
      
<section className="ph"><div className="w"><nav className="bc" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> <span>Universities</span></nav><h1>Find your university</h1><p>Every university on the UGC-DEB 2026-27 online lists. Filter by programme, specialisation, state and budget, then compare the ones you like.</p></div></section>
<section id="unis" className="unisec"><div className="w"><div className="fpan">
<div id="spb1" className="spb"></div><div className="stl"><span className="sn">1</span>Choose a programme</div><div className="chips" id="chips"></div><div className="stl"><span className="sn">2</span>Search a university, or pick a state and specialisation</div><div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", marginBottom: "16px" }}><div className="usw"><input id="q" placeholder="Search university" aria-label="Search university" role="combobox" aria-expanded="false" aria-controls="usl" aria-autocomplete="list" autoComplete="off" /><ul id="usl" role="listbox" hidden></ul></div><select id="st" aria-label="State" style={{ maxWidth: "220px" }}></select><select id="sps" aria-label="Specialisation" style={{ maxWidth: "260px", display: "none" }}></select><span id="cnt" className="meta"></span></div><div className="stl"><span className="sn">3</span>Set your budget</div><div className="bud" id="bud"><span className="bl">Budget (total fee)</span><button type="button" className="chip" data-b="0" aria-pressed="true">Any budget</button><button type="button" className="chip" data-b="1" aria-pressed="false">Under ₹1 lakh</button><button type="button" className="chip" data-b="2" aria-pressed="false">₹1 to 1.5 lakh</button><button type="button" className="chip" data-b="3" aria-pressed="false">₹1.5 to 2 lakh</button><button type="button" className="chip" data-b="4" aria-pressed="false">₹2 to 2.5 lakh</button><button type="button" className="chip" data-b="5" aria-pressed="false">Above ₹2.5 lakh</button><label className="bun" id="bun" hidden><input type="checkbox" id="binc" /> Also show universities with no fee listed yet (<span id="bcnt">0</span>)</label></div><p className="bnote" id="bnote" hidden>The budget filter uses the total programme fee (list price) where it has been verified. Many universities do not have a fee listed yet, so they are hidden unless you tick the box.</p></div><div className="tiles" id="tiles"></div><p style={{ textAlign: "center", marginTop: "18px" }}><button className="btn o" id="more">Show more universities</button></p></div></section>

    </PageLayout>
  );
}
