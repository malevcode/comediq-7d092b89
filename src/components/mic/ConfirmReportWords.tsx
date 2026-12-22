import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useMicConfirmReport } from "@/hooks/useMicConfirmReport";
import { useMicSkipNight } from "@/hooks/useMicSkipNight";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/**
 * "Report" for a card's top left corner and "Confirm" for its top right.
 *
 * These were a small flag and a small check in the icon row, and nobody knew
 * they were there. Words now: Confirm is white with a black outline, Report is
 * black with a white one, so they read on a light card and a dark one.
 */

interface Props {
  micUniqueIdentifier: string;
  micName: string;
  lastConfirmedAt?: string | null;
}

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

export function ConfirmWord({ micUniqueIdentifier, micName, lastConfirmedAt }: Props) {
  const signedIn = useSignInFirst();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const { confirmedThisMonth, confirmMic, isConfirming } = useMicConfirmReport(micUniqueIdentifier, lastConfirmedAt);
  const { userSkippedThisWeek, reconfirmNight, isReconfirming } = useMicSkipNight(micUniqueIdentifier);
  // Confirm is also how a comic says a skipped mic is back on, so it stays live then.
  const done = confirmedThisMonth && !userSkippedThisWeek;

  const save = async () => {
    try {
      if (userSkippedThisWeek) {
        await reconfirmNight();
        if (!confirmedThisMonth) await confirmMic();
        toast({ title: "Back on", description: `${micName} is no longer marked as skipping.` });
      } else {
        const result = await confirmMic();
        toast(result.status === "already_confirmed"
          ? { title: "Already confirmed", description: "Already confirmed by someone else this month, thanks anyway!" }
          : { title: "Confirmed", description: `Thanks for keeping ${micName} current. You earned 1 point.` });
      }
      setOpen(false);
    } catch (error) {
      toast({ title: "Error", description: errorText(error, "Could not confirm this mic."), variant: "destructive" });
    }
  };

  return (
    <>
      <button type="button" className={cn(base, white)} disabled={done || isConfirming || isReconfirming}
        aria-label={done ? "Confirmed this month" : `Confirm ${micName} is running`}
        onClick={(event) => { event.stopPropagation(); if (signedIn("confirm mics")) setOpen(true); }}>
        {done ? "Confirmed" : "Confirm"}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onClick={(event) => event.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Confirm this mic?</DialogTitle>
            <DialogDescription>Is {micName} still running?</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={isConfirming || isReconfirming}>Yes, it's on</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ReportWord({ micUniqueIdentifier, micName, lastConfirmedAt }: Props) {
  const signedIn = useSignInFirst();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const { alreadyReportedThisMonth, reportMic, isReporting } = useMicConfirmReport(micUniqueIdentifier, lastConfirmedAt);

  const save = async () => {
    try {
      const result = await reportMic();
      toast(result.status === "already_reported"
        ? { title: "Already reported", description: "You already reported this mic this month." }
        : result.status === "deactivated"
          ? { title: "Mic deactivated", description: `${micName} received ${result.flag_count} reports this month and was removed from active listings.` }
          : { title: "Report received", description: `Thanks. ${result.flag_count} of ${result.threshold} reports logged this month. Points are awarded when the mic is deactivated.` });
      setOpen(false);
    } catch (error) {
      toast({ title: "Error", description: errorText(error, "Could not report this mic."), variant: "destructive" });
    }
  };

  return (
    <>
      <button type="button" className={cn(base, black)} disabled={alreadyReportedThisMonth || isReporting}
        aria-label={alreadyReportedThisMonth ? "Reported this month" : `Report ${micName} as not running`}
        onClick={(event) => { event.stopPropagation(); if (signedIn("report mics")) setOpen(true); }}>
        {alreadyReportedThisMonth ? "Reported" : "Report"}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onClick={(event) => event.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Report this mic?</DialogTitle>
            <DialogDescription>Is {micName} not running any more? Two reports in a month take it off the active list.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={save} disabled={isReporting}>Yes, it's not running</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
