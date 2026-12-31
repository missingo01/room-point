import { apiFetch, apiRequest } from "./api";
import type { OwnerListing, Revision, Snapshot } from "../../shared/contracts/private-workspace";
export * from "../../shared/contracts/private-workspace";
export function ownerCommand(listing: OwnerListing, action: string, revision?: Revision, snapshot?: Snapshot) {
  return apiFetch(`/v1/owner/listings/${listing.id}/commands`, {method:"POST",body:JSON.stringify({action,listing_version:listing.version,
    revision_id:revision?.id,revision_version:revision?.version,snapshot})});
}
export function createOwnerListing(snapshot: Snapshot, key: string) {
  return apiFetch<{id:string}>("/v1/owner/listings",{method:"POST",headers:{"idempotency-key":key},body:JSON.stringify({snapshot})});
}
export { apiFetch, apiRequest };
