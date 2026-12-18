import { Suspense } from "react";
import { ReportReviewFromQuery } from "../../moderation-workflows";
export default function ReportReviewQueryPage(){return <Suspense fallback={<main>Loading report…</main>}><ReportReviewFromQuery/></Suspense>;}
