import React from 'react';
import PageLayout from '../components/PageLayout';
import { PAGES } from '../data/pages';

export default function Reviews() {
  const page = PAGES.reviews;
  return (
    <PageLayout pageKey="reviews" title={page.title} dataPage={page.dataPage} activeMenu={page.activeMenu}>
      
<section className="ph"><div className="w"><nav className="bc" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> <span>Reviews</span></nav><h1>Student reviews</h1><p>Honest experiences from students of online universities, read by our team before they are published.</p></div></section>
<section><div className="w">
<div className="rvh"><div><div className="rvavg" id="rvavg" hidden></div><p className="rvnote">Every review is read by our team before it goes live. A <b>Verified student</b> tag means we checked the student's university ID card. Reviews without the tag are marked <b>Not verified</b>: they are the student's own words, and we have only confirmed with the student that they have taken admission. We never pay for reviews, and we do not delete honest negative ones.</p></div><a className="btn" href="#rvform" data-rvgo>Write a review</a></div>
<div id="rvlist" className="rvg" aria-live="polite"><p className="rvempty">Loading reviews…</p></div>
<h2 id="rvform" className="rvt">Write your review</h2>
<form id="rvf" className="rvf" noValidate>
<p className="rvhint">For students who are studying, or have studied, at an online university. Your phone number and email ID are used only to verify you and are never shown. Your <b>name, rating and review</b> will be shown on this website once approved.</p>
<div className="rvr"><label>Your name<input id="rvn" autoComplete="name" maxLength="60" /></label><label>Mobile number<input id="rvp" type="tel" autoComplete="tel" inputMode="numeric" /></label></div>
<div className="rvr"><label>Email ID<input id="rve" type="email" autoComplete="email" /></label><label>University<input id="rvu" list="rvul" maxLength="120" placeholder="Start typing the university name" /><datalist id="rvul"></datalist></label></div>
<div className="rvr"><label>Programme<input id="rvg" maxLength="60" placeholder="e.g. MBA, BCA" /></label><label>Your status<select id="rvs"><option value="">Select</option><option>Currently studying</option><option>Completed the programme</option><option>Enrolled recently (first semester)</option></select></label></div>
<div className="rvr"><label>Rating<select id="rvr"><option value="">Select</option><option value="5">5 – Excellent</option><option value="4">4 – Good</option><option value="3">3 – Average</option><option value="2">2 – Poor</option><option value="1">1 – Very poor</option></select></label>
<div className="rvph"><span className="rvl">University ID card (optional, for the "Verified student" tag)</span><div className="rvpw"><span id="rvfn" className="rvfn" hidden></span><label className="btn o rvpb">Choose file<input id="rvid" type="file" accept="image/jpeg,image/png,application/pdf,image/*" hidden /></label></div><small>A photo, screenshot or PDF of your university ID card (a soft copy is fine). Only our team sees it. It is <b>never published</b> and is deleted as soon as we have checked it. You may cover your ID number. Without it, your review can still be published, marked "Not verified".</small></div></div>
<label>Your review <small id="rvcnt">0 / 1000</small><textarea id="rvb" rows="6" maxLength="1000" placeholder="What was good, what was not? Teaching, exams, support, fees, recognition… Please don't include phone numbers or abuse."></textarea></label>
<label className="rvc"><input type="checkbox" id="rva" /><span>I am 18 years or older.</span></label>
<label className="rvc"><input type="checkbox" id="rvc" /><span>I agree that Degedu Solutions Private Limited (DegreeChahiye) may publish my name, rating and review on degreechahiye.com, and that it may edit out phone numbers or abusive text. I can ask to remove it any time. If I upload an ID card, I agree that it may be viewed by the team to verify me and will then be deleted. I have read the <a href="/legal#privacy">Privacy Policy</a>.</span></label>
<div style={{ position: 'absolute', left: '-9999px' }} aria-hidden="true"><label htmlFor="cf-hp-review">Website</label><input id="cf-hp-review" name="website" type="text" tabIndex={-1} autoComplete="off" /></div>
<div id="cf-ts-review"></div>
<p id="rvmsg" className="rvmsg" role="status"></p>
<button type="submit" className="btn big" id="rvsub">Submit for review</button>
</form>
</div></section>


    </PageLayout>
  );
}
