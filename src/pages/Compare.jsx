import React from 'react';
import PageLayout from '../components/PageLayout';
import { PAGES } from '../data/pages';

export default function Compare() {
  const page = PAGES.compare;
  return (
    <PageLayout pageKey="compare" title={page.title} dataPage={page.dataPage} activeMenu={page.activeMenu}>
      
<section className="ph"><div className="w"><nav className="bc" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> <span>Compare</span></nav><h1>Compare universities side by side</h1><p>Pick a university and a programme, add a second university, and see fees, eligibility, rankings and specialisations in one view.</p></div></section>
<section id="compare" className="cmpsec"><div className="w"><div className="cmp"><div id="spb2" className="spb"></div>
<div className="steps"><div className="stp"><label htmlFor="s0"><span className="sn">1</span>University</label><select id="s0" aria-label="University 1"></select></div><div className="stp"><label htmlFor="s2"><span className="sn">2</span>Programme</label><select id="s2" aria-label="Programme"></select></div><div className="stp"><label htmlFor="s3"><span className="sn">3</span>Specialisation</label><select id="s3" aria-label="Specialisation"></select></div><div className="stp"><label htmlFor="s1"><span className="sn">4</span>Compare with</label><select id="s1" aria-label="University 2" style={{ display: "none" }}></select><button className="btn" id="add2" type="button">+ Add another university to compare</button></div></div>
<div className="qk"><b>Try a popular comparison:</b><button type="button" className="chip" data-q="MBA|Manipal Academy of Higher Education|Amrita Vishwa Vidyapeetham">MBA: Manipal vs Amrita</button><button type="button" className="chip" data-q="MBA|Chandigarh University|Lovely Professional University">MBA: Chandigarh vs LPU</button><button type="button" className="chip" data-q="MBA|Vellore Institute of Technology|Andhra University">MBA: VIT vs Andhra</button><button type="button" className="chip" data-q="MCA|Amrita Vishwa Vidyapeetham|Vellore Institute of Technology">MCA: Amrita vs VIT</button><button type="button" className="chip" data-q="MBA|Jain University|Amity University (Uttar Pradesh)">MBA: Jain vs Amity</button></div>
<div className="tw"><table id="ct"></table></div></div></div></section>

    </PageLayout>
  );
}
