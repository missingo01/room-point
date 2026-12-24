import { apiFetch } from "./api";

export type PublicListing = {
  id: string;
  slug: string;
  kind: "residential" | "shop";
  category: "pg" | "private_room" | "whole_apartment" | "shop";
  title: string;
  city: string;
  locality: string;
  rent: number;
  deposit: number;
  description: string;
  amenities: string[];
  meals?: string | null;
  furnishing?: string | null;
  availability: string;
  updated_at: string;
};

export function fetchPublicListings(params?: URLSearchParams) {
  const query = params?.toString();
  return apiFetch<PublicListing[]>(`/v1/listings${query ? `?${query}` : ""}`);
}

