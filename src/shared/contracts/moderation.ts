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

export type ModerationDecisionAction = "approve" | "reject" | "hide" | "restore" | "reopen" | "keep_unavailable" | "resolve_report";
export type ModerationDecisionInput = {
  action: ModerationDecisionAction;
  expected_state: ModerationQueueItem["listing_status"] | "archived";
  revision_id: string;
  listing_version: number;
  revision_version: number;
  /** Required for every action except approve; private staff/owner review text. */
  reason?: string;
  /** These three fields are required only for resolve_report. */
  report_id?: string;
  report_version?: number;
  report_outcome?: "resolved" | "dismissed";
};

export type ModerationDecisionResult = {
  id: string;
  version: number;
  status: ModerationDecisionInput["expected_state"];
  revision_id: string;
  revision_version: number;
  published_revision_id: string | null;
  report_id: string | null;
  report_version: number | null;
  report_status: "resolved" | "dismissed" | null;
};
