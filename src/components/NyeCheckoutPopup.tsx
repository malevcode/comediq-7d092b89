import { useEffect, useRef, useState } from 'react';

/**
 * Stripe checkout in a pop-up on /NYE, so buyers never leave comediq.com.
 * The card form is an iframe from Stripe: Comediq never sees card numbers.
 *
 * If anything stops it from loading, the buyer is sent to `fallbackUrl`, the
 * Stripe-hosted checkout, so a ticket sale is never lost to a broken pop-up.
 *
 * This is a plain div, not the shared Dialog: Stripe adds its own windows (like
 * a bank's "approve this" step) to the page, and Dialog would block taps there.
 */

const EMBED_URL = `${
  import.meta.env.VITE_SUPABASE_URL || 'https://wwqoztrqprqksdubjwgj.supabase.co'
}/functions/v1/nye-checkout-embed`;
const STRIPE_JS = 'https://js.stripe.com/v3/';
const LOAD_TIMEOUT_MS = 12000;

type EmbeddedCheckout = { mount: (el: HTMLElement) => void; destroy: () => void };
type StripeFactory = (key: string) => {
  initEmbeddedCheckout: (options: {
    clientSecret: string;
    onComplete: () => void;
  }) => Promise<EmbeddedCheckout>;
};
const stripeFactory = () => (window as unknown as { Stripe?: StripeFactory }).Stripe;

function loadStripeJs(): Promise<StripeFactory> {
  return new Promise((resolve, reject) => {
    const ready = stripeFactory();
    if (ready) return resolve(ready);
    const script = document.createElement('script');
    script.src = STRIPE_JS;
    script.onload = () => {
      const factory = stripeFactory();
      if (factory) resolve(factory);
      else reject(new Error('Stripe did not load'));
    };
    script.onerror = () => reject(new Error('Stripe did not load'));
    document.head.appendChild(script);
  });
}

async function createSession(tier: string) {
  const res = await fetch(EMBED_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tier }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || 'Checkout is not available');
  return body as { clientSecret: string; sessionId: string; publishableKey: string };
}

interface Props {
  tier: string;
  fallbackUrl: string;
  onPaid: (sessionId: string) => void;
  onClose: () => void;
}

export default function NyeCheckoutPopup({ tier, fallbackUrl, onPaid, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [loading, setLoading] = useState(true);
  // Kept in a ref so a parent re-render never restarts a checkout in progress.
  const handlers = useRef({ onPaid, onClose });
  handlers.current = { onPaid, onClose };

  useEffect(() => {
    let closed = false;
    let checkout: EmbeddedCheckout | undefined;

    const useHostedPage = () => {
      if (closed) return;
      closed = true;
      window.location.assign(fallbackUrl);
    };
    const timer = window.setTimeout(useHostedPage, LOAD_TIMEOUT_MS);

    (async () => {
      try {
        const [stripeJs, session] = await Promise.all([loadStripeJs(), createSession(tier)]);
        if (closed) return;
        const created = await stripeJs(session.publishableKey).initEmbeddedCheckout({
          clientSecret: session.clientSecret,
          onComplete: () => handlers.current.onPaid(session.sessionId),
        });
        // Stripe allows one embedded checkout at a time, so always clean up.
        if (closed || !box.current) return created.destroy();
        window.clearTimeout(timer);
        checkout = created;
        checkout.mount(box.current);
        setLoading(false);
      } catch (error) {
        console.error('On-site checkout failed, using the Stripe page', error);
        window.clearTimeout(timer);
        useHostedPage();
      }
    })();

    return () => {
      closed = true;
      window.clearTimeout(timer);
      checkout?.destroy();
    };
  }, [tier, fallbackUrl]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && handlers.current.onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ticket checkout"
      className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/70 font-dmsans sm:items-center sm:p-6"
    >
      <div className="flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white text-[#08142B] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] py-2 pl-5 pr-2">
          <p className="text-lg font-bold">Get your tickets</p>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="h-11 w-11 rounded-full text-2xl leading-none"
          >
            &times;
          </button>
        </div>
        <div className="min-h-[50dvh] overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          {loading && (
            <p role="status" className="py-16 text-center text-base">
              Loading checkout...
            </p>
          )}
          <div ref={box} />
          <a href={fallbackUrl} className="block py-4 text-center text-sm underline">
            Trouble paying? Use Stripe's checkout page
          </a>
        </div>
      </div>
    </div>
  );
}
