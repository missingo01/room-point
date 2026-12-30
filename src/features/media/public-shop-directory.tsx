"use client";

import { Suspense } from "react";
import PublicBrowse from "../discovery/public-browse";
import { PublicShell, PublicStatus } from "../discovery/public-components";

export default function PublicShopDirectory() {
  return <Suspense fallback={<PublicShell><PublicStatus loading kind="shop"/></PublicShell>}><PublicBrowse kind="shop"/></Suspense>;
}
