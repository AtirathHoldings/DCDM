import React from 'react';
import PageLayout from '../components/PageLayout';
import { PAGES } from '../data/pages';

export default function Contact() {
  const page = PAGES.contact;
  return (
    <PageLayout pageKey="contact" title={page.title} dataPage={page.dataPage} activeMenu={page.activeMenu}>
      
<section className="ph"><div className="w"><nav className="bc" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> <span>Contact</span></nav><h1>Contact us</h1><p>Message us on WhatsApp, ask the assistant, or fill in the form and a counsellor will get back to you.</p></div></section>
<section id="lead"><div className="w"><div className="form"><div className="fintro"><h2>Get complimentary counselling</h2><p>Tell us what you want to study. A counsellor will share fees, eligibility and the right shortlist — free, and with no obligation.</p><ul className="fben"><li>Compare UGC-DEB approved universities for your goal</li><li>Clear answers on fees, EMI and scholarships</li><li>Help checking eligibility and admission dates</li><li>Guidance on which degree your employer or exam accepts</li></ul><div className="fstat"><div><b>146</b><span>universities</span></div><div><b>10+</b><span>programmes</span></div><div><b>UGC-DEB</b><span>2026-27 list</span></div><img className="cimg" src="counselling.jpg" alt="A student receiving higher-education counselling from an advisor" /></div></div>
<div className="f"><label htmlFor="n">Name *</label><input id="n" autoComplete="name" /><label htmlFor="p">Phone *</label><input id="p" type="tel" autoComplete="tel" /><label htmlFor="e">Email ID *</label><input id="e" type="email" autoComplete="email" placeholder="you@example.com" /><label htmlFor="ql">Highest educational qualification *</label><select id="ql"><option value="">Select qualification</option><option>10th pass</option><option>12th pass</option><option>Diploma</option><option>Graduate (Bachelor's)</option><option>Post-graduate (Master's)</option><option>Doctorate</option></select><label htmlFor="g">Programme *</label><select id="g"><option value="">Select programme</option><option>MBA</option><option>MCA</option><option>MSc</option><option>BBA</option><option>BCA</option><option>MCom</option><option>MA</option><option>BCom</option><option>BA</option><option>BSc</option></select><label htmlFor="sq">Preferred specialisation *</label><select id="sq"><option value="">Select programme first</option></select><div style={{ position: 'absolute', left: '-9999px' }} aria-hidden="true"><label htmlFor="cf-hp-contact">Website</label><input id="cf-hp-contact" name="website" type="text" tabIndex={-1} autoComplete="off" /></div><div id="cf-ts-contact"></div><button className="btn" id="go">Request a call</button><small id="msg"></small></div></div></div></section>
<section><div className="w"><div className="cxg">
<article><h3>WhatsApp</h3><p>Message our counsellors directly. We reply as soon as we can.</p><button type="button" className="btn" data-wa>Chat on WhatsApp</button></article>
<article><h3>Ask the assistant</h3><p>Shortlist universities by programme, budget and state, any time of day.</p><button type="button" className="btn o" data-chat>Open the assistant</button></article>
<article><h3>Scholarship quiz</h3><p>Ten questions and a score that can unlock a DegreeChahiye scholarship.</p><a className="btn o" href="/scholarship">See the quiz</a></article>
<article><h3>Our office</h3><p><b>Degedu Solutions Private Limited</b><br />11th Floor, Workzone, Industry House, Camac Street, Elgin, Kolkata - 700017, West Bengal, India</p><a className="btn o" href="https://www.google.com/maps/search/?api=1&query=Workzone%2C+Industry+House%2C+Camac+Street%2C+Elgin%2C+Kolkata+700017" target="_blank" rel="noopener">View on map</a></article>
</div></div></section>


    </PageLayout>
  );
}
