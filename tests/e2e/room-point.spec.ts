import { test, expect, type Page } from "@playwright/test";

const routes = [
  "/", "/listings", "/listings/sunrise-girls-pg-shastri-nagar",
  "/listings/bright-private-room-pallavpuram", "/listings/two-bedroom-flat-modipuram", "/listings/view?id=rmx-103",
  "/shops", "/about", "/contact", "/privacy", "/terms", "/account", "/sign-in", "/sign-in?role=seller",
  "/register/student", "/register/owner", "/forgot-password", "/reset-password",
  "/student", "/student/enquiries", "/student/enquiries/view?id=enq-201", "/student/reports",
  "/owner", "/owner/listings", "/owner/listings/new", "/owner/listings/new?type=Shop",
  "/owner/listings/preview?id=rmx-101", "/owner/enquiries",
  "/owner/enquiries/view?id=enq-201", "/moderation", "/moderation/listings",
  "/moderation/listings/review?id=rmx-103", "/moderation/reports",
  "/moderation/reports/review?id=rep-301", "/moderation/audit", "/admin/sign-in", "/admin",
];

for (const route of routes) {
  test(`route renders without a client exception: ${route}`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("main").first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
}

test("residential browse only exposes approved listings and category filters work", async ({ page }) => {
  await page.goto("/listings?category=Apartment");
  await expect(page.getByRole("heading", { name: "2 BHK near campus" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sunrise Girls PG" })).toHaveCount(0);
  await page.goto("/listings?category=Room");
  await expect(page.getByRole("heading", { name: "Bright private room" })).toBeVisible();
  await page.getByRole("link", { name: /view details/i }).click();
  await expect(page.getByRole("heading", { name: "Bright private room" })).toBeVisible();
});

test("admin preview does not expose the legacy browser-local administration store", async ({ page }) => {
  await page.goto("/admin/sign-in");
  await expect(page.getByText("Admin access is intentionally unavailable")).toBeVisible();
  await expect(page.getByRole("button", { name: /open admin demo/i })).toHaveCount(0);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Admin preview", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Synthetic data only", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save website settings", exact: true })).toHaveCount(0);
});

test("account previews and callback keep real Auth network calls disabled", async ({ page }) => {
  const authRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.includes("/auth/v1/")) authRequests.push(request.method());
  });
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill("preview@example.test");
  await page.getByLabel("Password", { exact: true }).fill("synthetic-preview-password");
  await page.getByRole("button", { name: "Continue", exact: false }).first().click();
  await expect(page.getByRole("status")).toContainText("Mock mode is active");
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill("preview@example.test");
  await page.getByRole("button", { name: /Send reset instructions/ }).click();
  await expect(page.getByRole("status")).toContainText("Mock mode is active");
  await page.goto("/auth/callback?code=synthetic-unused-code");
  await expect(page.getByRole("heading", { name: "Account access opens at launch" })).toBeVisible();
  expect(authRequests).toEqual([]);
});

async function createListing(page: Page, type: "PG" | "Shop", title: string) {
  await page.goto(type === "Shop" ? "/owner/listings/new?type=Shop" : "/owner/listings/new");
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByLabel("Locality / neighbourhood").fill("Playwright Locality");
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByLabel("Monthly rent (₹)").fill(type === "Shop" ? "18000" : "7200");
  await page.getByLabel("Security deposit (₹)").fill(type === "Shop" ? "36000" : "7200");
  await page.getByRole("button", { name: "Continue →" }).click();
  if (type === "Shop") {
    await page.getByLabel("Usable area").fill("350 sq. ft.");
    await page.getByLabel("Frontage / floor").fill("12 ft frontage · Ground floor");
  } else {
    await page.getByLabel("Occupancy").fill("2 students");
    await page.getByLabel("Bedroom details").fill("2 beds");
  }
  for (let step = 0; step < 4; step += 1) {
    await page.getByRole("button", { name: "Continue →" }).click();
  }
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByLabel("Property title").fill(title);
  await page.getByLabel("Description").fill("Synthetic listing created by the automated prototype acceptance test.");
  await page.getByRole("button", { name: "Submit for moderation" }).click();
  await expect(page.getByText(/Submitted to the mock moderation queue/)).toBeVisible();
  return page.evaluate((listingTitle) => {
    const store = JSON.parse(localStorage.getItem("roommx-owner-prototype-v1") || "{}");
    return store.listings?.find((item: { title: string }) => item.title === listingTitle)?.id as string | undefined;
  }, title);
}

async function approveListing(page: Page, id: string, title: string) {
  await page.goto("/moderation/listings/review?id=" + encodeURIComponent(id));
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Approve listing" }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await expect(page.getByText(/Mock decision recorded locally: Published/)).toBeVisible();
}

test("owner listing → moderation → public discovery → student enquiry → owner reply", async ({ page }) => {
  const listingId = await createListing(page, "PG", "Playwright Test PG");
  expect(listingId).toBeTruthy();
  await approveListing(page, listingId!, "Playwright Test PG");

  await page.goto("/listings?category=PG");
  const listingCard = page.locator("article").filter({ hasText: "Playwright Test PG" });
  await expect(listingCard).toBeVisible();
  await listingCard.getByRole("link", { name: /view details/i }).click();
  await expect(page.getByRole("heading", { name: "Playwright Test PG" })).toBeVisible();

  await page.getByRole("link", { name: /sign in to enquire/i }).click();
  await page.getByRole("button", { name: "Continue as demo account" }).click();
  await expect(page.getByLabel("Your message")).toBeVisible();
  await page.getByLabel("Your message").fill("Is this PG available from next month?");
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByText("Message sent in the demo.")).toBeVisible();

  const enquiryId = await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem("roommx-student-prototype-v1") || "{}");
    return store.enquiries?.at(-1)?.id as string | undefined;
  });
  expect(enquiryId).toBeTruthy();

  await page.goto("/owner/enquiries");
  await page.getByText("Demo Student", { exact: true }).click();
  await expect(page.getByPlaceholder(/write a clear response/i)).toBeVisible();
  await page.getByPlaceholder(/write a clear response/i).fill("Yes, the sample room is available from next month.");
  await page.getByRole("button", { name: "Send response" }).click();
  await expect(page.getByText("Mock response saved locally.")).toBeVisible();

  await page.goto("/student/enquiries/view?id=" + encodeURIComponent(enquiryId!));
  await expect(page.getByText("Yes, the sample room is available from next month.")).toBeVisible();
  await expect(page.getByText("Replied", { exact: true })).toBeVisible();
});

