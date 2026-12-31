import Stripe from "https://esm.sh/stripe@18.5.0";

// LaughPass: 1 comedy show a month for $20.00 a month. The playbill links
// straight here, and this sends the buyer on to Stripe's checkout page.
// The price is set here on the server, never by the browser.
Deno.serve(async (req) => {
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) return new Response("Payments are not set up.", { status: 500 });
  try {
    const stripe = new Stripe(key, { apiVersion: "2025-08-27.basil" });
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: 2000,
          recurring: { interval: "month" },
          product_data: {
            name: "Comediq LaughPass: 1 comedy show a month",
            description: "Renews every month until cancelled. To cancel, email bookings@comediq.com.",
          },
        },
      }],
      metadata: { source: "nye_playbill" },
      success_url: "https://comediq.com/playbill?laughpass=1",
      cancel_url: "https://comediq.com/playbill",
    });
    return new Response(null, { status: 303, headers: { Location: session.url! } });
  } catch (err) {
    console.error("laughpass-monthly:", err);
    return new Response("Could not open checkout. Please try again.", { status: 500 });
  }
});
