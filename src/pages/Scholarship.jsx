import React from 'react';
import PageLayout from '../components/PageLayout';
import { PAGES } from '../data/pages';

export default function Scholarship() {
  const page = PAGES.scholarship;
  return (
    <PageLayout pageKey="scholarship" title={page.title} dataPage={page.dataPage} activeMenu={page.activeMenu}>
      
<section className="ph"><div className="w"><nav className="bc" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> <span>Scholarship</span></nav><h1>DegreeChahiye scholarship quiz</h1><p>Ten questions, about fifteen minutes, and a score you can use.</p></div></section>
<section><div className="w"><div className="prs" style={{ paddingTop: "0" }}>
<h2>How it works</h2>
<div className="scg"><article><h3>1. Share your details</h3><p>A short enquiry form comes first. A counsellor can then help you with the next steps.</p></article><article><h3>2. Take the quiz</h3><p>Ten CAT-style questions in a timed quiz. You can close it at any time.</p></article><article><h3>3. See your score</h3><p>A good score can unlock a DegreeChahiye scholarship of up to ₹5,000.</p></article></div>
<p>The DegreeChahiye scholarship is available on selected universities, when you take admission through DegreeChahiye. The list of eligible universities and programmes is shown when you finish the quiz. Terms apply and are shown before you start.</p>

<p><button type="button" className="btn big" data-quiz>Take the quiz &rarr;</button> &nbsp; <a className="btn o" href="/how-we-earn">How we fund scholarships</a></p>
</div></div></section>


    </PageLayout>
  );
}
