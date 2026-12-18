"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ListingReview } from "../../moderation-workflows";

function ReviewContent() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  return id ? <ListingReview id={id} /> : <main><h1>Listing reference missing</h1><Link href="/moderation/listings">Back to queue</Link></main>;
}

export default function DynamicListingReviewPage() {
  return <Suspense fallback={<main><p>Loading review…</p></main>}><ReviewContent /></Suspense>;
}