test("shop listings stay separate from residential discovery", async ({ page }) => {
  const listingId = await createListing(page, "Shop", "Playwright Test Shop");
  expect(listingId).toBeTruthy();
  await approveListing(page, listingId!, "Playwright Test Shop");
  await page.goto("/shops");
  await expect(page.getByRole("heading", { name: "Playwright Test Shop" })).toBeVisible();
  await page.goto("/listings");
  await expect(page.getByRole("heading", { name: "Playwright Test Shop" })).toHaveCount(0);
});

test("student reports enter the moderator queue and can be resolved", async ({ page }) => {
  await page.goto("/listings/two-bedroom-flat-modipuram");
  await page.getByRole("link", { name: /sign in to report this listing/i }).click();
  await page.getByRole("button", { name: "Continue as demo account" }).click();
  await page.getByRole("button", { name: "Report this listing" }).click();
  await page.getByLabel("Optional explanation").fill("Automated sample report for acceptance testing.");
  await page.getByRole("button", { name: "Submit private report" }).click();
  await expect(page.getByText("Thank you for reporting this listing.")).toBeVisible();

  const reportId = await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem("roommx-moderation-prototype-v1") || "{}");
    return store.reports?.[0]?.id as string | undefined;
  });
  expect(reportId).toBeTruthy();
  await page.goto("/moderation/reports/review?id=" + encodeURIComponent(reportId!));
  await page.getByLabel("Resolution reason").fill("Reviewed the synthetic report and verified the demo content.");
  await page.getByRole("button", { name: "Review and resolve report" }).click();
  await page.getByRole("button", { name: "Confirm resolution" }).click();
  await expect(page.getByText("This report has already been resolved. The record is read-only.")).toBeVisible();
});

