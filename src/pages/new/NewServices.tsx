import { Link } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import { CONTACT_EMAIL } from "@/components/new/micData";
import Blend, { C } from "@/components/new/Blend";

/*
 * Every price here is copied from the live site:
 *   Basic $0 and Full Pass $20/month: src/pages/Auth.tsx (TierComparison).
 *   LaughPass $10 / $18 / $27 a month: src/pages/ShowTN.tsx (PLANS).
 *   Taking sign-ups is free: src/pages/host/HostStart.tsx.
 * If one of those changes, change it here too.
 */

const MENU = [
  {
    n: "01",
    title: "Perform",
    items: [
      { name: "Browse every open mic", price: "Free" },
      { name: "Save your favorite mics", price: "Free" },
      { name: "Free entry to all Comediq open mics", price: "with Full Pass" },
      { name: "Full Pass", price: "$20 a month" },
    ],
  },
  {
    n: "02",
    title: "Laugh",
    items: [
      { name: "Browse shows near you", price: "Free" },
      { name: "Show tickets", price: "set by each show" },
    ],
  },
  {
    n: "03",
    title: "Host",
    items: [
      { name: "Take sign-ups on Comediq", price: "Free" },
      { name: "Featured at the top of tonight's list", price: "with sign-ups" },
    ],
  },
  {
    n: "04",
    title: "LaughPass",
    items: [
      { name: "1 pro NYC show a month", price: "$10 a month" },
      { name: "2 pro NYC shows a month", price: "$18 a month" },
      { name: "4 pro NYC shows a month", price: "$27 a month" },
    ],
  },
];

const STEPS = [
  { n: "01", when: "Today", title: "Pick", body: "Open the list or the map and filter by day, neighborhood or price. Free mics and beginner friendly rooms are a tap away." },
  { n: "02", when: "Before you go", title: "Check", body: "Read how the room takes names: in person, online, or a Comediq sign-up sheet. Note the cost and how long you get." },
  { n: "03", when: "At the mic", title: "Get up", body: "Show up, get on the list, do your time. Mics that take sign-ups on Comediq let you hold a spot before you leave home." },
  { n: "04", when: "After", title: "Track", body: "Log the set, see what worked, and pick the next mic. Do it again tomorrow." },
];

const PLANS = [
  {
    name: "Basic",
    sub: "Browse and get up",
    price: "$0 a month, pay per mic",
    features: ["Browse open mics", "Save your favorite mics", "Basic sign-up access", "Community mic updates"],
    cta: { to: "/auth/create", label: "Start free" },
  },
  {
    name: "Full Pass",
    sub: "For comics who are out a lot",
    price: "$20 a month",
    features: ["Everything in Basic", "Free entry to all Comediq open mics", "No ads", "First access to the newest features"],
    cta: { to: "/auth", label: "Get Full Pass" },
    featured: true,
  },
  {
    name: "LaughPass",
    sub: "Pro shows, every month",
    price: "from $10 a month",
    features: ["1, 2 or 4 pro NYC shows a month", "Roll over up to 2 tickets", "Give tickets to friends"],
    cta: { to: "/showtn", label: "See LaughPass" },
  },
];

const FAQ = [
  {
    q: "Is Comediq free?",
    a: "Browsing every mic and show is free on Basic, which costs $0 a month; you pay each mic whatever it charges. Full Pass is $20 a month and gets you free entry to all Comediq open mics, no ads and first access to new features.",
  },
  {
    q: "Which cities are on Comediq?",
    a: "New York City first, plus the Hudson Valley, Los Angeles and Austin. More scenes are on the way.",
  },
  {
    q: "How do I add or fix a mic?",
    a: "Use Add a mic to put a new one on the list. If a listing is wrong, open the mic's page and use Report, or email hello@comediq.us with the mic, the venue and what changed.",
  },
  {
    q: "I host a mic. What does Comediq cost me?",
    a: "Nothing. Taking sign-ups on Comediq is free and takes about two minutes, and mics that do are featured at the top of tonight's list and drawn larger on the map.",
  },
  {
    q: "How is Mic of the Month picked?",
    a: "Comics vote every month on the leaderboard. The winner gets a month on the front page.",
  },
  {
    q: "How do I cancel Full Pass?",
    a: "Go to Profile, then Manage Subscription. That opens Stripe's billing portal, where you can cancel any time. Your pass stays active until the end of the period you already paid for.",
  },
];

