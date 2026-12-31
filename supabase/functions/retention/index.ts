import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { cleanupMedia } from "../_shared/media/cleanup.ts";
import { correlationId } from "../_shared/audit-history.ts";
import { fulfillAccountDeletions } from "../_shared/account-deletion.ts";

const expected = Deno.env.get("RETENTION_CRON_SECRET");

Deno.serve(async (request) => {
  const supplied = request.headers.get("x-retention-secret");
  if (request.method !== "POST" || !expected || supplied !== expected) {
    return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { "Content-Type": "application/json" } });
  }
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-request-id": correlationId(request.headers.get("x-request-id")) },
      fetch: (input,init) => fetch(input,{...init,signal:AbortSignal.timeout(12000)}) } });
  const { data, error } = await supabase.rpc("run_retention_jobs");
  if (error) return new Response(JSON.stringify({ error: "retention job failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
  try {
    const media = await cleanupMedia(supabase);
    const accounts = await fulfillAccountDeletions(supabase);
    return new Response(JSON.stringify({ data: { ...data, media, accounts } }), { status:accounts.retry?503:200,headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return new Response(JSON.stringify({ error: "scheduled cleanup unavailable" }), { status: 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
});

