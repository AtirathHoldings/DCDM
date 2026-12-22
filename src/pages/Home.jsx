import React from 'react';
import PageLayout from '../components/PageLayout';
import { PAGES } from '../data/pages';

export default function Home() {
  const page = PAGES.home;
  return (
    <PageLayout pageKey="home" title={page.title} dataPage={page.dataPage} activeMenu={page.activeMenu}>
      
        <div className="w">

            <header className="hero">
                <h1>Find the right online degree, from a UGC-DEB approved university.</h1>
                <div className="hl">
                    <p>Compare fees, NAAC and NIRF across 146 approved universities, then talk to a counsellor.</p>
                    <div className="trust"><span>UGC-DEB 2026-27 list</span><span>146 universities</span><span>Free
                            comparison</span></div>
                    <p className="hbt"><a className="btn big" href="/universities">Browse universities</a> <a className="btn o"
                            href="/compare">Compare universities</a> <a className="btn o" href="/careers">Explore
                            careers</a></p>
                    <div className="rsb"><label htmlFor="rsi" className="rsl">Why do you want an online degree?</label>
                        <div className="rsw"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2.4" />
                                <path d="M16.5 16.5L21 21" stroke="currentColor" strokeWidth="2.4"
                                    strokeLinecap="round" />
                            </svg><input id="rsi" type="text" role="combobox" aria-expanded="false" aria-controls="rsl"
                                aria-autocomplete="list" placeholder="Choose your reason" autoComplete="off"
                                readOnly /><button id="rsx" type="button" aria-label="Show all reasons">&#9662;</button>
                            <ul id="rsl" role="listbox" hidden></ul>
                        </div>
                    </div>
                </div>
                <div id="heroart" className="art"></div>
                <div id="rsp" className="rsp" hidden aria-live="polite"></div>
            </header>
        </div>
        <section id="tools" className="tls">
            <div className="w">
                <div className="tlh"><span className="cbadge">&#9733; FREE TOOLS</span>
                    <h2>Start here: pick a tool</h2>
                </div>
                <div className="tlg"><button type="button" className="tlc" data-tl="why"><span className="tg">FREE TOOL</span><span
                            className="tli"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                                <path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3zM9.5 19h5M10 22h4"
                                    fill="none" stroke="#1b1f4b" strokeWidth="2" strokeLinecap="round"
                                    strokeLinejoin="round" />
                            </svg></span><b>Why a degree?</b><span className="tlx">Tell us your goal and get tips for
                            choosing the right university.</span><span className="btn tlb">Pick my reason
                            &rarr;</span></button><button type="button" className="tlc" data-tl="cmp"><span className="tg">FREE
                            TOOL</span><span className="tli"><svg viewBox="0 0 24 24" width="26" height="26"
                                aria-hidden="true">
                                <path d="M4 5h7v14H4zM13 5h7v14h-7z" fill="none" stroke="#1b1f4b" strokeWidth="2"
                                    strokeLinejoin="round" />
                                <path d="M7 9h1M7 13h1M16 9h1M16 13h1" stroke="#1b1f4b" strokeWidth="2"
                                    strokeLinecap="round" />
                            </svg></span><b>Compare universities</b><span className="tlx">Fees, eligibility, NIRF and NAAC
                            side by side.</span><span className="btn tlb">Compare now &rarr;</span></button><button
                        type="button" className="tlc" data-tl="car"><span className="tg">FREE TOOL</span><span className="tli"><svg
                                viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                                <path d="M4 20V10l5-5 4 4 7-6M20 3v6h-6" fill="none" stroke="#1b1f4b" strokeWidth="2"
                                    strokeLinecap="round" strokeLinejoin="round" />
                                <path d="M4 20h16" stroke="#1b1f4b" strokeWidth="2" strokeLinecap="round" />
                            </svg></span><b>Career explorer</b><span className="tlx">Typical roles by degree and years of
                            experience.</span><span className="btn tlb">Explore roles &rarr;</span></button><button
                        type="button" className="tlc" data-tl="bud"><span className="tg">FREE TOOL</span><span className="tli"><svg
                                viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                                <circle cx="12" cy="12" r="8.5" fill="none" stroke="#1b1f4b" strokeWidth="2" />
                                <path d="M9 8h6M9 11h6M10 8c3 0 4.5 1.4 4.5 3S13 14 10 14l4.5 3" fill="none"
                                    stroke="#1b1f4b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg></span><b>Find by budget</b><span className="tlx">Filter 146 universities by total
                            fee.</span><span className="btn tlb">Set my budget &rarr;</span></button><button type="button"
                        className="tlc" data-tl="bot"><span className="tg">FREE TOOL</span><span className="tli"><svg
                                viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                                <path
                                    d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"
                                    fill="none" stroke="#1b1f4b" strokeWidth="2" strokeLinejoin="round" />
                                <path d="M8 10h8M8 13h5" stroke="#1b1f4b" strokeWidth="2" strokeLinecap="round" />
                            </svg></span><b>Ask our assistant</b><span className="tlx">Fees, eligibility and rankings in
                            seconds.</span><span className="btn tlb">Ask now &rarr;</span></button></div>
                <div className="tlq">
                    <div><b>Take our 10-question quiz: score 50% to win ₹2,000, or 80% to win ₹5,000</b><span>CAT-style
                            questions. Available on selected universities when you take admission through DegreeChahiye.
                            Terms apply.</span></div><button type="button" className="btn big" id="gsb2">Take the quiz
                        &rarr;</button>
                </div>
            </div>
        </section>
        <section id="programmes">
            <div className="w">
                <h2>Pick a programme</h2>
                <p className="sub">Typical duration and common specialisations seen in the UGC-DEB approved lists.</p>
                <div className="prog" id="prog"></div>
            </div>
        </section>
        <section className="hx" id="home-stats">
            <div className="w"><span className="cbadge">&#9733; AT A GLANCE</span>
                <h2>Online degrees, without the guesswork</h2>
                <p className="sub">Everything on this site starts from the official UGC-DEB 2026-27 lists of approved online
                    universities.</p>
                <div className="hst">
                    <div><b data-n-uni>146</b><span>approved universities listed</span></div>
                    <div><b>10</b><span>programme types, UG and PG</span></div>
                    <div><b>2026-27</b><span>UGC-DEB session</span></div>
                    <div><b>₹0</b><span>what you pay us for guidance</span></div>
                </div>
            </div>
        </section>
        <section className="hx" id="home-how">
            <div className="w"><span className="cbadge">HOW IT WORKS</span>
                <h2>From a rough idea to an admission, in four steps</h2>
                <div className="hhw">
                    <article>
                        <h3>Explore</h3>
                        <p>Pick a programme and filter approved universities by specialisation, state and budget.</p>
                    </article>
                    <article>
                        <h3>Compare</h3>
                        <p>Put two universities side by side: fees, eligibility, NIRF and NAAC, each with its source.
                        </p>
                    </article>
                    <article>
                        <h3>Talk to a counsellor</h3>
                        <p>Complimentary and with no obligation. We confirm the fee, eligibility and intake dates with
                            you.</p>
                    </article>
                    <article>
                        <h3>Enrol, with support</h3>
                        <p>Help with the application, and guidance through the degree, not only until the admission.</p>
                    </article>
                </div>
            </div>
        </section>
        <section className="hx" id="home-pages">
            <div className="w"><span className="cbadge">EXPLORE THE SITE</span>
                <h2>Everything in its own place</h2>
                <div className="hpg"><a href="/universities">
                        <h3>Universities</h3>
                        <p>All approved universities, with filters for programme, specialisation, state and budget.</p>
                        <span className="go">Browse universities &rarr;</span>
                    </a><a href="/compare">
                        <h3>Compare</h3>
                        <p>Two universities, one programme, one table. Like for like.</p><span className="go">Compare now
                            &rarr;</span>
                    </a><a href="/careers">
                        <h3>Careers and placements</h3>
                        <p>What to realistically expect, and the roles each degree leads to.</p><span className="go">Explore
                            careers &rarr;</span>
                    </a><a href="/guide">
                        <h3>Choosing guide</h3>
                        <p>Things to check before you pay for any online degree.</p><span className="go">Read the checklist
                            &rarr;</span>
                    </a><a href="/scholarship">
                        <h3>Scholarship quiz</h3>
                        <p>Ten questions. Score well to unlock a DegreeChahiye scholarship on selected universities.</p>
                        <span className="go">See the quiz &rarr;</span>
                    </a><a href="/how-we-earn">
                        <h3>How we earn</h3>
                        <p>Free for you. A university pays us only when you enrol through us and only where we have an
                            agreement.</p><span className="go">Read how &rarr;</span>
                    </a></div>
            </div>
        </section>
        <section className="hx" id="home-trust">
            <div className="w"><span className="cbadge">&#9733; WHY TRUST US</span>
                <h2>What we promise on every page</h2>
                <div className="htr">
                    <article>
                        <h3>Sources and dates</h3>
                        <p>Fees carry the source and the date we checked them. What we could not confirm is marked, not
                            hidden.</p>
                    </article>
                    <article>
                        <h3>Ranked, not sponsored</h3>
                        <p>Universities are ordered by NIRF rank, not by commission.</p>
                    </article>
                    <article>
                        <h3>Free for you</h3>
                        <p>You never pay us. You never pay more than the university's own fee.</p>
                    </article>
                    <article>
                        <h3>No invented claims</h3>
                        <p>No made-up reviews, rankings or placement promises.</p>
                    </article>
                </div>
                <div className="hcta" style={{ marginTop: "28px" }}>
                    <div>
                        <h2>Not sure where to start?</h2>
                        <p>Tell us what you want to study. A counsellor will share fees, eligibility and an honest
                            shortlist.</p>
                    </div>
                    <div className="row"><a className="btn big" href="/contact">Complimentary Counselling</a><a
                            className="btn o" href="/about">About us</a></div>
                </div>
            </div>
        </section>

    
    </PageLayout>
  );
}
