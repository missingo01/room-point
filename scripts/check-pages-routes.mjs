import { existsSync } from "node:fs";

const routes = [
  "", "auth/callback/", "reset-password/", "listings/", "listings/view/", "shops/", "shops/view/",
  "moderation/listings/review/", "owner/enquiries/view/", "student/enquiries/view/",
  "admin/", "admin/sign-in/", "admin/preview/", "privacy/", "terms/",
  "account/", "owner/listings/", "owner/listings/new/", "owner/listings/preview/",
  "student/enquiries/", "student/reports/", "owner/enquiries/", "moderation/reports/",
  "moderation/reports/review/", "moderation/audit/",
];
const missing = routes.filter((route) => !existsSync(new URL(`../out/${route}index.html`, import.meta.url)));

if (missing.length) {
  console.error(`Missing static Pages routes: ${missing.map((route) => `/${route}`).join(", ")}`);
  process.exitCode = 1;
} else {
  console.log(`Verified ${routes.length} required static Pages routes.`);
}
