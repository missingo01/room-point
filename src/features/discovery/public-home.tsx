"use client";

import Link from "next/link";
import { useCallback } from "react";
import { fetchPublicListingPage } from "../../lib/backend/listings";
import { usePublicResource } from "./use-public-resource";
import { PublicCards, PublicShell, PublicStatus } from "./public-components";
import styles from "./public-discovery.module.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
export default function PublicHome() {
  const load = useCallback((signal: AbortSignal) => fetchPublicListingPage(new URLSearchParams({ kind: "residential", limit: "3", sort: "recent" }), signal), []);
  const resource = usePublicResource("home-latest", load);
  return <PublicShell><section className={styles.banner}><h1>Find a place to live near campus.</h1><p className={styles.intro}>Explore currently published PGs, private rooms and apartments. Account access opens at launch.</p><Link href="/listings/">Explore all stays →</Link></section>
    <form className={styles.filters} action={basePath + "/listings/"} method="get" aria-label="Find a stay">
      <label>City<input name="city" maxLength={120} placeholder="Any city"/></label><label>Locality<input name="locality" maxLength={120} placeholder="Any locality"/></label>
      <label>Accommodation<select name="category"><option value="">Any residential stay</option><option value="pg">Paying guest</option><option value="private_room">Private room</option><option value="whole_apartment">Whole apartment</option></select></label>
      <label>Maximum monthly rent (₹)<input type="number" name="max_rent" min="0" max="10000000" step="1"/></label><div className={styles.actions}><button type="submit">Explore stays</button></div>
    </form>
    <section aria-label="Latest published stays" aria-busy={resource.status === "loading"}><h2>Latest published stays</h2>
      {resource.status === "loading" ? <PublicStatus loading/> : resource.status === "error" ? <PublicStatus retry={resource.retry}/> : resource.data.data.length ? <PublicCards listings={resource.data.data}/> : <p className={styles.status}>No published stays are available right now. Please check again later.</p>}
    </section><p className={styles.intro}>Looking for a commercial space? <Link href="/shops/">Explore shops separately →</Link></p>
  </PublicShell>;
}
