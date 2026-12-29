import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useMicConfirmReport, type ReportKind } from "@/hooks/useMicConfirmReport";
import { useMicSkipNight } from "@/hooks/useMicSkipNight";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/**
 * "Report" for a card's top left corner and "Confirm" for its top right.
 *
 * These were a small flag and a small check in the icon row, and nobody knew
 * they were there. Words now: Confirm is white with a black outline, Report is
 * black with a white one, so they read on a light card and a dark one.
 *
 * Anybody can confirm. Reporting needs an account. Signed in, each earns 1 point.
 */

interface Props {
  micUniqueIdentifier: string;
  micName: string;
  /** "glass": the mic list's small secondary glass button (top line of MicRowTight). */
  variant?: "classic" | "glass" | "tiny";
  /** Bump this number to open the dialog from outside (the card's swipe). 0 or unset does nothing. */
  openRequest?: number;
}

// Small glass secondary button for the mic list card's top line (2026-12-29).
const glass = "mq-btn mq-btn-sm";
// Tiny corner words on the mic list card (2026-12-29): 11-12px text, no box, 24px tap area.
const tiny = "mq-tiny";

// The ::before makes the tap area 44px tall without making the button that tall.
const base =
  "relative inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg border-2 px-2.5 text-[13px] font-bold leading-none before:absolute before:-inset-y-1.5 before:-inset-x-1 before:content-[''] disabled:cursor-default disabled:opacity-60";
const white = "border-black bg-white text-black";
const black = "border-white bg-black text-white";

const errorText = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/** Signing in brings them back to the page they were on. */
function useSignInFirst() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  return (action: string) => {
    if (user) return true;
    toast({ title: "Sign in required", description: `Please sign in to ${action}` });
    navigate(`/auth?next=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
    return false;
  };
}

export function ConfirmWord({ micUniqueIdentifier, micName, variant = "classic", openRequest = 0 }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const { confirmedByMe, confirmMic, isConfirming } = useMicConfirmReport(micUniqueIdentifier);
  const { userSkippedThisWeek, reconfirmNight, isReconfirming } = useMicSkipNight(micUniqueIdentifier);
  // Confirm is also how a comic says a skipped mic is back on, so it stays live then.
  const done = confirmedByMe && !userSkippedThisWeek;
  useEffect(() => {
    if (openRequest > 0 && !done) setOpen(true);
    // Only a new request opens it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest]);

  const save = async () => {
    try {
      if (userSkippedThisWeek) await reconfirmNight();
      const result = await confirmMic();
      const earned = result.points > 0 ? " You earned 1 Comediq point." : user ? "" : " Sign in next time to earn a point.";
      toast(userSkippedThisWeek ? { title: "Back on", description: `${micName} is no longer marked as skipping.${earned}` }
        : result.status === "already_confirmed" ? { title: "Already confirmed", description: "You already confirmed this one this month, thanks!" }
        : result.status === "host_said_over" ? { title: "Thanks, we'll double check", description: `The host told us this mic ended, so we're checking.${earned}` }
        : { title: "Confirmed", description: `Thanks for keeping ${micName} current.${earned}` });
      setOpen(false);
    } catch (error) {
      toast({ title: "Error", description: errorText(error, "Could not confirm this mic."), variant: "destructive" });
    }
  };

  return (
    <>
      <button type="button" className={variant === "tiny" ? cn(tiny, "mq-tiny-confirm") : variant === "glass" ? cn(glass, "mq-confirm") : cn(base, white)} data-on={variant !== "classic" && done ? "true" : undefined} disabled={done || isConfirming || isReconfirming}
        aria-label={done ? "You confirmed this mic this month" : `Confirm ${micName} is running`}
        onClick={(event) => { event.stopPropagation(); setOpen(true); }}>
        {done ? "Confirmed" : "Confirm"}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onClick={(event) => event.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Confirm this mic?</DialogTitle>
            <DialogDescription>Is {micName} still running?</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="font-bold !text-[#0A1128]" onClick={save} disabled={isConfirming || isReconfirming}>Yes, it's on</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

const KINDS: Array<{ value: ReportKind; label: string; ask: string }> = [
  { value: "not_running", label: "It's not running", ask: "How do you know? (optional)" },
  { value: "wrong_info", label: "Wrong info", ask: "What's wrong, and what should it say?" },
  { value: "other", label: "Something else", ask: "What's going on?" },
];

export function ReportWord({ micUniqueIdentifier, micName, variant = "classic", openRequest = 0 }: Props) {
  const signedIn = useSignInFirst();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [message, setMessage] = useState("");
  const { reportMic, isReporting } = useMicConfirmReport(micUniqueIdentifier);
  const picked = KINDS.find((row) => row.value === kind);
  const ready = !!kind && (kind === "not_running" || message.trim().length > 0);
  useEffect(() => {
    if (openRequest > 0 && signedIn("report a mic")) setOpen(true);
    // Only a new request opens it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!kind || !ready) return;
    try {
      const result = await reportMic({ kind, message });
      toast({
        title: "Report sent",
        description: `${result.status === "deactivated" ? `Two people said ${micName} is not running, so it's off the list.` : "Thanks, we'll take a look."}${result.points > 0 ? " You earned 1 Comediq point." : ""}`,
      });
      setOpen(false);
      setKind(null);
      setMessage("");
    } catch (error) {
      toast({ title: "Error", description: errorText(error, "Could not send this report."), variant: "destructive" });
    }
  };

  return (
    <>
      <button type="button" className={variant === "tiny" ? cn(tiny, "mq-tiny-report") : variant === "glass" ? cn(glass, "mq-report") : cn(base, black)} disabled={isReporting} aria-label={`Report a problem with ${micName}`}
        onClick={(event) => { event.stopPropagation(); if (signedIn("report a mic")) setOpen(true); }}>
        Report
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onClick={(event) => event.stopPropagation()}>
          <form onSubmit={save} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>What's wrong?</DialogTitle>
              <DialogDescription>{micName}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              {KINDS.map(({ value, label }) => (
                <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}
                  className={cn("min-h-[46px] rounded-lg border-2 px-3.5 text-left text-[15px] font-semibold", kind === value ? "border-black bg-white text-black" : "border-current/40 bg-transparent")}>
                  {label}
                </button>
              ))}
            </div>
            {picked && (
              <label className="grid gap-1.5 text-sm font-semibold">{picked.ask}
                <textarea rows={3} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)}
                  className="w-full rounded-lg bg-white p-3 text-base font-normal text-black" />
              </label>
            )}
            {kind === "not_running" && <p className="m-0 text-sm opacity-80">When two people say this in a month, the mic comes off the list.</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" className="font-bold !text-[#0A1128]" disabled={!ready || isReporting}>{isReporting ? "Sending…" : "Send report"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
