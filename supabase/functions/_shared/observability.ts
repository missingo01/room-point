const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function requestMetric(input: { method: string; pathname: string; status: number; elapsedMs: number; requestId: string | null }) {
  const group = /^\/(?:api\/)?v1\/(health|status|listings|listing-filters|owner|me|moderation|admin|media)(?:\/|$)/.exec(input.pathname)?.[1] || "unknown";
  return { event: "api.request", method: ["GET", "POST", "PATCH", "OPTIONS"].includes(input.method) ? input.method : "OTHER",
    route_group: group, status: Number.isInteger(input.status) && input.status >= 100 && input.status <= 599 ? input.status : 500,
    elapsed_ms: Math.max(0, Math.min(300000, Math.round(input.elapsedMs) || 0)),
    request_id: input.requestId && uuid.test(input.requestId) ? input.requestId : null,
    auth_failure: input.status === 401 || input.status === 403, server_failure: input.status >= 500 };
}
