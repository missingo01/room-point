export type ModerationQueueItem = {
  listing_id: string;
  revision_id: string;
  listing_version: number;
  revision_version: number;
  title: string;
  owner_label: "Property owner";
  is_own_listing: boolean;
  submitted_at: string;
  category: "pg" | "private_room" | "whole_apartment" | "shop";
  city: string;
  locality: string;
  rent: number;
  listing_status: "draft" | "pending_review" | "published" | "rejected" | "paused" | "unavailable" | "hidden";
  photo_processing: {
    status: "missing" | "pending" | "ready" | "failed";
    total: number;
    ready: number;
    pending: number;
    failed: number;
  };
};

export type ModerationQueueMeta = {
  request_id: string;
  version: "v1";
  limit: number;
  has_more: boolean;
  next_cursor: string | null;
};
