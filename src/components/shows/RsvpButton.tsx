import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Check, Loader2 } from 'lucide-react';
import { useRsvpMutationV2, useUserRsvpForShow } from '@/hooks/useShowRsvp';
import { rsvpErrorReason } from '@/api/audienceShows';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * RSVP to a free show, from a show card or the show modal on /laugh.
 *
 * Rebuilt 2026-12-18 to match /storytime:
 *  - the save shows its own result inside the dialog: a "That did not save."
 *    box with the reason, or a clear confirmation. No toasts that vanish.
 *  - inverse pyramid: the show and the party size are full width and biggest,
 *    each row after is narrower and smaller, ending on the button.
 *  - blue and white only.
 *  - tapping "RSVP'd" opens the dialog to manage the spot instead of
 *    cancelling on a single tap, and cancelling keeps the row (status only).
 *
 * The RSVP stores the signed-in account and a party size; there is nothing
 * else to type, so the pyramid is the show, then party size, then who.
 */

interface RsvpButtonProps {
  showId: string;
  showTitle: string;
  capacity?: number | null;
  rsvpCount?: number;
  variant?: 'default' | 'outline' | 'secondary';
  size?: 'default' | 'sm' | 'lg';
  className?: string;
}

const PARTY_SIZES = [1, 2, 3, 4];

type Phase = 'form' | 'saved' | 'manage' | 'cancelled';

