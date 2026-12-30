import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import { SectionLabel } from "@/components/new/MicGlyph";
import { supabase } from "@/integrations/supabase/client";
import { TICKETING, TICKETING_FEES, WHERE_SEEN, type TicketingValue } from "./betaQuestions";

/**
 * "Get the app" lands here until the app is live on the App Store.
 *
 * Dec 30, 2026 (v3): visitors tick what they are (comedian, comedy fan,
 * comedy producer; any mix) and the questions change to match.
 * - Everyone: name, email, phone.
 * - Comedians: years doing stand-up, times on stage a week, money spent or earned a week.
 * - Comedy fans: 3 favorite comedians, shows in the past year, money spent on
 *   shows in the past year, where they have seen comedy (checkboxes), and an
 *   optional favorite comedy memory.
 * - Producers: shows a year and ticketing site are required; revenue, costs,
 *   profit, fees, other tools, audience and biggest complaint are optional.
 *   Picking a known ticketing site pre-fills its fees (editable).
 * Rows go to public.app_beta_signups_v3 (insert-only for visitors, readable by
 * admins), with each role's answers in the answers column. Earlier versions of
 * this page are kept in NewBetaRolesClassic.tsx; old rows stay in v1 and v2.
 * Inverse pyramid: widest, biggest fields first, each block narrower after.
 */
type Status = "idle" | "missing" | "sending" | "done" | "error";
type Role = "comedian" | "fan" | "producer";
const ROLES: { value: Role; label: string }[] = [
  { value: "comedian", label: "Comedian" },
  { value: "fan", label: "Comedy fan" },
  { value: "producer", label: "Comedy producer" },
];

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const num = (s: string) => (s.trim() === "" ? null : Number(s));
const money = (s: string) => {
  const n = num(s);
  return n === null || !(n >= 0) ? null : Math.round(n * 100);
};
const text = (s: string, max = 1000) => (s.trim() ? s.trim().slice(0, max) : null);
const toCents = (s: string) => (s !== "" ? Number(s).toFixed(2) : s);

const Field = ({ id, label, hint, children, className = "" }: { id: string; label: string; hint?: string; children: ReactNode; className?: string }) => (
  <div className={`nq-field ${className}`}>
    <label htmlFor={id}>
      {label} {hint && <span className="nq-beta-hint">{hint}</span>}
    </label>
    {children}
  </div>
);

const Money = ({ id, value, onChange, label, hint }: { id: string; value: string; onChange: (v: string) => void; label: string; hint?: string }) => (
  <Field id={id} label={label} hint={hint}>
    <div className="nq-beta-money">
      <span className="nq-beta-dollar" aria-hidden="true">$</span>
      <input id={id} type="number" min={0} step={0.01} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} onBlur={() => onChange(toCents(value))} placeholder="0.00" />
    </div>
  </Field>
);

