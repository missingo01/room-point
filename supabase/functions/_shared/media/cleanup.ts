// The database claims only unreferenced, unheld objects and blocks new holds
// after claiming. Physical Storage deletion precedes the idempotent DB ack.
export async function cleanupMedia(admin: {
  rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
  storage: { from: (bucket: string) => { remove: (paths: string[]) => PromiseLike<{ error: unknown }> } };
}) {
  let deleted = 0, retry = 0;
  for (let batch = 0; batch < 5; batch++) {
    const claim = await admin.rpc("claim_media_cleanup", { p_limit: 100 });
    if (claim.error || !Array.isArray(claim.data)) throw new Error("MEDIA_CLEANUP_UNAVAILABLE");
    const objects = claim.data as { bucket: string; path: string; ticket: string }[];
    const outcomes = [];
    for (const bucket of ["listing-media", "listing-media-quarantine"]) {
      const selected = objects.filter(o => o.bucket === bucket);
      if (!selected.length) continue;
      const result = await admin.storage.from(bucket).remove(selected.map(o => o.path));
      outcomes.push(...selected.map(o => ({ ...o, ok: !result.error })));
    }
    const ack = await admin.rpc("finish_media_cleanup", { p_results: outcomes });
    if (ack.error) throw new Error("MEDIA_CLEANUP_UNAVAILABLE");
    const counts = ack.data as { deleted: number; retry: number };
    deleted += counts.deleted; retry += counts.retry;
    if (objects.length < 100 || counts.retry) break;
  }
  return { deleted, retry };
}
