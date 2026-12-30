import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ThumbsDown, ThumbsUp, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * "Do you like our icy redesign?" (Dec 30, 2026).
 * A small glass bar under the top nav. It sits in the page (not fixed), so it
 * scrolls away with the page and pushes the hero down only by its own height.
 * Tap a thumb and the vote is saved
 * right away (anonymous if not signed in), with details about the visit.
 * Then a text box opens in place for a note. After Submit it says thanks
 * and, for visitors who are not signed in, invites them to sign in.
 * Rows go to the site_feedback table; the note is added through the
 * add_site_feedback_text function. Once someone finishes or closes it,
 * it stays hidden on that browser.
 */
const DONE_KEY = "comediq-icy-feedback";
type Step = "ask" | "write" | "done" | "hidden";

const readDone = () => {
  try { return window.localStorage.getItem(DONE_KEY) === "1"; } catch { return false; }
};
const markDone = () => {
  try { window.localStorage.setItem(DONE_KEY, "1"); } catch { /* storage off */ }
};
const sessionId = () => {
  try {
    let id = window.sessionStorage.getItem("comediq-session");
    if (!id) { id = crypto.randomUUID(); window.sessionStorage.setItem("comediq-session", id); }
    return id;
  } catch { return null; }
};

const visitDetails = (user: ReturnType<typeof useAuth>["user"]) => {
  const nav = navigator as Navigator & { connection?: { effectiveType?: string }; userAgentData?: { platform?: string; mobile?: boolean } };
  const params = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  params.forEach((v, k) => { if (k.startsWith("utm_")) utm[k] = v.slice(0, 200); });
  return {
    url: window.location.href.slice(0, 500),
    referrer: document.referrer.slice(0, 500) || null,
    user_agent: navigator.userAgent.slice(0, 500),
    platform: nav.userAgentData?.platform ?? navigator.platform ?? null,
    mobile: nav.userAgentData?.mobile ?? null,
    language: navigator.language,
    languages: (navigator.languages || []).slice(0, 5),
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    local_time: new Date().toString(),
    screen: { w: window.screen.width, h: window.screen.height, dpr: window.devicePixelRatio },
    viewport: { w: window.innerWidth, h: window.innerHeight },
    prefers_dark: window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? null,
    connection: nav.connection?.effectiveType ?? null,
    seconds_on_page: Math.round(performance.now() / 1000),
    utm,
    signed_in: Boolean(user),
    ...(user
      ? { user: { id: user.id, email: user.email, phone: user.phone, name: (user.user_metadata?.full_name ?? user.user_metadata?.name ?? null) as string | null } }
      : {}),
  };
};

const FeedbackBar = () => {
  const { user } = useAuth();
  const [step, setStep] = useState<Step>("hidden");
  const [rowId, setRowId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { setStep(readDone() ? "hidden" : "ask"); }, []);

  // The page leaves room for the bar while it shows.
  useEffect(() => {
    document.documentElement.classList.toggle("cq-has-fb", step !== "hidden");
    return () => document.documentElement.classList.remove("cq-has-fb");
  }, [step]);

  if (step === "hidden") return null;

  const close = () => { markDone(); setStep("hidden"); };

  const vote = async (v: "up" | "down") => {
    const id = crypto.randomUUID();
    setRowId(id);
    setStep("write");
    markDone();
    const row = {
      id,
      vote: v,
      path: window.location.pathname.slice(0, 300),
      session_id: sessionId(),
      user_id: user?.id ?? null,
      user_email: user?.email ?? null,
      meta: visitDetails(user),
    };
    await (supabase as unknown as { from: (t: string) => { insert: (r: unknown) => Promise<unknown> } })
      .from("site_feedback").insert(row);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (rowId && note.trim()) {
      await (supabase as unknown as { rpc: (f: string, a: unknown) => Promise<unknown> })
        .rpc("add_site_feedback_text", { p_id: rowId, p_text: note });
    }
    setBusy(false);
    setStep("done");
  };

  return (
    <div className="nq-fb-wrap"><div className="nq-fb" role="region" aria-label="Feedback">
      {step === "ask" && (
        <div className="nq-fb-row">
          <span className="nq-fb-q">Do you like our icy redesign?</span>
          <span className="nq-fb-btns">
            <button type="button" className="nq-fb-thumb" aria-label="Yes, I like it" onClick={() => vote("up")}><ThumbsUp size={18} aria-hidden="true" /></button>
            <button type="button" className="nq-fb-thumb" aria-label="No, I don't" onClick={() => vote("down")}><ThumbsDown size={18} aria-hidden="true" /></button>
            <button type="button" className="nq-fb-x" aria-label="Close" onClick={close}><X size={16} aria-hidden="true" /></button>
          </span>
        </div>
      )}
      {step === "write" && (
        <form className="nq-fb-form" onSubmit={submit}>
          <label htmlFor="nq-fb-note" className="nq-fb-q">Thanks for voting. Anything you'd change?</label>
          <textarea id="nq-fb-note" rows={3} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Type your feedback here" autoFocus />
          <button type="submit" className="nq-fb-submit" disabled={busy}>{busy ? "Sending..." : "Submit"}</button>
        </form>
      )}
      {step === "done" && (
        <div className="nq-fb-done">
          <span className="nq-fb-q">Your feedback has been submitted. Thank you!</span>
          {!user && (
            <span className="nq-fb-sub">
              Sign in to keep track of the mics and shows you like.{" "}
              <Link to="/auth" className="nq-fb-signin" onClick={close}>Sign in</Link>
            </span>
          )}
          <button type="button" className="nq-fb-x nq-fb-x-corner" aria-label="Close" onClick={close}><X size={16} aria-hidden="true" /></button>
        </div>
      )}
    </div></div>
  );
};

export default FeedbackBar;
