// Emails the builder once when a client accepts a shared quotation.
// Called by the client page after accept_quote_share succeeds. The caller is not trusted:
// the function only acts on a share that the database says is accepted and not yet notified,
// and it claims that share atomically, so repeat calls send nothing.
// Secrets: BREVO_API_KEY (set in the dashboard). SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are built in.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  let shareId = "";
  try { shareId = String((await req.json())?.share_id || ""); } catch { /* bad body */ }
  if (!UUID.test(shareId)) return json({ error: "Bad request" }, 400);

  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) return json({ error: "Email is not set up" }, 500);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Claim: only one call per accepted share gets a row back.
  const { data: share, error } = await admin.from("quote_shares")
    .update({ notified_at: new Date().toISOString() })
    .eq("id", shareId).eq("status", "accepted").is("notified_at", null)
    .select("owner_id, project_id, accepted_name, accepted_at, snapshot").maybeSingle();
  if (error) return json({ error: "Lookup failed" }, 500);
  if (!share) return json({ sent: false });

  const release = () => admin.from("quote_shares").update({ notified_at: null }).eq("id", shareId);
  try {
    const { data: owner } = await admin.auth.admin.getUserById(share.owner_id);
    const to = owner?.user?.email;
    if (!to) throw new Error("Owner has no email");

    // Use the account's first active Brevo sender, so no address lives in the code.
    const senders = await fetch("https://api.brevo.com/v3/senders", { headers: { "api-key": apiKey, accept: "application/json" } });
    if (!senders.ok) throw new Error(`Brevo senders ${senders.status}${senders.status === 401 ? " (BREVO_API_KEY is not a valid API key; an SMTP key will not work)" : ""}`);
    const from = ((await senders.json())?.senders || []).find((s: { active?: boolean }) => s.active);
    if (!from?.email) throw new Error("No active Brevo sender");

    const snap = share.snapshot as { number?: string; projectName?: string; total?: string; business?: { name?: string } };
    const name = String(share.accepted_name || "Your client");
    const number = String(snap.number || "");
    const link = `https://heyshahid.github.io/Plinthwise/projects/${encodeURIComponent(share.project_id)}/quote`;
    const when = new Date(share.accepted_at || Date.now()).toUTCString();
    const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#1d1d1f;max-width:520px">
  <p style="font-size:13px;color:#6e6e73;margin:0 0 4px">Plinthwise</p>
  <h1 style="font-size:22px;margin:0 0 16px">${esc(name)} accepted your quotation</h1>
  <p style="margin:0 0 6px"><strong>${esc(number)}</strong> · ${esc(String(snap.projectName || ""))}</p>
  <p style="margin:0 0 6px">Total: <strong>${esc(String(snap.total || ""))}</strong></p>
  <p style="margin:0 0 20px;color:#6e6e73">Accepted ${esc(when)}</p>
  <p><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#ffcc00;color:#1d1d1f;font-weight:600;text-decoration:none">Open the quotation</a></p>
</div>`;
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "Plinthwise", email: from.email },
        to: [{ email: to }],
        subject: `${name} accepted quotation ${number}`,
        htmlContent: html,
        textContent: `${name} accepted quotation ${number} (${snap.projectName || ""}). Total: ${snap.total || ""}. Open: ${link}`,
      }),
    });
    if (!res.ok) throw new Error(`Brevo ${res.status}`);
    return json({ sent: true });
  } catch (e) {
    await release();
    console.error("notify-accept failed:", (e as Error).message);
    return json({ error: "Could not send" }, 502);
  }
});
