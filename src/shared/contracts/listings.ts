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
  approved_photo_ids: string[];
  reviewed_for_publication: boolean;
  updated_at: string;
};
