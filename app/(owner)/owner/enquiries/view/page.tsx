"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EnquiryDetail } from "../../owner-workflows";

function EnquiryContent() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  return id ? <EnquiryDetail id={id} /> : <main><h1>Enquiry reference missing</h1><Link href="/owner/enquiries">Back to inbox</Link></main>;
}

export default function DynamicOwnerEnquiryPage() {
  return <Suspense fallback={<main><p>Loading enquiry…</p></main>}><EnquiryContent /></Suspense>;
}
