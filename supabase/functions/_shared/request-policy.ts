/** Bounded, account-specific request buckets; no IP, slug, query or resource IDs. */
export function privateRateBucket(actor: string, pathname: string, method: string) {
  const group=/^\/(?:api\/)?v1\/(owner|me|admin|moderation|listings)(?:\/|$)/.exec(pathname)?.[1]||"other";
  return `account:${actor}:${group}:${["GET","POST","PATCH"].includes(method)?method:"OTHER"}`;
}
