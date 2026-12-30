"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { backendMode } from "../../../../src/lib/backend/config";
import PublicListingDetail from "../../../../src/features/media/public-listing-detail";
import { PublicShell, PublicStatus } from "../../../../src/features/discovery/public-components";

function ShopReference() {
  const params = useSearchParams(), id = params.get("id") || "";
  if (backendMode === "mock") return <PublicShell><h1>Shop details are in demo mode</h1><p>Demo shop listings are fictional. Account access opens at launch.</p><Link href="/shops/">Browse demo shops</Link></PublicShell>;
  if (params.getAll("id").length !== 1 || !id.trim() || [...params.keys()].some(key => key !== "id")) return <PublicShell><h1>Shop reference invalid</h1><PublicStatus invalid kind="shop"/></PublicShell>;
  return <PublicListingDetail slug={id} expectedKind="shop"/>;
}
export default function ShopViewPage() {
  return <Suspense fallback={<PublicShell><PublicStatus loading kind="shop"/></PublicShell>}><ShopReference/></Suspense>;
}
