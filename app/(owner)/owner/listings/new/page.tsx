import { Suspense } from "react";
import { ListingEditor } from "../../owner-workflows";
export default function NewListingPage(){return <Suspense fallback={<main>Loading listing form…</main>}><ListingEditor/></Suspense>;}
