// Archived Dec 30, 2026: the role-picker version before each role got its own questions. Not routed.
import { useState, type FormEvent } from "react";
import { ArrowRight, Check } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import { SectionLabel } from "@/components/new/MicGlyph";
import { supabase } from "@/integrations/supabase/client";

/**
 * "Get the app" lands here until the app is live on the App Store.
 * Dec 30, 2026: visitors first tick what they are (comedian, comedy fan,
 * comedy producer; any mix). Everyone leaves email and phone; comedians also
 * get the stand-up numbers, fans get shows a month, producers get their show.
 * Rows go to public.app_beta_signups_v2 (insert-only for visitors, readable
 * by admins). The old app_beta_signups table stays as it was.
 *
 * Inverse pyramid: email is the widest and biggest field, each row after it
 * is narrower and smaller.
 */
type Status = "idle" | "missing" | "sending" | "done" | "error";
type Role = "comedian" | "fan" | "producer";
const ROLES: { value: Role; label: string }[] = [
  { value: "comedian", label: "Comedian" },
  { value: "fan", label: "Comedy fan" },
  { value: "producer", label: "Comedy producer" },
];

const BetaForm = () => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [showsMonth, setShowsMonth] = useState("");
  const [producerShow, setProducerShow] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [years, setYears] = useState("");
  const [sets, setSets] = useState("");
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<"spent" | "earned">("spent");
  const [status, setStatus] = useState<Status>("idle");

  const isComic = roles.includes("comedian");
  const isFan = roles.includes("fan");
  const isProducer = roles.includes("producer");
  const toggleRole = (r: Role) => setRoles((cur) => (cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r]));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const yearsN = Number(years);
    const setsN = Number(sets);
    const amountN = Number(amount || 0);
    const showsN = Number(showsMonth || 0);
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
    const phoneOk = phone.replace(/\D/g, "").length >= 7;
    const comicOk = !isComic || (years !== "" && sets !== "" && yearsN >= 0 && setsN >= 0 && amountN >= 0);
    if (roles.length === 0 || !emailOk || !phoneOk || !comicOk || !(showsN >= 0)) {
      setStatus("missing");
      return;
    }
    setStatus("sending");
    const { error } = await supabase.from("app_beta_signups_v2" as never).insert({
      roles,
      email: cleanEmail,
      phone: phone.trim(),
      years_standup: isComic ? Math.min(80, Math.round(yearsN * 10) / 10) : null,
      sets_per_week: isComic ? Math.min(50, Math.round(setsN)) : null,
      weekly_amount_cents: isComic ? Math.min(10000000, Math.round(amountN * 100)) : null,
      amount_direction: isComic ? direction : null,
      shows_per_month: isFan && showsMonth !== "" ? Math.min(100, Math.round(showsN)) : null,
      producer_show: isProducer && producerShow.trim() ? producerShow.trim().slice(0, 200) : null,
      source: "new-site",
    } as never);
    setStatus(error ? "error" : "done");
  };

  if (status === "done") {
    return (
      <div className="nq-beta-done" role="status">
        <span className="nq-beta-check" aria-hidden="true"><Check size={26} /></span>
        <h2 className="nq-dm">You are on the list.</h2>
        <p className="nq-b">
          We will email you a link to beta test the new Comediq app, and you will get to give feedback straight to Adam, the comic who builds it.
        </p>
      </div>
    );
  }

  return (
    <form className="nq-form nq-beta-form" onSubmit={onSubmit} noValidate>
      <fieldset className="nq-beta-roles">
        <legend>I am a... <span className="nq-beta-hint">(pick all that fit)</span></legend>
        <div className="nq-beta-role-row">
          {ROLES.map((r) => (
            <label key={r.value} className="nq-beta-role" data-on={roles.includes(r.value) || undefined}>
              <input type="checkbox" checked={roles.includes(r.value)} onChange={() => toggleRole(r.value)} />
              <span>{r.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="nq-field nq-f1">
        <label htmlFor="beta-email">Email</label>
        <input id="beta-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="you@email.com" required aria-required="true" />
      </div>
      <div className="nq-field nq-f2">
        <label htmlFor="beta-phone">Phone number</label>
        <input id="beta-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="(555) 123-4567" required aria-required="true" />
      </div>
      {isComic && (
        <>
      <div className="nq-f3 nq-beta-pair">
        <div className="nq-field">
          <label htmlFor="beta-years">Years doing stand-up</label>
          <input id="beta-years" type="number" min={0} max={80} step={0.5} inputMode="decimal" value={years} onChange={(e) => setYears(e.target.value)} placeholder="2" required aria-required="true" />
        </div>
        <div className="nq-field">
          <label htmlFor="beta-sets">Times on stage a week</label>
          <input id="beta-sets" type="number" min={0} max={50} step={1} inputMode="numeric" value={sets} onChange={(e) => setSets(e.target.value)} placeholder="4" required aria-required="true" />
        </div>
      </div>
      <div className="nq-field nq-f4">
        <label htmlFor="beta-amount">Money you {direction === "spent" ? "spend" : "earn"} on open mics a week</label>
        <div className="nq-beta-money">
          <span className="nq-beta-dollar" aria-hidden="true">$</span>
          <input id="beta-amount" type="number" min={0} step={0.01} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} onBlur={() => amount !== "" && setAmount(Number(amount).toFixed(2))} placeholder="0.00" />
          <select aria-label="Spent or earned" value={direction} onChange={(e) => setDirection(e.target.value as "spent" | "earned")}>
            <option value="spent">Spent</option>
            <option value="earned">Earned</option>
          </select>
        </div>
      </div>

        </>
      )}
      {isFan && (
        <div className="nq-field nq-f3">
          <label htmlFor="beta-shows">Comedy shows you go to a month</label>
          <input id="beta-shows" type="number" min={0} max={100} step={1} inputMode="numeric" value={showsMonth} onChange={(e) => setShowsMonth(e.target.value)} placeholder="2" />
        </div>
      )}
      {isProducer && (
        <div className="nq-field nq-f3">
          <label htmlFor="beta-show">Your show's name or Instagram</label>
          <input id="beta-show" type="text" maxLength={200} value={producerShow} onChange={(e) => setProducerShow(e.target.value)} placeholder="@yourshow" />
        </div>
      )}
      <p className="nq-b nq-beta-note">
        We will email you a link to beta test the new Comediq app, and you will get to give feedback directly to Adam, the comic who builds it.
      </p>
      <div style={{ display: "grid", gap: 10, justifyItems: "start" }}>
        <button type="submit" className="nq-btn" disabled={status === "sending"}>
          {status === "sending" ? "Sending..." : "Get the beta"} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <p className="nq-label" role="status" aria-live="polite" style={{ color: status === "missing" || status === "error" ? "#8A1C1C" : "var(--nq-blue)" }}>
          {status === "missing"
            ? roles.length === 0
              ? "Pick comedian, comedy fan or comedy producer first."
              : isComic
                ? "Add a real email, a phone number, your years and how often you get up."
                : "Add a real email and a phone number."
            : status === "error"
              ? "That did not go through. Try again in a minute."
              : ""}
        </p>
      </div>
    </form>
  );
};

const NewBetaRolesClassic = () => (
  <NewLayout>
    <SEO title="Get the Comediq app" description="Sign up to beta test the new Comediq app, for comedians, comedy fans and show producers." noindex />
    <section className="nq-skytop" style={{ padding: "clamp(120px, 12.5vw, 160px) var(--nq-pad-x) clamp(72px, 9.4vw, 120px)" }}>
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(28px, 4vw, 44px)", maxWidth: 760 }}>
        <div style={{ display: "grid", gap: 14 }}>
          <SectionLabel>The Comediq app</SectionLabel>
          <h1 className="nq-dxl">Test the app first.</h1>
          <p className="nq-bl">The new Comediq app is almost out. Comedians, comedy fans and show producers: tell us a little about you and we will send you the beta.</p>
        </div>
        <div className="nq-order nq-on-light nq-beta-card" data-reveal="card">
          <BetaForm />
        </div>
      </div>
    </section>
  </NewLayout>
);

export default NewBetaRolesClassic;
