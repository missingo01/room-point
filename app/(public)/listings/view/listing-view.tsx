"use client";
/* eslint-disable react-hooks/set-state-in-effect -- Hydrate the owner-submitted demo listing from browser storage after mount. */

import Image from "../../../../src/features/media/listing-image";
import PublicListingDetail from "../../../../src/features/media/public-listing-detail";
import { backendMode } from "../../../../src/lib/backend/config";
import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "../[slug]/detail.module.css";
import { ReportListing } from "../../../(student)/student/student-workflows";
import EnquiryComposer from "../../../(student)/student/enquiry-composer";

type OwnerListing = {
  id: string; title: string; type: string; locality: string; city: string;
  rent: string; deposit: string; occupancy: string; bedrooms: string; meals: string;
  furnishing: string; amenities: string; rules: string; availability: string;
  description: string; photo: string; status: string; photos?: string[];
  revisionPending?: boolean; publishedSnapshot?: OwnerListing;
};

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const assetPath = (path: string) => path.startsWith("/") ? basePath + path : path;
const money = (value: string) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value) || 0);

const publicSeedListings: Record<string, OwnerListing> = {
  "rmx-101": { id:"rmx-101", title:"Sunrise Girls PG", type:"PG", locality:"Shastri Nagar", city:"Meerut", rent:"6500", deposit:"3000", occupancy:"Single / shared", bedrooms:"Shared accommodation", meals:"Meals included", furnishing:"Fully furnished", amenities:"Wi-Fi, Study desk, Wardrobe, Laundry access", rules:"Girls-only accommodation; Keep shared spaces clean; Follow quiet hours", availability:"Available now", description:"A comfortable PG-style stay concept with furnished essentials and shared-living spaces.", photo:"/images/room-pg-photo.jpg", status:"Published" },
  "rmx-102": { id:"rmx-102", title:"Bright private room", type:"Private room", locality:"Pallavpuram", city:"Meerut", rent:"4800", deposit:"2500", occupancy:"1 person", bedrooms:"1 private room", meals:"Meals not included", furnishing:"Semi-furnished", amenities:"Attached balcony, Wi-Fi, Natural light", rules:"No smoking indoors; Keep noise considerate", availability:"Available from 1 Jan", description:"A bright private-room concept with a simple layout and space to study.", photo:"/images/room-private-photo.jpg", status:"Published" },
  "rmx-103": { id:"rmx-103", title:"2 BHK near campus", type:"Whole apartment", locality:"Modipuram", city:"Meerut", rent:"10500", deposit:"10000", occupancy:"Up to 4 residents", bedrooms:"2 bedrooms", meals:"Meals not included", furnishing:"Unfurnished", amenities:"2 bedrooms, Living area, Parking, Kitchen", rules:"Residential use only; Building rules apply", availability:"Available now", description:"A whole-apartment sample with two bedrooms and a shared living area.", photo:"/images/room-apartment-photo.jpg", status:"Published" },
  "rmx-107": { id:"rmx-107", title:"Green View PG", type:"PG", locality:"Modipuram", city:"Meerut", rent:"5900", deposit:"2500", occupancy:"Single / shared", bedrooms:"Shared accommodation", meals:"Meals available", furnishing:"Fully furnished", amenities:"Wi-Fi, Laundry area, Wardrobe", rules:"Follow house timings; Keep shared spaces clean", availability:"Available from 3 Jan", description:"A compact PG-style stay sample with furnished essentials.", photo:"/images/room-pg-photo.jpg", status:"Published" },
};

export default function ListingView({ id }: { id: string }) {
  return backendMode === "mock" ? <DemoListingView id={id} /> : <PublicListingDetail slug={id} />;
}

