"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ListingView from "./listing-view";

function ListingViewContent() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  return id ? <ListingView id={id} /> : <main><h1>Listing reference missing</h1><Link href="/listings">Back to listings</Link></main>;
}

export default function OwnerListingViewPage() {
  return <Suspense fallback={<main><p>Loading listing…</p></main>}><ListingViewContent /></Suspense>;
}
