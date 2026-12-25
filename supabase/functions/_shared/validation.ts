export function stringField(value: unknown, min: number, max: number) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
}

export function listingPageLimit(value: string | null) {
  const limit = Number(value || 20);
  return Number.isFinite(limit) ? Math.min(50, Math.max(1, Math.floor(limit))) : 20;
}