function DemoListingView({ id }: { id: string }) {
  const [listing, setListing] = useState<OwnerListing | null>(null);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem("roommx-owner-prototype-v1") || "{}");
      const found = Array.isArray(data.listings) ? data.listings.find((item: OwnerListing) => item.id === id) : undefined;
      const visible = found ? (found.status === "Published" && found.type !== "Shop" ? (found.revisionPending && found.publishedSnapshot ? found.publishedSnapshot : found) : null) : publicSeedListings[id] || null;
      setListing(visible);
    } catch {
      setListing(null);
    }
  }, [id]);

  if (!listing) return <main className={styles.page}><header className={styles.header}><Link className={styles.brand} href="/">room<span className={styles.brandAccent}>mx</span></Link><Link className={styles.signIn} href="/listings">Explore stays</Link></header><section className={styles.content}><h1>Listing unavailable</h1><p className={styles.description}>This owner-submitted listing is not published in the current browser demo, or its record is unavailable.</p><Link href="/listings">Back to explore stays →</Link></section></main>;

  const returnTo = basePath + "/listings/view?id=" + encodeURIComponent(listing.id);
  const amenities = (listing.amenities || "").split(",").map((item) => item.trim()).filter(Boolean);
  const rules = (listing.rules || "").split(/[;,]/).map((item) => item.trim()).filter(Boolean);
  const photos = listing.photos?.length ? listing.photos : [listing.photo];

  return <main className={styles.page}>
    <header className={styles.header}>
      <Link className={styles.brand} href="/"><span className={styles.brandMark}>r.</span><span>room<span className={styles.brandAccent}>mx</span></span></Link>
      <nav className={styles.nav}><Link href="/listings">Rooms for rent</Link><Link href="/shops">Shops for rent</Link><Link href="/about">About</Link></nav>
      <Link className={styles.signIn} href="/account">Account ↗</Link>
    </header>
    <div className={styles.breadcrumb}><Link href="/">Home</Link><span>/</span><Link href="/listings">Explore stays</Link><span>/</span><span>{listing.title}</span></div>
    <section className={styles.content}>
      <div className={styles.heading}><div><p className={styles.kicker}>OWNER SUBMISSION · {listing.type.toUpperCase()}</p><h1>{listing.title}</h1><p className={styles.locality}>⌖ {listing.locality}, {listing.city}</p></div><span className={styles.demoBadge}>Demo publication</span></div>
      <div className={styles.gallery}>
        <div className={styles.heroImage}><Image src={assetPath(photos[0] || "/images/room-pg-photo.jpg")} alt={listing.title + " property photograph"} fill sizes="(max-width: 800px) 100vw, 80vw" unoptimized /></div>
        <div className={styles.thumbs}>{photos.slice(1, 4).map((photo, index) => <div className={styles.thumb} key={index}><Image src={assetPath(photo)} alt={listing.title + " photograph " + (index + 2)} fill sizes="120px" unoptimized /></div>)}</div>
      </div>
      <div className={styles.layout}>
        <div className={styles.mainColumn}>
          <section className={styles.panel}><p className={styles.kicker}>THE SPACE</p><h2>About this stay</h2><p className={styles.description}>{listing.description}</p><div className={styles.facts}><div><small>Accommodation</small><strong>{listing.type}</strong></div><div><small>Occupancy / area</small><strong>{listing.occupancy || "Not specified"}</strong></div><div><small>Bedrooms / frontage</small><strong>{listing.bedrooms || "Not specified"}</strong></div><div><small>Furnishing</small><strong>{listing.furnishing || "Not specified"}</strong></div><div><small>Meals</small><strong>{listing.meals || "Not specified"}</strong></div><div><small>Availability</small><strong>{listing.availability || "Not specified"}</strong></div></div></section>
          <section className={styles.panel}><p className={styles.kicker}>WHAT&apos;S INCLUDED</p><h2>Amenities</h2>{amenities.length ? <ul className={styles.pills}>{amenities.map(item => <li key={item}>{item}</li>)}</ul> : <p className={styles.description}>Not specified.</p>}</section>
          <section className={styles.panel}><p className={styles.kicker}>GOOD TO KNOW</p><h2>Property rules</h2>{rules.length ? <ul className={styles.rules}>{rules.map(item => <li key={item}>{item}</li>)}</ul> : <p className={styles.description}>Not specified.</p>}</section>
        </div>
        <aside className={styles.aside}><div className={styles.priceCard}><p className={styles.kicker}>MONTHLY RENT</p><strong className={styles.rent}>{money(listing.rent)}</strong><span className={styles.perMonth}>per month</span><div className={styles.deposit}><span>Security deposit</span><strong>{money(listing.deposit)}</strong></div><p className={styles.priceNote}>Confirm all charges and terms with the property operator before making a decision.</p><EnquiryComposer listingId={listing.id} title={listing.title} returnTo={returnTo} /><div className={styles.reportAction}><ReportListing listingId={listing.id} title={listing.title} returnTo={returnTo} /></div></div><div className={styles.privacy}><strong>Privacy by design</strong><p>Exact home addresses and personal contact details are not displayed.</p></div></aside>
      </div>
      <p className={styles.disclaimer}>Prototype preview · This owner-submitted listing is synthetic demonstration content. Approval in this browser does not verify ownership or availability. No booking or payment is available.</p>
    </section>
    <footer className={styles.footer}><Link href="/">room<span>mx</span></Link><nav><Link href="/about">About</Link><Link href="/contact">Contact / support</Link><Link href="/listings">Explore stays</Link></nav><span>© Roommx · Prototype</span></footer>
  </main>;
}
