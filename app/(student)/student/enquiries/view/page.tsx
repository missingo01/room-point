"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { StudentEnquiryDetail } from "../../student-workflows";

function EnquiryContent() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  return id ? <StudentEnquiryDetail id={id} /> : <main><h1>Enquiry reference missing</h1><Link href="/student/enquiries">Back to enquiries</Link></main>;
}

export default function DynamicStudentEnquiryPage() {
  return <Suspense fallback={<main><p>Loading enquiry…</p></main>}><EnquiryContent /></Suspense>;
}
