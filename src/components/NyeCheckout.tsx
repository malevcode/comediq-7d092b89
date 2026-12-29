import { useEffect, useRef } from 'react';

import { v3colors } from '@/theme/v3';

/** Stripe's embedded Checkout, shown on /NYE. Falls back to Stripe's own page. */

type EmbeddedCheckout = { mount: (el: HTMLElement) => void; destroy: () => void };
type StripeFactory = (key: string) => {
  initEmbeddedCheckout: (options: { clientSecret: string }) => Promise<EmbeddedCheckout>;
};

/** Stripe asks that its script is always loaded from js.stripe.com. */
function loadStripeJs(): Promise<StripeFactory> {
  const get = () => (window as unknown as { Stripe?: StripeFactory }).Stripe;
  return new Promise((resolve, reject) => {
    const ready = get();
    if (ready) return resolve(ready);
    const script = document.createElement('script');
    script.src = 'https://js.stripe.com/v3/';
    script.onload = () => resolve(get()!);
    script.onerror = () => {
      script.remove();
      reject(new Error('Stripe.js did not load'));
    };
    document.head.appendChild(script);
  });
}

export default function NyeCheckout({
  publishableKey,
  label,
  url,
  onClose,
}: {
  publishableKey: string;
  label: string;
  url: string;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let checkout: EmbeddedCheckout | undefined;
    let cancelled = false;

    (async () => {
      try {
        const [Stripe, res] = await Promise.all([loadStripeJs(), fetch(`${url}&embed=1`)]);
        const { clientSecret } = await res.json();
        if (cancelled) return;
        const created = await Stripe(publishableKey).initEmbeddedCheckout({ clientSecret });
        if (cancelled) return created.destroy();
        checkout = created;
        checkout.mount(box.current!);
      } catch (error) {
        console.error('Embedded checkout failed', error);
        if (!cancelled) window.location.assign(url);
      }
    })();

    return () => {
      cancelled = true;
      checkout?.destroy();
    };
  }, [publishableKey, url]);

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between text-base" style={{ color: v3colors.white }}>
        <span className="font-bold">{label}</span>
        <button type="button" onClick={onClose} className="min-h-11 underline">
          Back
        </button>
      </div>
      <div ref={box} className="mt-2 min-h-[24rem] overflow-hidden rounded-3xl bg-white" />
      <a href={url} className="mt-3 block text-center text-sm underline" style={{ color: '#AEB9D6' }}>
        Trouble paying? Pay on Stripe's page
      </a>
    </div>
  );
}
