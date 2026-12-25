import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const expected = Deno.env.get("RETENTION_CRON_SECRET");

Deno.serve(async (request) => {
  const supplied = request.headers.get("x-retention-secret");
  if (request.method !== "POST" || !expected || supplied !== expected) {
    return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { "Content-Type": "application/json" } });
  }
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc("run_retention_jobs");
  if (error) return new Response(JSON.stringify({ error: "retention job failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
  return new Response(JSON.stringify({ data }), { headers: { "Content-Type": "application/json" } });
});