export function RsvpButton({
  showId,
  showTitle,
  capacity,
  rsvpCount = 0,
  variant = 'default',
  size = 'default',
  className = '',
}: RsvpButtonProps) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('form');
  const [partySize, setPartySize] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: existingRsvp, isLoading: isCheckingRsvp } = useUserRsvpForShow(showId);
  const { rsvpMutation, cancelMutation, refresh } = useRsvpMutationV2();

  const isAtCapacity = Boolean(capacity && rsvpCount >= capacity);
  const hasRsvp = Boolean(existingRsvp);
  const who =
    (typeof user?.user_metadata?.username === 'string' && user.user_metadata.username) || user?.email || '';

  const openDialog = () => {
    if (!user) {
      navigate(`/auth?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    setError(null);
    setPhase(hasRsvp ? 'manage' : 'form');
    setOpen(true);
  };

  // The button underneath only flips to "RSVP'd" once the dialog closes, so
  // the confirmation stays on screen until the person is done reading it.
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next && (phase === 'saved' || phase === 'cancelled')) refresh(showId);
  };

  const confirm = () => {
    setError(null);
    rsvpMutation.mutate(
      { showId, partySize },
      {
        onSuccess: (row) => {
          if (!row?.id) {
            setError('We could not confirm your RSVP was saved. Please try again.');
            return;
          }
          setPhase('saved');
        },
        onError: (err) => setError(rsvpErrorReason(err)),
      },
    );
  };

  const cancel = () => {
    if (!existingRsvp) return;
    setError(null);
    cancelMutation.mutate(
      { rsvpId: existingRsvp.id, showId },
      {
        onSuccess: () => setPhase('cancelled'),
        onError: (err) => setError(rsvpErrorReason(err)),
      },
    );
  };

  /* ---------------------------- trigger ---------------------------- */

  let trigger: JSX.Element;
  if (isCheckingRsvp) {
    trigger = (
      <Button variant={variant} size={size} disabled className={className}>
        <Loader2 className="mr-1 h-3 w-3 animate-spin" />
        Loading...
      </Button>
    );
  } else if (hasRsvp) {
    trigger = (
      <Button
        variant="outline"
        size={size}
        onClick={openDialog}
        className={className}
        style={{ borderColor: v3colors.royal, color: v3colors.royal, background: v3colors.white }}
        data-testid="rsvp-done"
      >
        <Check className="mr-1 h-3 w-3" />
        RSVP'd ({existingRsvp!.party_size})
      </Button>
    );
  } else {
    trigger = (
      <Button
        variant={variant}
        size={size}
        onClick={openDialog}
        disabled={isAtCapacity}
        className={className}
        data-testid="rsvp-open"
      >
        {isAtCapacity ? 'Full' : 'RSVP (Free)'}
      </Button>
    );
  }

  return (
    <>
      {trigger}
      <Dialog open={open} onOpenChange={onOpenChange}>
        {/* z-[60] keeps the dialog above the floating bottom nav (z-50). */}
        <DialogContent
          className="z-[60] max-h-[calc(100dvh-2rem)] overflow-y-auto border-0 p-0 sm:max-w-md [&>button.absolute]:!bg-transparent [&>button.absolute]:!text-white [&>button.absolute]:!opacity-90"
          style={{ background: v3colors.white, color: v3colors.deep }}
        >
          <RsvpDialogBody
            phase={phase}
            showTitle={showTitle}
            partySize={partySize}
            onPartySize={setPartySize}
            savedPartySize={existingRsvp?.party_size ?? partySize}
            who={who}
            error={error}
            saving={rsvpMutation.isPending}
            cancelling={cancelMutation.isPending}
            onConfirm={confirm}
            onCancelRsvp={cancel}
            onClose={() => onOpenChange(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** The dialog's insides, apart from data, so it can be looked at on its own. */
export function RsvpDialogBody({
  phase,
  showTitle,
  partySize,
  onPartySize,
  savedPartySize,
  who,
  error,
  saving,
  cancelling,
  onConfirm,
  onCancelRsvp,
  onClose,
}: {
  phase: Phase;
  showTitle: string;
  partySize: number;
  onPartySize: (size: number) => void;
  savedPartySize: number;
  who: string;
  error: string | null;
  saving: boolean;
  cancelling: boolean;
  onConfirm: () => void;
  onCancelRsvp: () => void;
  onClose: () => void;
}) {
  const people = (n: number) => (n === 1 ? 'just you' : `${n} people`);

  /* Row 1, widest and biggest: the show. Same band on every phase. */
  const header = (eyebrow: string) => (
    <div className="px-6 pb-5 pt-7" style={{ background: v3colors.deep }}>
      <p className="m-0 text-xs font-bold uppercase tracking-widest" style={{ color: v3colors.sky }}>
        {eyebrow}
      </p>
      <DialogTitle asChild>
        <h2 className="m-0 mt-1 pr-6" style={{ ...V3_DISPLAY_STYLE, fontSize: 28, lineHeight: 1.1, color: v3colors.white }}>
          {showTitle}
        </h2>
      </DialogTitle>
    </div>
  );

  if (phase === 'saved' || phase === 'cancelled') {
    const saved = phase === 'saved';
    return (
      <div role="status" data-testid={saved ? 'rsvp-success' : 'rsvp-cancelled'}>
        {header(saved ? 'RSVP saved' : 'RSVP cancelled')}
        <div className="flex flex-col items-center gap-4 px-6 pb-7 pt-6 text-center">
          <span
            aria-hidden
            className="flex h-14 w-14 items-center justify-center rounded-full text-3xl font-bold"
            style={{ background: v3colors.royal, color: v3colors.white }}
          >
            ✓
          </span>
          <p className="m-0 text-2xl font-extrabold" style={{ color: v3colors.deep }}>
            {saved ? "You're on the list." : 'Your RSVP is cancelled.'}
          </p>
          <DialogDescription className="m-0 text-base" style={{ color: v3colors.royal }}>
            {saved
              ? `Saved for ${people(savedPartySize)}. Entry is free, just give your name at the door.`
              : 'Your spot is free for somebody else. You can RSVP again any time.'}
          </DialogDescription>
          <button
            type="button"
            onClick={onClose}
            className="mt-2 h-12 w-[60%] rounded-full text-base font-bold"
            style={{ background: v3colors.royal, color: v3colors.white }}
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'manage') {
    return (
      <div>
        {header("You're on the list")}
        <div className="flex flex-col items-center gap-4 px-6 pb-7 pt-6">
          <DialogDescription className="m-0 w-full text-center text-lg" style={{ color: v3colors.deep }}>
            Saved for <strong>{people(savedPartySize)}</strong>.
          </DialogDescription>
          {error ? <RsvpErrorBox message={error} /> : null}
          <button
            type="button"
            onClick={onClose}
            className="h-12 w-[70%] rounded-full text-base font-bold"
            style={{ background: v3colors.royal, color: v3colors.white }}
          >
            Keep my spot
          </button>
          <button
            type="button"
            onClick={onCancelRsvp}
            disabled={cancelling}
            className="text-sm font-semibold underline underline-offset-2"
            style={{ color: v3colors.royal }}
            data-testid="rsvp-cancel"
          >
            {cancelling ? 'Cancelling…' : 'Cancel my RSVP'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onConfirm();
      }}
    >
      {header('RSVP, free')}

      <div className="flex flex-col items-center gap-5 px-6 pb-7 pt-6">
        {/* Row 2, full width: how many. */}
        <fieldset className="m-0 w-full border-0 p-0">
          <legend className="mb-2 text-lg font-bold" style={{ color: v3colors.deep }}>
            How many are coming?
          </legend>
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Party size">
            {PARTY_SIZES.map((size) => {
              const selected = size === partySize;
              return (
                <button
                  key={size}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onPartySize(size)}
                  className="flex h-16 flex-col items-center justify-center rounded-2xl transition-colors"
                  style={{
                    background: selected ? v3colors.royal : v3colors.white,
                    color: selected ? v3colors.white : v3colors.deep,
                    border: `2px solid ${selected ? v3colors.royal : v3colors.borderDashed}`,
                  }}
                >
                  <span className="text-2xl font-extrabold leading-none">{size}</span>
                  <span className="mt-1 text-[11px] font-semibold">{size === 1 ? 'just me' : 'people'}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Row 3, narrower: who it is saved under. */}
        <DialogDescription
          className="m-0 w-[86%] rounded-xl px-4 py-3 text-center text-sm"
          style={{ background: v3colors.surfaceBlue, color: v3colors.royal }}
        >
          Saving it under <strong style={{ color: v3colors.deep }}>{who || 'your account'}</strong>
        </DialogDescription>

        {/* The error sits right above the button, where the eye already is. */}
        {error ? <RsvpErrorBox message={error} /> : null}

        {/* Row 4, narrower still: the button. */}
        <button
          type="submit"
          disabled={saving}
          className="flex h-12 w-[64%] items-center justify-center rounded-full text-base font-bold"
          style={{ background: saving ? v3colors.busy : v3colors.royal, color: v3colors.white }}
          data-testid="rsvp-confirm"
        >
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : (
            'Confirm RSVP'
          )}
        </button>

        {/* Row 5, smallest. */}
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold underline underline-offset-2"
          style={{ color: v3colors.busy }}
        >
          Not now
        </button>
      </div>
    </form>
  );
}

/** A failed save, in blue and white: a white box with a heavy blue edge. */
function RsvpErrorBox({ message }: { message: string }) {
  return (
    <div
      className="flex w-full items-start gap-3 rounded-2xl p-4"
      style={{ background: v3colors.white, border: `3px solid ${v3colors.royal}` }}
      role="alert"
      data-testid="rsvp-error"
    >
      <span
        aria-hidden
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-base font-extrabold"
        style={{ background: v3colors.royal, color: v3colors.white }}
      >
        !
      </span>
      <div className="min-w-0">
        <p className="m-0 text-base font-bold" style={{ color: v3colors.deep }}>
          That did not save.
        </p>
        <p className="m-0 mt-0.5 break-words text-sm" style={{ color: v3colors.royal }}>
          {message}
        </p>
      </div>
    </div>
  );
}
