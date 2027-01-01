import Stripe from "npm:stripe@17.7.0";

/**
 * NYE ticket checkout on Comediq's own Stripe account.
 *
 * SOLD OUT since Dec 31, 2026 (the venue said the room is full). The only thing
 * sold now is a meet & greet waitlist spot: a card HOLD that is not charged
 * unless captured in Stripe.
 *
 * GET /functions/v1/nye-checkout?tier=mg   -> meet & greet waitlist
 * GET /functions/v1/nye-checkout?tier=ga   -> sent back to /NYE (nothing to buy)
 * ?status=1 returns { left: null, soldOut: true } for the page.
 * Add &embed=1 to get { clientSecret } back instead of a redirect.
 *
 * $65 plus a 10% processing fee, charged as one line. Nothing is written to
 * the database: Stripe is the list.
 */

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { apiVersion: "2024-06-20" });
const siteUrl = Deno.env.get("SITE_URL") ?? "https://comediq.com";

const EVENT = "nye-2026-grisly-pear";
const WHERE =
  "New Year's Eve, Thu 12/31/26, 7 PM (arrive by 6:45) at the Grisly Pear Midtown, 243 W 54th St. 21+, 2 drink/item minimum per guest.";
const NAME = "NYE: Neuburger, Malev, & Friends: Ticket + Meet & Greet ($65 + $6.50 processing fee)";
const CENTS = 7150;
const WAITLIST_NOTE =
  "SOLD OUT. This is a card hold for the meet & greet waitlist, not a charge. You are only charged if we can give you a seat. No seat, no charge.";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const url = new URL(req.url);
  if (url.searchParams.get("status") === "1") {
    return Response.json({ left: null, soldOut: true }, { headers: cors });
  }
  const embed = url.searchParams.get("embed") === "1";
  // Old general admission links: never put a hold at a price they did not pick.
  if ((url.searchParams.get("tier") ?? "ga") !== "closed-never") return Response.redirect(`${siteUrl}/NYE`, 303);

  try {
    const done = `${siteUrl}/NYE?paid=mg&waitlist=1&session_id={CHECKOUT_SESSION_ID}`;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      payment_method_types: ["card"],
      line_items: [
        {
          quantity: 1,
          adjustable_quantity: { enabled: true, minimum: 1, maximum: 10 },
          price_data: {
            currency: "usd",
            unit_amount: CENTS,
            product_data: {
              name: `WAITLIST (card hold): ${NAME}`,
              description: `${WHERE} Includes a 10% processing fee (Stripe + venue).`,
            },
          },
        },
      ],
      custom_fields: [
        {
          key: "door_name",
          label: { type: "custom", custom: "Name for the door list" },
          type: "text",
        },
      ],
      custom_text: { submit: { message: WAITLIST_NOTE } },
      metadata: { event: EVENT, tier: "mg", waitlist: "1" },
      customer_creation: "always",
      payment_intent_data: {
        capture_method: "manual",
        description: `WAITLIST: ${NAME}. ${WHERE}`,
        metadata: { event: EVENT, tier: "mg" },
      },
      ...(embed
        ? { ui_mode: "embedded" as const, return_url: done }
        : { success_url: done, cancel_url: `${siteUrl}/NYE` }),
    });

    if (embed) return Response.json({ clientSecret: session.client_secret }, { headers: cors });
    return Response.redirect(session.url!, 303);
  } catch (error) {
    console.error("nye-checkout failed", error);
    return new Response("Checkout is not available right now. Please try again in a minute.", {
      status: 500,
      headers: cors,
    });
  }
});
