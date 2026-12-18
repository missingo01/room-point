import { Suspense } from "react";
import { ListingEditor } from "../../../owner-workflows";
const ids=["rmx-101","rmx-102","rmx-103","rmx-104","rmx-105","rmx-106","rmx-107","rmx-108"];
export function generateStaticParams(){return ids.map(id=>({id}));}
export default async function EditListingPage({params}:{params:Promise<{id:string}>}){const {id}=await params;return <Suspense fallback={<main>Loading listing editor…</main>}><ListingEditor id={id}/></Suspense>;}
