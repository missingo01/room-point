import type { PublicListing } from "@/shared/contracts/listings";
import { apiFetch } from "./api";

export type { PublicListing } from "@/shared/contracts/listings";

export function fetchPublicListings(params?: URLSearchParams) {
  const query = params?.toString();
  return apiFetch<PublicListing[]>(`/v1/listings${query ? `?${query}` : ""}`);
}

export function fetchPublicListing(slug: string, signal?: AbortSignal) {
  if (!/^[a-z0-9][a-z0-9-]{0,159}$/.test(slug)) return Promise.reject(new Error("Listing unavailable."));
  return apiFetch<PublicListing>(`/v1/listings/${encodeURIComponent(slug)}`, { signal });
}