test("core public pages fit a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of ["/", "/listings", "/shops", "/about", "/contact"]) {
    await page.goto(route);
    const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(hasHorizontalOverflow, `horizontal overflow on ${route}`).toBe(false);
  }
});

test("a published listing revision stays live on its old version until approved", async ({ page }) => {
  const listingId = await createListing(page, "PG", "Revision Original PG");
  expect(listingId).toBeTruthy();
  await approveListing(page, listingId!, "Revision Original PG");

  await page.goto("/owner/listings/new?edit=" + encodeURIComponent(listingId!));
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByLabel("Monthly rent (₹)").fill("8600");
  await page.getByLabel("Security deposit (₹)").fill("8600");
  await page.getByRole("button", { name: "Continue →" }).click();
  for (let step = 0; step < 4; step += 1) {
    await page.getByRole("button", { name: "Continue →" }).click();
  }
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByLabel("Property title").fill("Revision Approved PG");
  await page.getByLabel("Description").fill("Updated synthetic details awaiting moderation.");
  await page.getByRole("button", { name: "Submit for moderation" }).click();
  await expect(page.getByText(/Revision queued for mock moderation/)).toBeVisible();

  await page.goto("/listings?category=PG");
  await expect(page.getByRole("heading", { name: "Revision Original PG" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Revision Approved PG" })).toHaveCount(0);

  await approveListing(page, listingId!, "Revision Approved PG");
  await page.goto("/listings?category=PG");
  await expect(page.getByRole("heading", { name: "Revision Approved PG" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Revision Original PG" })).toHaveCount(0);
});

test("a rejected revision keeps the previous approved listing visible", async ({ page }) => {
  const listingId = await createListing(page, "PG", "Revision Reject Original");
  expect(listingId).toBeTruthy();
  await approveListing(page, listingId!, "Revision Reject Original");

  await page.goto("/owner/listings/new?edit=" + encodeURIComponent(listingId!));
  for (let step = 0; step < 2; step += 1) {
    await page.getByRole("button", { name: "Continue →" }).click();
  }
  await page.getByLabel("Monthly rent (₹)").fill("9900");
  await page.getByLabel("Security deposit (₹)").fill("9900");
  await page.getByRole("button", { name: "Continue →" }).click();
  for (let step = 0; step < 4; step += 1) {
    await page.getByRole("button", { name: "Continue →" }).click();
  }
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByLabel("Property title").fill("Revision Reject Draft");
  await page.getByLabel("Description").fill("A proposed revision that will be rejected.");
  await page.getByRole("button", { name: "Submit for moderation" }).click();
  await expect(page.getByText(/Revision queued for mock moderation/)).toBeVisible();

  await page.goto("/moderation/listings/review?id=" + encodeURIComponent(listingId!));
  await page.getByRole("button", { name: "Reject with reason" }).click();
  await page.getByLabel("Reason").fill("The proposed rent and description need correction.");
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await expect(page.getByText(/Revision rejected.*previous published version remains live/)).toBeVisible();

  await page.goto("/listings?category=PG");
  await expect(page.getByRole("heading", { name: "Revision Reject Original" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Revision Reject Draft" })).toHaveCount(0);
});

test("paused listings must be resubmitted for review before becoming public again", async ({ page }) => {
  const listingId = await createListing(page, "PG", "Pause Review PG");
  expect(listingId).toBeTruthy();
  await approveListing(page, listingId!, "Pause Review PG");

  await page.goto("/owner/listings");
  const row = page.locator("article").filter({ hasText: "Pause Review PG" });
  await row.getByRole("button", { name: "Pause" }).click();
  await expect(row.getByText("Paused", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Request review" }).click();
  await expect(row.getByText("Pending review", { exact: true })).toBeVisible();

  await approveListing(page, listingId!, "Pause Review PG");
  await page.goto("/listings?category=PG");
  await expect(page.getByRole("heading", { name: "Pause Review PG" })).toBeVisible();
});
