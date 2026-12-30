import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import { CONTACT_EMAIL, INSTAGRAM_APP } from "@/components/new/micData";
import { SectionLabel } from "@/components/new/MicGlyph";

const TOPICS = [
  "Adding or fixing a mic",
  "Hosting on Comediq",
  "Full Pass or LaughPass",
  "Press or partnerships",
  "Something else",
];

/**
 * Contact form, inverse pyramid: the biggest, widest field first, and each
 * row after it narrower and smaller, so it feels easier as you go.
 *
 * There is no contact backend in the repo, so the form opens the visitor's
 * own email app with the message filled in, addressed to the same inbox the
 * rest of the site uses. Nothing is stored and nothing is sent from here.
 */
const ContactForm = () => {
  const [message, setMessage] = useState("");
  const [topic, setTopic] = useState(TOPICS[0]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "missing" | "opened">("idle");

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !name.trim()) {
      setStatus("missing");
      return;
    }
    const subject = `${topic}, from ${name.trim()}`;
    const body = `${message.trim()}\n\n${name.trim()}${email.trim() ? `\n${email.trim()}` : ""}`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setStatus("opened");
  };

  return (
    <form className="nq-form" onSubmit={onSubmit} noValidate>
      <div className="nq-field nq-f1">
        <label htmlFor="nq-msg">What is on your mind?</label>
        <textarea
          id="nq-msg"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="A new mic, a wrong time, a show you are producing, a hello."
          required
          aria-required="true"
        />
      </div>
      <div className="nq-field nq-f2">
        <label htmlFor="nq-topic">This is about</label>
        <select id="nq-topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
          {TOPICS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="nq-field nq-f3">
        <label htmlFor="nq-name">Your name</label>
        <input id="nq-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required aria-required="true" />
      </div>
      <div className="nq-field nq-f4">
        <label htmlFor="nq-email">Your email (optional)</label>
        <input id="nq-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
      </div>
      <div style={{ display: "grid", gap: 10, marginTop: 8, justifyItems: "start" }}>
        <button type="submit" className="nq-btn">
          Write the email <ArrowRight size={18} aria-hidden="true" />
        </button>
        <p className="nq-small nq-muted">Opens your email app with this message to {CONTACT_EMAIL}. Nothing is sent until you hit send there.</p>
        <p className="nq-label" role="status" aria-live="polite" style={{ color: status === "missing" ? "#8A1C1C" : "var(--nq-blue)" }}>
          {status === "missing" ? "Add a message and your name first." : status === "opened" ? "Your email app should be open now. If not, write to us at the address on the right." : ""}
        </p>
      </div>
    </form>
  );
};

const NewContact = () => (
  <NewLayout>
    <SEO
      title="Contact Comediq"
      description="Add or fix a mic, ask about hosting, Full Pass or LaughPass, or just say hi. Email bookings@comediq.com or DM @comediqapp."
      noindex
    />
    <section className="nq-skytop" style={{ padding: "clamp(120px, 12.5vw, 160px) var(--nq-pad-x) clamp(72px, 9.4vw, 120px)" }}>
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(32px, 4vw, 48px)" }}>
        <div style={{ display: "grid", gap: 16 }}>
          <SectionLabel>Contact</SectionLabel>
          <h1 className="nq-dxl">Let us talk.</h1>
          <p className="nq-bl" style={{ maxWidth: 620 }}>
            New mic, new time, new cover? A show you want listed? Tell us and we will update it, so comics stop asking you.
          </p>
        </div>
        <div className="nq-contact-grid">
          <div className="nq-order nq-on-light" data-reveal="card">
            <h2 className="nq-ts" style={{ marginBottom: 4 }}>Your note</h2>
            <p className="nq-b nq-muted" style={{ marginBottom: 20 }}>Start with the big stuff. The rest is quick.</p>
            <ContactForm />
          </div>
          <dl style={{ margin: 0, display: "grid", gap: 24, alignContent: "start" }}>
            <div>
              <dt className="nq-small nq-muted">Email</dt>
              <dd style={{ margin: 0 }}>
                <a className="nq-link nq-ts" href={`mailto:${CONTACT_EMAIL}`} style={{ overflowWrap: "anywhere" }}>{CONTACT_EMAIL}</a>
              </dd>
            </div>
            <div>
              <dt className="nq-small nq-muted">Instagram</dt>
              <dd style={{ margin: 0 }}>
                <a className="nq-link nq-ts" href={INSTAGRAM_APP} target="_blank" rel="noopener noreferrer">@comediqapp</a>
              </dd>
            </div>
            <div>
              <dt className="nq-small nq-muted">Based in</dt>
              <dd className="nq-ts" style={{ margin: 0 }}>New York City</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <section className="nq-paper-2" aria-labelledby="nq-other" style={{ padding: "clamp(32px, 4vw, 56px) var(--nq-pad-x) clamp(88px, 11vw, 140px)" }}>
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 40 }}>
        <div style={{ display: "grid", gap: 14 }}>
          <SectionLabel>More ways to help</SectionLabel>
          <h2 id="nq-other" className="nq-dl" data-reveal="head">Other ways in.</h2>
        </div>
        <div className="nq-ways-in" data-stagger>
          <Link to="/v3/listing" data-reveal="card">
            <h3 className="nq-dm">Add a mic</h3>
            <p className="nq-b">Know a room that is not on the list? Put it on.</p>
            <span className="nq-link nq-label">Add a mic <ArrowRight size={16} aria-hidden="true" /></span>
          </Link>
          <Link to="/host/start" data-reveal="card">
            <h3 className="nq-dm">Take sign-ups</h3>
            <p className="nq-b">Hosts: run your sign-up list on Comediq in about two minutes. It is free.</p>
            <span className="nq-link nq-label">Start hosting <ArrowRight size={16} aria-hidden="true" /></span>
          </Link>
          <Link to="/advertise" data-reveal="card">
            <h3 className="nq-dm">Advertise</h3>
            <p className="nq-b">Reach comics and comedy fans where they look for tonight's plans.</p>
            <span className="nq-link nq-label">Advertise with us <ArrowRight size={16} aria-hidden="true" /></span>
          </Link>
        </div>
      </div>
    </section>
  </NewLayout>
);

export default NewContact;
