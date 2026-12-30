"use client";

import Link from "next/link";
import { useCallback } from "react";
import { fetchPublicListing } from "../../lib/backend/listings";
import { usePublicResource } from "../discovery/use-public-resource";
import { money, PublicShell, PublicStatus } from "../discovery/public-components";
import Gallery from "../../../app/(public)/listings/[slug]/gallery";
import styles from "../../../app/(public)/listings/[slug]/detail.module.css";

export default function PublicListingDetail({ slug }: { slug: string }) {
  const load = useCallback((signal: AbortSignal) => fetchPublicListing(slug, signal), [slug]);
  const resource = usePublicResource(slug, load);
  const listing = resource.status === "ready" ? resource.data : null;
  return <PublicShell>
      {listing ? <>
        <div className={styles.heading}><div><p className={styles.kicker}>{listing.kind === "shop" ? "COMMERCIAL SPACE" : "RESIDENTIAL LISTING"}</p><h1>{listing.title}</h1><p className={styles.locality}>{listing.locality}, {listing.city}</p></div></div>
        <Gallery key={listing.id} images={(listing.approved_photo_ids || []).slice(0, 5).map((mediaId, i) => ({ mediaId, alt: `${listing.title} photograph ${i + 1}` }))} />
        <div className={styles.layout}><section className={styles.panel}><h2>About this property</h2><p className={styles.description}>{listing.description}</p><h2>Amenities</h2><ul className={styles.pills}>{listing.amenities.map(item => <li key={item}>{item}</li>)}</ul>
          <h2>Property details</h2><p>{listing.occupancy}{listing.bedrooms ? " · " + listing.bedrooms : ""}</p><p>{listing.meals}</p><p>{listing.furnishing}</p>
          <p>{listing.availability === "available_now" ? "Available now" : "Available from " + (listing.available_from || "a date to be confirmed")}</p>
          {!!listing.house_rules?.length && <><h2>Property rules</h2><ul>{listing.house_rules.map(rule => <li key={rule}>{rule}</li>)}</ul></>}
        </section><aside className={styles.priceCard}><p>Monthly rent</p><strong className={styles.rent}>{money(listing.rent)}</strong><p>Deposit: {money(listing.deposit)}</p><p className={styles.priceNote}>Reviewed for publication. Confirm current availability and terms with the property operator. Account access opens at launch.</p></aside></div>
      </> : <><h1>Property details</h1><PublicStatus loading={resource.status === "loading"} notFound={resource.status === "error" && resource.error.kind === "not-found"} invalid={resource.status === "error" && resource.error.kind === "invalid"} retry={resource.retry}/></>}
      <Link href={listing?.kind === "shop" ? "/shops" : "/listings"}>Back to listings →</Link>
  </PublicShell>;
}
