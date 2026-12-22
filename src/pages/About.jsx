import React from 'react';
import PageLayout from '../components/PageLayout';
import { PAGES } from '../data/pages';

export default function About() {
  const page = PAGES.about;
  return (
    <PageLayout pageKey="about" title={page.title} dataPage={page.dataPage} activeMenu={page.activeMenu}>
      
<section className="ph"><div className="w"><nav className="bc" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> <span>About</span></nav><h1>About DegreeChahiye</h1><p>A student-centric guide to online degrees in India.</p></div></section>
<section id="about"><div className="w"><div className="abi"><p className="abl">This website has been designed to be <b>student-centric</b>, giving you <b>direct answers and no hyped information</b>.</p><p>We understand that you will do this degree only once in your life. It is very important to us that you make a <b>well-informed decision</b>, instead of being hyped by any counsellor into taking admission in a university that may not serve you right.</p></div>
<div className="abg"><article className="abc"><h3>Who we are</h3><p>DegreeChahiye helps students and working professionals find the right online degree in India. We bring approved online programmes, specialisations, fees, eligibility and rankings together in one place, so you can compare your options before you decide.</p><p>DegreeChahiye is a brand of <b>Degedu Solutions Private Limited</b>, based in Kolkata, India. We are an information and counselling service. We are not a university, and we do not run any programme.</p></article>
<article className="abc" id="about-data"><h3>How we get our information</h3><ul><li>The universities and programmes listed come from the <b>UGC-DEB 2026-27</b> online lists.</li><li>Fees, eligibility and specialisations come from the universities’ own programme pages and brochures.</li><li>If a detail is not confirmed, we show <b>“Ask counsellor”</b> instead of guessing.</li><li>NIRF ranks come from the India Rankings 2025 (University category). NAAC grades are shown as stated by the university until we verify them.</li><li>Approval is given per programme and per session, so always check <b>deb.ugc.ac.in</b> before you pay.</li></ul></article>
<article className="abc" id="about-promise"><h3>What you can expect from us</h3><ul><li>Plain, clear information on fees, eligibility and what you will study.</li><li>Details that are unverified are marked, not hidden.</li><li>No invented reviews, rankings or placement claims.</li><li>Counselling to help you decide, not to push one university.</li><li>No one can guarantee an admission, a job or a salary hike, and we will not promise one.</li></ul></article></div>
</div></section>
<section id="about-stats"><div className="w"><div className="abs"><div><b>146</b><span>universities listed</span></div><div><b>10</b><span>programme types</span></div><div><b>2026-27</b><span>UGC-DEB session</span></div><a className="btn" href="/contact">Talk to a counsellor</a></div></div></section>

    </PageLayout>
  );
}
