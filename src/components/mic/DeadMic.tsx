import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/contexts/AuthContext";
import { addMemory, cancelMic, flagMemory, type DeadMicRow, type MemoryKind } from "@/api/micStatus";
import { INACTIVE_REASON_WORDS } from "@/utils/venueHistory";

/**
 * One mic that is off: where and when it ran, when and why it ended, and what
 * comics remember. Used on /cancelled and on a venue's card in /historical-mics.
 *
 * Text takes its colour from the parent, because one page is dark and the other
 * is a white card.
 */

const MEMORY_LABEL: Record<MemoryKind, string> = { good: "What was good", bad: "What was bad", why: "Why it ended" };
const KINDS: MemoryKind[] = ["good", "bad", "why"];
const BLUE = { background: "#1a5fb4", color: "#fff" };
const fieldClass = "w-full rounded-lg border border-[#1a5fb4]/40 bg-white p-3 text-base text-[#08142B]";
const textButton = "min-h-[44px] text-sm font-semibold underline underline-offset-2";

const fullDate = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }).format(new Date(iso));
const errorText = (error: unknown) => (error instanceof Error ? error.message : "That did not save. Try again.");

export const placeLine = (mic: { day?: string | null; time?: string | null; venue?: string | null; neighborhood?: string | null; city?: string | null }) =>
  [[mic.day, mic.time].filter(Boolean).join(" "), mic.venue, mic.neighborhood, mic.city === "New York" ? null : mic.city]
    .filter(Boolean)
    .join(" · ");

/** Admin only: cancel a running mic, or fix the reason on one already off. */
export function CancelForm({ mic, submitLabel, onDone }: { mic: { id: string; reason?: string; note?: string | null }; submitLabel: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState(mic.reason && mic.reason in INACTIVE_REASON_WORDS ? mic.reason : "");
  const [note, setNote] = useState(mic.note ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="mt-2 grid gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
          await cancelMic(mic.id, reason, note);
          await queryClient.invalidateQueries({ queryKey: ["micStatus"] });
          onDone();
        } catch (error) {
          setProblem(errorText(error));
          setBusy(false);
        }
      }}
    >
      <textarea aria-label="Public note" rows={2} maxLength={400} value={note} placeholder="Public note: what happened?" onChange={(event) => setNote(event.target.value)} className={fieldClass} />
      <div className="flex flex-wrap gap-2">
        <select aria-label="Reason" value={reason} required onChange={(event) => setReason(event.target.value)} className={`${fieldClass} !w-auto`}>
          <option value="">Pick a reason</option>
          {Object.entries(INACTIVE_REASON_WORDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="submit" disabled={busy || !reason} className="min-h-[44px] rounded-lg px-4 font-bold disabled:opacity-50" style={BLUE}>{submitLabel}</button>
      </div>
      {problem && <p role="alert" className="text-sm">{problem}</p>}
    </form>
  );
}

function MemoryForm({ micId, onDone }: { micId: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<MemoryKind>("good");
  const [body, setBody] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="mt-2 grid gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
          await addMemory(micId, kind, body);
          await queryClient.invalidateQueries({ queryKey: ["micStatus"] });
          onDone();
        } catch (error) {
          setProblem(errorText(error));
          setBusy(false);
        }
      }}
    >
      <textarea aria-label="What you remember" rows={3} maxLength={400} value={body} onChange={(event) => setBody(event.target.value)}
        placeholder="The room, the crowd, the setup. Talk about the mic, not a person." className={fieldClass} />
      <div className="flex flex-wrap gap-2">
        {KINDS.map((value) => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}
            className="min-h-[44px] rounded-lg border border-[#1a5fb4] px-3 text-sm font-semibold" style={kind === value ? BLUE : undefined}>
            {MEMORY_LABEL[value]}
          </button>
        ))}
      </div>
      <button type="submit" disabled={busy || body.trim().length < 3} className="min-h-[44px] justify-self-start rounded-lg px-5 font-bold disabled:opacity-50" style={BLUE}>Post</button>
      {problem && <p role="alert" className="text-sm">{problem}</p>}
    </form>
  );
}

export function DeadMic({ mic }: { mic: DeadMicRow }) {
  const { user, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<"memory" | "reason" | null>(null);
  const [flagged, setFlagged] = useState<string[]>([]);
  const memories = mic.memories ?? [];
  const reason = mic.reason ? INACTIVE_REASON_WORDS[mic.reason] ?? mic.reason : null;
  const votes = [mic.likes ? `${mic.likes} liked it` : null, mic.dislikes ? `${mic.dislikes} did not` : null].filter(Boolean).join(", ");

  const flag = async (id: string) => {
    try {
      if ((await flagMemory(id)) === "hidden") await queryClient.invalidateQueries({ queryKey: ["micStatus"] });
      else setFlagged((ids) => [...ids, id]);
    } catch {
      // Leave the button as it was, so they can try again.
    }
  };

  return (
    <li className="list-none py-4">
      <p className="text-lg font-bold leading-snug">{mic.name}</p>
      <p className="text-sm opacity-75">{[placeLine(mic), mic.cost].filter(Boolean).join(" · ")}</p>
      <p className="mt-1 text-[15px]">
        {mic.ended ? `Ended ${fullDate(mic.ended)}` : mic.last_checked ? `Last checked ${fullDate(mic.last_checked)}` : "End date unknown"}
        {reason ? `. ${reason}.` : mic.note ? "." : ". We don't know why yet."}
      </p>
      {mic.note && <p className="mt-1 text-[15px]">{mic.note}</p>}
      {votes && <p className="mt-1 text-sm opacity-75">On Comediq, {votes}.</p>}

      {KINDS.map((kind) => {
        const rows = memories.filter((memory) => memory.kind === kind);
        return rows.length === 0 ? null : (
          <div key={kind} className="mt-3">
            <p className="text-sm font-bold">{MEMORY_LABEL[kind]}</p>
            <ul className="m-0 p-0">
              {rows.map((memory) => (
                <li key={memory.id} className="flex list-none items-start justify-between gap-3 text-[15px]">
                  <span className="min-w-0 break-words py-1">{memory.body}</span>
                  {user && (
                    <button type="button" className="min-h-[36px] shrink-0 text-xs underline opacity-75" disabled={flagged.includes(memory.id)} onClick={() => flag(memory.id)}>
                      {flagged.includes(memory.id) ? "Reported" : memory.mine || isAdmin ? "Hide" : "Report"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      <div className="flex flex-wrap gap-x-5">
        {user ? (
          <button type="button" className={textButton} aria-expanded={open === "memory"} onClick={() => setOpen(open === "memory" ? null : "memory")}>Did you do this mic? Say what it was like</button>
        ) : (
          <Link to={`/auth?next=${encodeURIComponent(pathname)}`} className={`${textButton} inline-flex items-center`}>Did you do this mic? Sign in to say what it was like</Link>
        )}
        {isAdmin && <button type="button" className={textButton} aria-expanded={open === "reason"} onClick={() => setOpen(open === "reason" ? null : "reason")}>{reason ? "Edit reason" : "Add reason"}</button>}
      </div>
      {open === "memory" && <MemoryForm micId={mic.id} onDone={() => setOpen(null)} />}
      {open === "reason" && <CancelForm mic={mic} submitLabel="Save reason" onDone={() => setOpen(null)} />}
    </li>
  );
}
