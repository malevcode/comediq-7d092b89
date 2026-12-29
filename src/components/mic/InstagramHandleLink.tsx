import { useEffect, useRef, useState } from "react";
import { Instagram } from "lucide-react";
import { copyText, instagramWebUrl, openInstagram, parseInstagramHandle } from "@/utils/instagramHandle";

/**
 * "@handle" plus a small Copy button. Same behaviour everywhere on the list:
 * tap opens the Instagram app (web fallback), Copy copies the bare "@handle",
 * and the text stays selectable for long-press copy. See utils/instagramHandle.ts.
 */
export function InstagramHandleLink({ raw, className = "" }: { raw?: string | null; className?: string }) {
  const handle = parseInstagramHandle(raw);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!handle) return null;

  const onCopy = async () => {
    const ok = await copyText(`@${handle}`);
    if (!ok) return;
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <span className={`mq-ig ${className}`}>
      <a
        className="mq-ig-link"
        href={instagramWebUrl(handle)}
        target="_blank"
        rel="noopener noreferrer"
        data-handle={handle}
        aria-label={`@${handle} on Instagram`}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          openInstagram(handle);
        }}
      >
        <Instagram aria-hidden="true" />
        <span className="mq-ig-text">@{handle}</span>
      </a>
      <button type="button" className="mq-btn mq-btn-sm mq-ig-copy" onClick={onCopy} aria-label={copied ? `Copied @${handle}` : `Copy @${handle}`}>
        {copied ? "Copied" : "Copy"}
      </button>
      <span className="sr-only" role="status" aria-live="polite">{copied ? `Copied @${handle}` : ""}</span>
    </span>
  );
}

export default InstagramHandleLink;
