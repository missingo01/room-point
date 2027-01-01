// Deliberately independent of backend contracts, sessions and other demo stores.
// Every record is fictional; these identifiers cannot refer to backend UUIDs.
export type PreviewOwner = {
  id: string;
  name: string;
  status: "active" | "suspended";
};

export type PreviewListing = {
  id: string;
  title: string;
  category: string;
  status: "pending" | "approved" | "rejected";
};

export type PreviewState = {
  owners: PreviewOwner[];
  listings: PreviewListing[];
  maintenance: boolean;
  notice: string;
};

export type PreviewAction =
  | { type: "owner-status"; id: string; status: PreviewOwner["status"] }
  | { type: "listing-decision"; id: string; status: "approved" | "rejected" }
  | { type: "toggle-maintenance" }
  | { type: "reset" };

export function createPreviewState(): PreviewState {
  return {
    owners: [
      { id: "synthetic-owner-a", name: "Synthetic owner A", status: "active" },
      { id: "synthetic-owner-b", name: "Synthetic owner B", status: "suspended" },
      { id: "synthetic-owner-c", name: "Synthetic owner C", status: "active" },
    ],
    listings: [
      { id: "synthetic-listing-a", title: "Synthetic studio listing", category: "Room", status: "pending" },
      { id: "synthetic-listing-b", title: "Synthetic shop listing", category: "Shop", status: "pending" },
      { id: "synthetic-listing-c", title: "Synthetic shared home", category: "PG", status: "approved" },
    ],
    maintenance: false,
    notice: "Preview ready. All records are fictional.",
  };
}

export function previewReducer(state: PreviewState, action: PreviewAction): PreviewState {
  switch (action.type) {
    case "owner-status":
      if (!state.owners.some(owner => owner.id === action.id)) return state;
      return {
        ...state,
        owners: state.owners.map(owner => owner.id === action.id ? { ...owner, status: action.status } : owner),
        notice: "Simulated owner status updated in this preview only.",
      };
    case "listing-decision":
      if (!state.listings.some(listing => listing.id === action.id && listing.status === "pending")) return state;
      return {
        ...state,
        listings: state.listings.map(listing => listing.id === action.id ? { ...listing, status: action.status } : listing),
        notice: `Simulated listing ${action.status} in this preview only. Public listings are unchanged.`,
      };
    case "toggle-maintenance":
      return {
        ...state,
        maintenance: !state.maintenance,
        notice: "Simulated availability updated in this preview only. The public website is unchanged.",
      };
    case "reset":
      return { ...createPreviewState(), notice: "Preview reset. All simulations have been cleared." };
    default:
      return state;
  }
}
