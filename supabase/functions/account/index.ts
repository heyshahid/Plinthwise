// Account actions that need server keys. The caller must be signed in (verify_jwt on).
//   { action: "portal" }                       -> Paddle customer portal links (manage card, cancel)
//   { action: "delete", reason, details? }     -> records the reason, then deletes the user
// Secrets: PADDLE_API_KEY (Paddle > Developer tools > Authentication), PADDLE_ENV ("sandbox" | "production",
// default sandbox), BREVO_API_KEY (optional, to tell the owner). SUPABASE_URL / SERVICE_ROLE_KEY are built in.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const REASONS = ["too_expensive", "missing_feature", "hard_to_use", "switched_tool", "no_longer_needed", "privacy", "other"];
const OWNER_EMAIL = "shahid@zotirlabs.com";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await admin.auth.getUser(jwt);
  const user = auth?.user;
  if (!user) return json({ error: "Please sign in again." }, 401);

  let body: { action?: string; reason?: string; details?: string };
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }

  const { data: subs } = await admin.from("subscriptions").select("id, paddle_customer_id, status, cancel_at")
    .eq("owner_id", user.id).in("status", ["active", "trialing", "past_due", "paused"])
    .order("current_period_end", { ascending: false }).limit(1);
  const sub = subs?.[0];

  if (body.action === "portal") {
    if (!sub?.paddle_customer_id) return json({ error: "No subscription found for this account." }, 404);
    const key = Deno.env.get("PADDLE_API_KEY");
    if (!key) return json({ error: "Billing is not set up yet. Please write to us." }, 503);
    const base = Deno.env.get("PADDLE_ENV") === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
    const res = await fetch(`${base}/customers/${sub.paddle_customer_id}/portal-sessions`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ subscription_ids: [sub.id] }),
    });
    if (!res.ok) { console.error("account: paddle portal", res.status, await res.text()); return json({ error: "Could not open billing. Try again in a minute." }, 502); }
    const urls = (await res.json())?.data?.urls;
    const s = urls?.subscriptions?.[0];
    return json({ overview: urls?.general?.overview, cancel: s?.cancel_subscription, updatePayment: s?.update_subscription_payment_method });
  }

  if (body.action === "delete") {
    const reason = String(body.reason || "");
    if (!REASONS.includes(reason)) return json({ error: "Choose a reason." }, 400);
    if (sub && !sub.cancel_at) return json({ error: "Cancel your Pro plan first, then delete your account." }, 409);
    const details = String(body.details || "").trim().slice(0, 1000) || null;
    const { error: logError } = await admin.from("account_deletions").insert({ user_id: user.id, email: user.email, plan: sub ? "pro" : "free", reason, details });
    if (logError) { console.error("account: log", logError.message); return json({ error: "Could not delete right now. Try again." }, 500); }
    const { error } = await admin.auth.admin.deleteUser(user.id); // projects, items, shares, rate book cascade
    if (error) { console.error("account: delete", error.message); return json({ error: "Could not delete right now. Try again." }, 500); }
    const brevo = Deno.env.get("BREVO_API_KEY");
    if (brevo) {
      try {
        const senders = await fetch("https://api.brevo.com/v3/senders", { headers: { "api-key": brevo, accept: "application/json" } });
        const from = ((await senders.json())?.senders || []).find((x: { active?: boolean }) => x.active);
        if (from?.email) await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST", headers: { "api-key": brevo, "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({ sender: { name: "Plinthwise", email: from.email }, to: [{ email: OWNER_EMAIL }],
            subject: `Account deleted: ${reason}`, textContent: `A ${sub ? "Pro" : "Free"} user deleted their account.\nReason: ${reason}\n${details ? `Details: ${details}\n` : ""}` }),
        });
      } catch (e) { console.error("account: notify", e); }
    }
    return json({ ok: true });
  }
  return json({ error: "Unknown action" }, 400);
});