const Checks = ({ legend, hint, options, picked, onToggle }: { legend: string; hint?: string; options: readonly { value: string; label: string }[]; picked: string[]; onToggle: (v: string) => void }) => (
  <fieldset className="nq-beta-roles nq-beta-checks">
    <legend>{legend} {hint && <span className="nq-beta-hint">{hint}</span>}</legend>
    <div className="nq-beta-check-grid">
      {options.map((o) => (
        <label key={o.value} className="nq-beta-role" data-on={picked.includes(o.value) || undefined}>
          <input type="checkbox" checked={picked.includes(o.value)} onChange={() => onToggle(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  </fieldset>
);

const BetaForm = () => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  // Comedian
  const [years, setYears] = useState("");
  const [sets, setSets] = useState("");
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<"spent" | "earned">("spent");
  // Fan
  const [favs, setFavs] = useState(["", "", ""]);
  const [showsYear, setShowsYear] = useState("");
  const [fanSpent, setFanSpent] = useState("");
  const [where, setWhere] = useState<string[]>([]);
  const [memory, setMemory] = useState("");
  // Producer
  const [produced, setProduced] = useState("");
  const [revenue, setRevenue] = useState("");
  const [costs, setCosts] = useState("");
  const [profit, setProfit] = useState("");
  const [ticketing, setTicketing] = useState<TicketingValue[]>([]);
  const [otherSite, setOtherSite] = useState("");
  const [fees, setFees] = useState("");
  const [feesTouched, setFeesTouched] = useState(false);
  const [tools, setTools] = useState("");
  const [audience, setAudience] = useState("");
  const [complaint, setComplaint] = useState("");
  const [status, setStatus] = useState<Status>("idle");

  const isComic = roles.includes("comedian");
  const isFan = roles.includes("fan");
  const isProducer = roles.includes("producer");

  // Picking a known site pre-fills its fees, until the producer edits the box.
  const pickTicketing = (v: string) => {
    const next = toggle(ticketing, v as TicketingValue);
    setTicketing(next);
    if (!feesTouched) setFees(next.map((t) => TICKETING_FEES[t]).filter(Boolean).join("\n"));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
    const phoneOk = phone.replace(/\D/g, "").length >= 7;
    const yearsN = Number(years), setsN = Number(sets), producedN = Number(produced), showsN = Number(showsYear);
    const comicOk = !isComic || (years !== "" && sets !== "" && yearsN >= 0 && setsN >= 0);
    const fanOk = !isFan || (favs.some((f) => f.trim()) && showsYear !== "" && showsN >= 0 && fanSpent !== "" && where.length > 0);
    const producerOk = !isProducer || (produced !== "" && producedN >= 0 && ticketing.length > 0 && (!ticketing.includes("other") || otherSite.trim() !== ""));
    if (roles.length === 0 || !name.trim() || !emailOk || !phoneOk || !comicOk || !fanOk || !producerOk) {
      setStatus("missing");
      return;
    }
    const answers: Record<string, unknown> = {};
    if (isComic) {
      answers.comedian = {
        years_standup: Math.min(80, Math.round(yearsN * 10) / 10),
        sets_per_week: Math.min(50, Math.round(setsN)),
        weekly_amount_cents: money(amount) ?? 0,
        amount_direction: direction,
      };
    }
    if (isFan) {
      answers.fan = {
        favorite_comedians: favs.map((f) => f.trim().slice(0, 80)).filter(Boolean),
        shows_past_year: Math.min(1000, Math.round(showsN)),
        spent_past_year_cents: money(fanSpent) ?? 0,
        where_seen: where,
        favorite_memory: text(memory, 2000),
      };
    }
    if (isProducer) {
      answers.producer = {
        shows_per_year: Math.min(10000, Math.round(producedN)),
        revenue_per_year_cents: money(revenue),
        costs_per_year_cents: money(costs),
        profit_per_year_cents: money(profit),
        ticketing,
        other_ticketing_site: ticketing.includes("other") ? text(otherSite, 120) : null,
        ticket_fees: text(fees, 1000),
        other_tools: text(tools, 1000),
        audience: text(audience, 1000),
        biggest_complaint: text(complaint, 2000),
      };
    }
    setStatus("sending");
    const { error } = await supabase.from("app_beta_signups_v3" as never).insert({
      roles,
      name: name.trim().slice(0, 120),
      email: cleanEmail,
      phone: phone.trim(),
      answers,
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

  const missingText =
    roles.length === 0
      ? "Pick comedian, comedy fan or comedy producer first."
      : !name.trim() || !email.trim() || phone.replace(/\D/g, "").length < 7
        ? "Add your name, a real email and a phone number."
        : isProducer && (produced === "" || ticketing.length === 0)
          ? "Producers: add shows a year and your ticketing site."
          : isFan
            ? "Fans: add a favorite comedian, your shows and spending last year, and where you have seen comedy."
            : "Fill in the questions above.";

  return (
    <form className="nq-form nq-beta-form" onSubmit={onSubmit} noValidate>
      <fieldset className="nq-beta-roles">
        <legend>I am a... <span className="nq-beta-hint">(pick all that fit)</span></legend>
        <div className="nq-beta-role-row">
          {ROLES.map((r) => (
            <label key={r.value} className="nq-beta-role" data-on={roles.includes(r.value) || undefined}>
              <input type="checkbox" checked={roles.includes(r.value)} onChange={() => setRoles(toggle(roles, r.value))} />
              <span>{r.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Field id="beta-name" label="Name" className="nq-f1">
        <input id="beta-name" type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" required aria-required="true" />
      </Field>
      <Field id="beta-email" label="Email" className="nq-f1">
        <input id="beta-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="you@email.com" required aria-required="true" />
      </Field>
      <Field id="beta-phone" label="Phone number" className="nq-f2">
        <input id="beta-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="(555) 123-4567" required aria-required="true" />
      </Field>

      {isComic && (
        <section className="nq-beta-block" aria-label="For comedians">
          <h3 className="nq-beta-block-title">For comedians</h3>
          <div className="nq-beta-pair">
            <Field id="beta-years" label="Years doing stand-up">
              <input id="beta-years" type="number" min={0} max={80} step={0.5} inputMode="decimal" value={years} onChange={(e) => setYears(e.target.value)} placeholder="2" />
            </Field>
            <Field id="beta-sets" label="Times on stage a week">
              <input id="beta-sets" type="number" min={0} max={50} step={1} inputMode="numeric" value={sets} onChange={(e) => setSets(e.target.value)} placeholder="4" />
            </Field>
          </div>
          <div className="nq-field">
            <label htmlFor="beta-amount">Money you {direction === "spent" ? "spend" : "earn"} on open mics a week</label>
            <div className="nq-beta-money">
              <span className="nq-beta-dollar" aria-hidden="true">$</span>
              <input id="beta-amount" type="number" min={0} step={0.01} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} onBlur={() => setAmount(toCents(amount))} placeholder="0.00" />
              <select aria-label="Spent or earned" value={direction} onChange={(e) => setDirection(e.target.value as "spent" | "earned")}>
                <option value="spent">Spent</option>
                <option value="earned">Earned</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {isFan && (
        <section className="nq-beta-block" aria-label="For comedy fans">
          <h3 className="nq-beta-block-title">For comedy fans</h3>
          <fieldset className="nq-beta-roles">
            <legend>Your 3 favorite comedians</legend>
            <div className="nq-field nq-beta-favs">
              {favs.map((f, i) => (
                <input key={i} type="text" aria-label={`Favorite comedian ${i + 1}`} value={f} maxLength={80} onChange={(e) => setFavs(favs.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`${i + 1}.`} />
              ))}
            </div>
          </fieldset>
          <div className="nq-beta-pair">
            <Field id="beta-shows-year" label="Shows you went to in the past year">
              <input id="beta-shows-year" type="number" min={0} max={1000} step={1} inputMode="numeric" value={showsYear} onChange={(e) => setShowsYear(e.target.value)} placeholder="6" />
            </Field>
            <Money id="beta-fan-spent" label="Spent on comedy shows in the past year" value={fanSpent} onChange={setFanSpent} />
          </div>
          <Checks legend="Where have you seen comedy?" hint="(pick all that fit)" options={WHERE_SEEN} picked={where} onToggle={(v) => setWhere(toggle(where, v))} />
          <Field id="beta-memory" label="Your favorite comedy show memory" hint="(optional)">
            <textarea id="beta-memory" rows={3} maxLength={2000} value={memory} onChange={(e) => setMemory(e.target.value)} placeholder="The night when..." />
          </Field>
        </section>
      )}

      {isProducer && (
        <section className="nq-beta-block" aria-label="For show producers">
          <h3 className="nq-beta-block-title">For show producers</h3>
          <Field id="beta-produced" label="How many shows do you produce in a year?">
            <input id="beta-produced" type="number" min={0} max={10000} step={1} inputMode="numeric" value={produced} onChange={(e) => setProduced(e.target.value)} placeholder="24" />
          </Field>
          <Checks legend="What ticketing site do you use?" hint="(pick all that fit)" options={TICKETING} picked={ticketing} onToggle={pickTicketing} />
          {ticketing.includes("other") && (
            <Field id="beta-other-site" label="Which ticketing site?">
              <input id="beta-other-site" type="text" maxLength={120} value={otherSite} onChange={(e) => setOtherSite(e.target.value)} placeholder="Site name" />
            </Field>
          )}
          <Field id="beta-fees" label="Do you know what fees are charged on your tickets there?" hint="(optional, filled in for the sites above; add your own details)">
            <textarea id="beta-fees" rows={3} maxLength={1000} value={fees} onChange={(e) => { setFees(e.target.value); setFeesTouched(true); }} placeholder="Fees per ticket, who pays them, anything else" />
          </Field>
          <div className="nq-beta-pair">
            <Money id="beta-revenue" label="Yearly revenue from your shows" hint="(optional)" value={revenue} onChange={setRevenue} />
            <Money id="beta-costs" label="Yearly costs" hint="(optional: ads, venue, gear, photo, video, paying talent)" value={costs} onChange={setCosts} />
          </div>
          <Money id="beta-profit" label="Your yearly profit as the producer" hint="(optional)" value={profit} onChange={setProfit} />
          <Field id="beta-tools" label="What other digital tools do you use?" hint="(optional)">
            <input id="beta-tools" type="text" maxLength={1000} value={tools} onChange={(e) => setTools(e.target.value)} placeholder="Instagram, Canva, Google Sheets..." />
          </Field>
          <Field id="beta-audience" label="Does your audience have a specific demographic?" hint="(optional)">
            <input id="beta-audience" type="text" maxLength={1000} value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="All from the Kansas City area, all Dominican Gen Z and millennial, etc." />
          </Field>
          <Field id="beta-complaint" label="What is your biggest complaint as a producer?" hint="(optional)">
            <textarea id="beta-complaint" rows={3} maxLength={2000} value={complaint} onChange={(e) => setComplaint(e.target.value)} />
          </Field>
        </section>
      )}

      <p className="nq-b nq-beta-note">
        We will email you a link to beta test the new Comediq app, and you will get to give feedback directly to Adam, the comic who builds it.
      </p>
      <div style={{ display: "grid", gap: 10, justifyItems: "start" }}>
        <button type="submit" className="nq-btn" disabled={status === "sending"}>
          {status === "sending" ? "Sending..." : "Get the beta"} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <p className="nq-label" role="status" aria-live="polite" style={{ color: status === "missing" || status === "error" ? "#8A1C1C" : "var(--nq-blue)" }}>
          {status === "missing" ? missingText : status === "error" ? "That did not go through. Try again in a minute." : ""}
        </p>
      </div>
    </form>
  );
};

const NewBeta = () => (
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

export default NewBeta;
