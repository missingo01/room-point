"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { fetchPublicListingPage, fetchPublicLocations } from "../../lib/backend/listings";
import { browseHref, browseSearch, shopSearch, type DiscoveryKind } from "./search";
import { usePublicResource } from "./use-public-resource";
import { PublicCards, PublicShell, PublicStatus } from "./public-components";
import styles from "./public-discovery.module.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
function LocationSuggestions({ kind, city, cityId, local = false }: { kind: DiscoveryKind; city?: string; cityId?: string; local?: boolean }) {
  const [cursor, setCursor] = useState<string | null>(null);
  const params = new URLSearchParams({ kind, limit: "50" });
  if (local && cityId) params.set("city_id", cityId); else if (local && city) params.set("city", city);
  if (cursor) params.set("cursor", cursor);
  const query = params.toString(), label = local ? "locality" : "city";
  const load = useCallback((signal: AbortSignal) => fetchPublicLocations(new URLSearchParams(query), signal), [query]);
  const resource = usePublicResource(query, load);
  const options = resource.status === "ready" ? local ? resource.data.data.localities : resource.data.data.cities : [];
  return <><datalist id={local ? "public-localities" : "public-cities"}>{options.map(item => <option value={item.name} key={item.id}/>)}</datalist>
    <div className={styles.suggestions}>{resource.status === "error" ? <><span>{label === "city" ? "City" : "Locality"} suggestions unavailable. You can still enter a name. </span><button type="button" onClick={resource.retry}>Retry {label} suggestions</button></> : resource.status === "loading" ? <span>Loading {label} suggestions…</span> : <>
      {resource.data.meta.has_more && <button type="button" onClick={() => setCursor(resource.data.meta.next_cursor)}>More {label} suggestions</button>}
      {cursor && <button type="button" onClick={() => setCursor(null)}>First {label} suggestions</button>}
    </>}</div></>;
}
function Filters({ query, kind }: { query: string; kind: DiscoveryKind }) {
  const params = new URLSearchParams(query), city = params.get("city") || "", cityId = params.get("city_id") || "", localityId = params.get("locality_id");
  const shops = kind === "shop", path = shops ? "/shops/" : "/listings/";
  const changeLocation = (local: boolean) => {
    const next = new URLSearchParams(params);
    for (const field of local ? ["locality", "locality_id"] : ["city", "city_id", "locality", "locality_id"]) next.delete(field);
    return browseHref(next);
  };
  return <form className={styles.filters} method="get" action={basePath + path} aria-label={shops ? "Filter published shops" : "Filter published stays"}>
    {shops ? <><input type="hidden" name="kind" value="shop"/><input type="hidden" name="category" value="shop"/></> : <label>Accommodation<select name="category" defaultValue={params.get("category") || ""}><option value="">All residential stays</option><option value="pg">Paying guest</option><option value="private_room">Private room</option><option value="whole_apartment">Whole apartment</option></select></label>}
    {cityId ? <div><span>City</span><p className={styles.selected}>City selected<Link href={changeLocation(false)} prefetch={false}>Change city</Link></p><input type="hidden" name="city_id" value={cityId}/></div>
      : <label>City<input name="city" maxLength={120} defaultValue={city} placeholder="Any city" list="public-cities"/></label>}
    {localityId ? <div><span>Locality</span><p className={styles.selected}>Locality selected<Link href={changeLocation(true)} prefetch={false}>Change locality</Link></p><input type="hidden" name="locality_id" value={localityId}/></div>
      : <label>Locality<input name="locality" maxLength={120} defaultValue={params.get("locality") || ""} placeholder="Any locality" list="public-localities"/></label>}
    <label>Minimum monthly rent (₹)<input type="number" name="min_rent" min="0" max="10000000" step="1" defaultValue={params.get("min_rent") || ""}/></label>
    <label>Maximum monthly rent (₹)<input type="number" name="max_rent" min="0" max="10000000" step="1" defaultValue={params.get("max_rent") || ""}/></label>
    {!shops && <label>Meals<select name="meals" defaultValue={params.get("meals") || ""}><option value="">Any meal option</option><option value="included">Meals included</option><option value="available">Meals available</option><option value="not_included">Meals not included</option></select></label>}
    <label>Sort by<select name="sort" defaultValue={params.get("sort") || "recent"}><option value="recent">Most recent</option><option value="rent_asc">Rent: low to high</option><option value="rent_desc">Rent: high to low</option></select></label>
    <input type="hidden" name="limit" value={params.get("limit") || "12"}/>
    <div className={styles.actions}><button type="submit">Apply filters</button><Link href={path} prefetch={false}>Clear filters</Link></div>
    <LocationSuggestions kind={kind}/>{(city || cityId) ? <LocationSuggestions kind={kind} city={city} cityId={cityId} local key={cityId || city}/> : <p className={styles.suggestions}>Apply a city filter for locality suggestions. You can also enter a locality directly.</p>}
  </form>;
}
function Results({ query, kind }: { query: string; kind: DiscoveryKind }) {
  const load = useCallback((signal: AbortSignal) => fetchPublicListingPage(new URLSearchParams(query), signal), [query]);
  const resource = usePublicResource(query, load), params = new URLSearchParams(query), form = new URLSearchParams(query);form.delete("cursor");
  const shops = kind === "shop", path = shops ? "/shops/" : "/listings/";
  return <PublicShell><h1>{shops ? "Find a published shop" : "Find a published stay"}</h1><p className={styles.intro}>{shops ? <>Explore currently published commercial spaces. Looking for accommodation? <Link href="/listings/">Browse residential stays</Link>.</> : <>Browse current PGs, private rooms and apartments. Commercial spaces have their own <Link href="/shops/">shop directory</Link>.</>}</p>
    <Filters key={kind + form.toString()} query={form.toString()} kind={kind}/>
    <section aria-label={shops ? "Published shop results" : "Published stay results"} aria-busy={resource.status === "loading"}>
      {resource.status === "loading" ? <PublicStatus loading kind={kind}/> : resource.status === "error" ? <PublicStatus kind={kind} invalid={resource.error.kind === "invalid"} retry={resource.retry}/> : <>
        <p className={styles.meta}>{resource.data.data.length} published {shops ? resource.data.data.length === 1 ? "shop" : "shops" : resource.data.data.length === 1 ? "stay" : "stays"} on this page</p>
        {resource.data.data.length ? <PublicCards listings={resource.data.data}/> : <div className={styles.status}><h2>{shops ? "No published shops match" : "No published stays match"}</h2><p>Try a different city, locality or budget.</p><Link href={path}>Clear filters</Link></div>}
        <nav className={styles.pager} aria-label="Listing pages">{params.has("cursor") && <Link href={browseHref(params)} prefetch={false}>First page</Link>}{resource.data.meta.has_more && <Link href={browseHref(params, resource.data.meta.next_cursor)} prefetch={false}>Next listings →</Link>}</nav>
      </>}
    </section></PublicShell>;
}
export default function PublicBrowse({ kind = "residential" }: { kind?: DiscoveryKind }) {
  const search = useSearchParams();
  let query: string;
  try { query = (kind === "shop" ? shopSearch : browseSearch)(new URLSearchParams(search.toString())).toString(); }
  catch { return <PublicShell><h1>{kind === "shop" ? "Find a published shop" : "Find a published stay"}</h1><PublicStatus invalid kind={kind}/></PublicShell>; }
  return <Results query={query} kind={kind}/>;
}
