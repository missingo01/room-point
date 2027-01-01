import { test, expect } from "@playwright/test";

test("no-login admin preview cannot make backend requests or persist privileges", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", request => { if (/\.supabase\.co\/(?:auth|rest|functions)\//.test(request.url())) requests.push(request.method()); });
  await page.addInitScript(() => localStorage.setItem("roommx-admin-config-v1", JSON.stringify({siteName:"Forged stored authority",maintenance:true,role:"admin"})));
  await page.goto("/admin");
  await expect(page.getByRole("heading",{name:"Admin preview",exact:true})).toBeVisible();
  await expect(page.getByText("Forged stored authority",{exact:true})).toHaveCount(0);
  await page.getByRole("article",{name:"Synthetic owner A",exact:true}).getByRole("button",{name:"Simulate suspension",exact:true}).click();
  await expect(page.getByRole("article",{name:"Synthetic owner A",exact:true})).toContainText("Simulated: suspended");
  await page.getByRole("article",{name:"Synthetic studio listing",exact:true}).getByRole("button",{name:"Simulate approval",exact:true}).click();
  await expect(page.getByRole("article",{name:"Synthetic studio listing",exact:true})).toContainText("Simulated: approved");
  await page.getByRole("button",{name:"Simulate maintenance on",exact:true}).click();
  await expect(page.getByRole("button",{name:"Simulate maintenance off",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Change staff roles (unavailable)",exact:true})).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("article",{name:"Synthetic owner A",exact:true})).toContainText("Simulated: active");
  await expect(page.getByRole("article",{name:"Synthetic studio listing",exact:true})).toContainText("Simulated: pending");
  await expect(page.getByRole("button",{name:"Simulate maintenance on",exact:true})).toBeVisible();
  expect(requests).toEqual([]);
});

test("explicit admin preview is usable on mobile and resets sample decisions",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/admin/preview");
  await expect(page.getByRole("heading",{name:"Synthetic data only",exact:true})).toBeVisible();
  await page.getByLabel("Pending samples only",{exact:true}).check();
  await page.getByRole("article",{name:"Synthetic studio listing",exact:true}).getByRole("button",{name:"Simulate rejection",exact:true}).click();
  await expect(page.getByRole("article",{name:"Synthetic studio listing",exact:true})).toHaveCount(0);
  await page.getByRole("button",{name:"Reset preview",exact:true}).click();
  await expect(page.getByRole("article",{name:"Synthetic studio listing",exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
