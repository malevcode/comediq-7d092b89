import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/contexts/AuthContext";
import { SELECT_CLASS, selectStyle } from "@/theme/selectStyle";
import { v3colors } from "@/theme/v3";
import {
  REVIVAL_BODY_MAX,
  REVIVAL_LABEL,
  REVIVAL_STATUSES,
  addRevivalComment,
  hideMyRevivalComment,
  reportRevivalComment,
  revivalCommentsQueryKey,
  timeAgo,
  type RevivalComment,
  type RevivalStatus,
  type RevivalSummary,
} from "@/api/venueRevival";

/**
 * "Revival status" on a graveyard card: one line, a count, and an expander.
 *
 * The line is the newest comment, so the card answers "is anyone on this?"
 * without opening anything. The form is signed-in only, matching how the page
 * already gates deal info.
 *
 * Laid out as an inverse pyramid: the status picker is the widest and tallest
 * row because it is the part that always gets filled in, the optional note is
 * narrower and smaller under it, and the button is smaller again.
 */

export function RevivalLine({ summary }: { summary: RevivalSummary | undefined }) {
  if (!summary) return null;
  return (
    <span>
      <span className="font-semibold">Revival status:</span>{" "}
      {REVIVAL_LABEL[summary.latest.status]}, {timeAgo(summary.latest.created_at)}
      {summary.count > 1 ? ` · ${summary.count} updates` : ""}
    </span>
  );
}

function CommentRow({
  comment,
  mine,
  onHide,
  onReport,
  busy,
}: {
  comment: RevivalComment;
  mine: boolean;
  onHide: () => void;
  onReport: () => void;
  busy: boolean;
}) {
  return (
    <li className="py-2" style={{ borderTop: `1px solid ${v3colors.borderSoft}` }}>
      <p className="m-0 text-sm" style={{ color: v3colors.ink }}>
        <span className="font-semibold">{REVIVAL_LABEL[comment.status]}</span>
        <span style={{ color: v3colors.mutedSoft }}> · {timeAgo(comment.created_at)}</span>
      </p>
      {comment.body && (
        <p className="m-0 mt-1 text-sm" style={{ color: v3colors.bodyInk }}>
          {comment.body}
        </p>
      )}
      <div className="mt-1 flex gap-3">
        {mine ? (
          <button
            type="button"
            onClick={onHide}
            disabled={busy}
            className="text-xs underline underline-offset-2"
            style={{ color: v3colors.muted }}
          >
            Hide mine
          </button>
        ) : (
          <button
            type="button"
            onClick={onReport}
            disabled={busy}
            className="text-xs underline underline-offset-2"
            style={{ color: v3colors.muted }}
          >
            {comment.reported_at ? "Reported" : "Report"}
          </button>
        )}
      </div>
    </li>
  );
}

export function VenueRevival({
  venueSlug,
  venueName,
  comments,
  summary,
}: {
  venueSlug: string;
  venueName: string;
  comments: RevivalComment[];
  summary: RevivalSummary | undefined;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<RevivalStatus>("trying_to_revive");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: revivalCommentsQueryKey });

  const add = useMutation({
    mutationFn: () => addRevivalComment({ venueSlug, status, body, userId: user!.id }),
    onSuccess: () => {
      setBody("");
      setError(null);
      refresh();
    },
    onError: (caught: unknown) =>
      setError(caught instanceof Error ? caught.message : "That did not save."),
  });

  const hide = useMutation({ mutationFn: hideMyRevivalComment, onSuccess: refresh });
  const report = useMutation({ mutationFn: reportRevivalComment, onSuccess: refresh });

  const count = comments.length;

  return (
    <div className="mt-3">
      {summary && (
        <p className="m-0 text-sm" style={{ color: v3colors.bodyInk }}>
          <RevivalLine summary={summary} />
        </p>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="mt-1 text-sm font-semibold underline underline-offset-2"
        style={{ color: v3colors.royal }}
      >
        {open ? "Hide comments" : count > 0 ? `Comments (${count})` : "Comments"}
      </button>

      {open && (
        <div className="mt-2">
          {count > 0 ? (
            <ul className="m-0 list-none p-0">
              {comments.map((comment) => (
                <CommentRow
                  key={comment.id}
                  comment={comment}
                  mine={Boolean(user) && comment.user_id === user?.id}
                  onHide={() => hide.mutate(comment.id)}
                  onReport={() => report.mutate(comment.id)}
                  busy={hide.isPending || report.isPending}
                />
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm" style={{ color: v3colors.muted }}>
              Nothing yet. If you talk to {venueName}, say so here.
            </p>
          )}

          {user ? (
            <form
              className="mt-3"
              onSubmit={(event) => {
                event.preventDefault();
                add.mutate();
              }}
            >
              {/* Widest and tallest first: the status is the part that matters. */}
              <label
                htmlFor={`revival-status-${venueSlug}`}
                className="mb-1 block text-sm font-semibold"
                style={{ color: v3colors.ink }}
              >
                What happened
              </label>
              <select
                id={`revival-status-${venueSlug}`}
                value={status}
                onChange={(event) => setStatus(event.target.value as RevivalStatus)}
                className={`${SELECT_CLASS} w-full`}
                style={selectStyle()}
              >
                {REVIVAL_STATUSES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              {/* Narrower and smaller. */}
              <input
                value={body}
                onChange={(event) => setBody(event.target.value.slice(0, REVIVAL_BODY_MAX))}
                placeholder="Add a note (optional)"
                aria-label="Note"
                maxLength={REVIVAL_BODY_MAX}
                className="mt-2 h-10 w-full rounded-xl px-3 text-sm outline-none sm:w-4/5"
                style={{
                  background: v3colors.white,
                  border: `1.5px solid ${v3colors.border}`,
                  color: v3colors.ink,
                }}
              />

              {/* Smaller again. */}
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={add.isPending}
                  className="h-9 rounded-full px-4 text-sm font-bold"
                  style={{
                    background: add.isPending ? v3colors.busy : v3colors.royal,
                    color: v3colors.white,
                  }}
                >
                  {add.isPending ? "Saving…" : "Post update"}
                </button>
                <span className="text-xs" style={{ color: v3colors.mutedSoft }}>
                  {body.length}/{REVIVAL_BODY_MAX}
                </span>
              </div>

              {error && (
                <p className="mt-2 text-sm" role="alert" style={{ color: "#B3261E" }}>
                  {error}
                </p>
              )}
            </form>
          ) : (
            <p className="mt-3 text-sm" style={{ color: v3colors.muted }}>
              <Link to="/auth/sign-in?next=/historical-mics" style={{ color: v3colors.royal }}>
                Sign in
              </Link>{" "}
              to post an update.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
