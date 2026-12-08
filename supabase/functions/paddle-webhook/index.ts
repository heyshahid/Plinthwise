// Receives Paddle Billing webhooks and keeps public.subscriptions in step.
// Paddle calls this without a Supabase JWT, so verify_jwt is off; every request is instead
// checked against the Paddle-Signature header (HMAC-SHA256 of "ts:rawBody" with PADDLE_WEBHOOK_SECRET).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc = new TextEncoder();

async function verify(raw: string, header: string | null, secret: string): Promise<boolean> {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(";").map(p => p.split("=") as [string, string]));
  const ts = parts["ts"];
  const sigs = header.split(";").filter(p => p.startsWith("h1=")).map(p => p.slice(3));
  if (!ts || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false; // replay window: 5 minutes
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${ts}:${raw}`)));
  const hex = Array.from(mac, b => b.toString(16).padStart(2, "0")).join("");
  // constant-time compare against each provided signature
  return sigs.some(s => s.length === hex.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  const secret = Deno.env.get("PADDLE_WEBHOOK_SECRET");
  if (!secret) return new Response("Not configured", { status: 500 });
  const raw = await req.text();
  if (!(await verify(raw, req.headers.get("paddle-signature"), secret))) return new Response("Bad signature", { status: 401 });

  let event: { event_type?: string; occurred_at?: string; data?: Record<string, any> };
  try { event = JSON.parse(raw); } catch { return new Response("Bad JSON", { status: 400 }); }
  const type = event.event_type || "";
  if (!type.startsWith("subscription.")) return new Response("ignored", { status: 200 });

  const s = event.data || {};
  const ownerId = String(s.custom_data?.user_id || "");
  if (!s.id || !UUID.test(ownerId)) {
    console.error("paddle-webhook: missing subscription id or user_id", type, s.id);
    return new Response("ignored", { status: 200 }); // don't make Paddle retry forever
  }
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: user } = await admin.auth.admin.getUserById(ownerId);
  if (!user?.user) { console.error("paddle-webhook: unknown user", ownerId); return new Response("ignored", { status: 200 }); }

  const occurred = event.occurred_at || new Date().toISOString();
  const { data: existing } = await admin.from("subscriptions").select("last_event_at").eq("id", s.id).maybeSingle();
  if (existing && Date.parse(existing.last_event_at) > Date.parse(occurred)) return new Response("stale", { status: 200 });

  const item = s.items?.[0];
  const interval = item?.price?.billing_cycle?.interval === "year" ? "yearly" : item?.price?.billing_cycle?.interval === "month" ? "monthly" : null;
  const row = {
    id: String(s.id),
    owner_id: ownerId,
    paddle_customer_id: s.customer_id ?? null,
    status: String(s.status || "unknown"),
    price_id: item?.price?.id ?? null,
    billing_interval: interval,
    current_period_end: s.current_billing_period?.ends_at ?? null,
    cancel_at: s.scheduled_change?.action === "cancel" ? s.scheduled_change.effective_at : (s.canceled_at ?? null),
    last_event_at: occurred,
    updated_at: new Date().toISOString(),
  };
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "id" });
  if (error) { console.error("paddle-webhook: write failed", error.message); return new Response("retry", { status: 500 }); }
  return new Response("ok", { status: 200 });
});