const NewServices = () => (
  <NewLayout>
    <SEO
      title="Plans and Prices | Comediq"
      description="What Comediq costs: free to browse, Full Pass at $20 a month, LaughPass from $10 a month, free for hosts. How to get up at a mic in four steps, and answers to common questions."
      noindex
    />
    <section className="nq-paper" style={{ padding: "clamp(120px, 14vw, 180px) var(--nq-pad-x) clamp(48px, 6.25vw, 80px)" }}>
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 24 }}>
        <h1 className="nq-dxl">The menu.</h1>
        <p className="nq-bl" style={{ maxWidth: 640 }} data-reveal>
          Four things Comediq does well. Most of it is free. Pay only for the extras you actually use.
        </p>
      </div>
    </section>

    <Blend from={C.paper} to={C.ink} />
    <section className="nq-inkbg nq-on-dark" aria-labelledby="nq-menu" style={{ padding: "clamp(32px, 4vw, 56px) var(--nq-pad-x) clamp(40px, 5vw, 64px)" }}>
      <div className="nq-wrap" style={{ padding: 0 }}>
        <div className="nq-head" style={{ marginBottom: 40 }}>
          <h2 id="nq-menu" className="nq-dl" data-reveal="head">On the menu today.</h2>
          <p className="nq-b" style={{ color: "rgba(255,255,255,0.86)" }}>Prices as they are on Comediq today.</p>
        </div>
        {MENU.map((cat) => (
          <div key={cat.n} className="nq-menu-cat" data-reveal>
            <p className="nq-small nq-num" style={{ color: "rgba(255,255,255,0.8)" }}>{cat.n}</p>
            <h3 className="nq-dm">{cat.title}</h3>
            <ul className="nq-menu-items" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {cat.items.map((item) => (
                <li key={item.name} className="nq-menu-item">
                  <span className="nq-bl">{item.name}</span>
                  <span className="nq-dots" aria-hidden="true" />
                  <span className="nq-label nq-price">{item.price}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>

    <Blend from={C.ink} to={C.paper} />
    <section className="nq-paper" aria-labelledby="nq-process" style={{ padding: "clamp(32px, 5vw, 64px) var(--nq-pad-x) clamp(48px, 6vw, 80px)" }}>
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 40 }}>
        <h2 id="nq-process" className="nq-dl" data-reveal="head">How to get up at a mic.</h2>
        <ol className="nq-steps" data-stagger style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {STEPS.map((step) => (
            <li key={step.n} className="nq-step" data-reveal>
              <span className="nq-dl nq-display nq-num" style={{ color: "var(--nq-blue)" }}>{step.n}</span>
              <span className="nq-small nq-muted">{step.when}</span>
              <h3 className="nq-dm">{step.title}</h3>
              <p className="nq-b">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>

    <Blend from={C.paper} to={C.paper2} />
    <section className="nq-paper-2" aria-labelledby="nq-plans" style={{ padding: "clamp(32px, 4vw, 56px) var(--nq-pad-x) clamp(40px, 5vw, 64px)" }}>
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 40 }}>
        <h2 id="nq-plans" className="nq-dl" data-reveal="head">Pick your pass.</h2>
        <div className="nq-plans" data-stagger>
          {PLANS.map((plan) => (
            <div key={plan.name} data-reveal="card" className={`nq-plan${plan.featured ? " nq-plan-featured nq-on-dark" : ""}`}>
              <div style={{ display: "grid", gap: 6 }}>
                <h3 className="nq-dm">{plan.name}</h3>
                <p className="nq-b">{plan.sub}</p>
              </div>
              <p className="nq-ts nq-num">{plan.price}</p>
              <ul>
                {plan.features.map((f) => (
                  <li key={f} className="nq-b">
                    <Check size={18} aria-hidden="true" /> {f}
                  </li>
                ))}
              </ul>
              <Link to={plan.cta.to} className={`nq-btn${plan.featured ? " nq-btn-light" : ""}`} style={{ marginTop: "auto" }}>
                {plan.cta.label}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>

    <Blend from={C.paper2} to={C.paper} />
    <section className="nq-paper" aria-labelledby="nq-faq" style={{ padding: "clamp(32px, 4vw, 56px) var(--nq-pad-x) clamp(88px, 11vw, 140px)" }}>
      <div className="nq-wrap nq-head" style={{ padding: 0, alignItems: "start", gridTemplateColumns: undefined }}>
        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <h2 id="nq-faq" className="nq-dl" data-reveal="head">Questions, answered.</h2>
          <p className="nq-bl">
            Still curious? Email <a className="nq-link" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </p>
        </div>
      </div>
      <div className="nq-wrap nq-faq" data-stagger style={{ padding: 0, marginTop: 40 }}>
        {FAQ.map((item) => (
          <details key={item.q} data-reveal="fade">
            <summary>
              <span className="nq-ts">{item.q}</span>
              <span className="nq-way-icon" aria-hidden="true">
                <Plus size={22} />
              </span>
            </summary>
            <div>
              <p className="nq-bl">{item.a}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  </NewLayout>
);

export default NewServices;
