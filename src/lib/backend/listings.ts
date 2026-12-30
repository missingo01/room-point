import { apiBaseUrl, assertBackendConfiguration, supabasePublishableKey } from "./config";
import { createPublicDiscoveryClient } from "./public-discovery";

export type { PublicListing } from "@/shared/contracts/listings";

const client = createPublicDiscoveryClient({ baseUrl: apiBaseUrl, publishableKey: supabasePublishableKey, configure: assertBackendConfiguration });
export const fetchPublicListingPage = client.browse;
export const fetchPublicLocations = client.locations;

export async function fetchPublicListings(params?: URLSearchParams, signal?: AbortSignal) {
  return (await client.browse(params, signal)).data;
}

export function fetchPublicListing(slug: string, signal?: AbortSignal) {
  return client.detail(slug, signal);
}

