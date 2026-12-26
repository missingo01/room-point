import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test, expect, type Page } from "@playwright/test";
import ts from "typescript";
import type { createStaticSessionOptions } from "../../src/features/auth/session";

type SessionFactory = typeof createStaticSessionOptions;
declare global {
  interface Window {
    __sessionFactory: SessionFactory;
    __sessionStore: ReturnType<SessionFactory>;
  }
}

// Exercise the actual adapter in Chromium without adding an enabled Auth route
// or account test hooks to the application/Pages artifact.
const moduleSource = ts.transpileModule(
  readFileSync(resolve("src/features/auth/session.ts"), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText + "\nwindow.__sessionFactory = createStaticSessionOptions;";

async function loadAdapter(page: Page) {
  await page.addScriptTag({ type: "module", content: moduleSource });
}

test("browser sessions lose tokens on reload, retain only PKCE and stay separate between tabs", async ({ page, context }) => {
  await page.goto("/sign-in");
  await loadAdapter(page);
  const firstKey = await page.evaluate(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("Persistent Auth storage is forbidden"); } });
    const store = window.__sessionFactory({
      appUrl: location.origin + "/room-point", supabaseUrl: "https://synthetic.example.test", enabled: true,
    });
    window.__sessionStore = store;
    const key = store.auth.storageKey!;
    store.auth.storage!.setItem(key, '{"access_token":"synthetic-browser-access","refresh_token":"synthetic-browser-refresh"}');
    store.auth.storage!.setItem(key + "-code-verifier", JSON.stringify("a".repeat(56)));
    return key;
  });
  const other = await context.newPage();
  await other.goto("/sign-in");
  await loadAdapter(other);
  const otherState = await other.evaluate(async () => {
    const store = window.__sessionFactory({
      appUrl: location.origin + "/room-point", supabaseUrl: "https://synthetic.example.test", enabled: true,
    });
    const key = store.auth.storageKey!;
    return { key, token: await store.auth.storage!.getItem(key), verifier: await store.auth.storage!.getItem(key + "-code-verifier") };
  });
  expect(otherState.key).not.toBe(firstKey);
  expect(otherState.token).toBeNull();
  expect(otherState.verifier).toBeNull();
  await page.goto("/auth/callback?code=synthetic-session-check");
  await loadAdapter(page);
  const reloaded = await page.evaluate(async () => {
    const store = window.__sessionFactory({
      appUrl: location.origin + "/room-point", supabaseUrl: "https://synthetic.example.test", enabled: true,
    });
    const key = store.auth.storageKey!;
    return {
      key, token: await store.auth.storage!.getItem(key), verifier: await store.auth.storage!.getItem(key + "-code-verifier"),
      disk: JSON.stringify({ ...sessionStorage }),
    };
  });
  expect(reloaded.key).not.toBe(firstKey);
  expect(reloaded.token).toBeNull();
  expect(reloaded.verifier).toBe(JSON.stringify("a".repeat(56)));
  expect(reloaded.disk).not.toMatch(/synthetic-browser-access|synthetic-browser-refresh|access_token|refresh_token/);
  await other.close();
});

test("browser privacy restrictions reject account links and leave disabled Auth inert", async ({ page }) => {
  await page.goto("/sign-in");
  await loadAdapter(page);
  const result = await page.evaluate(() => {
    let reads = 0;
    Object.defineProperty(window, "sessionStorage", { get() { reads++; throw new DOMException("Denied", "SecurityError"); } });
    const settings = { appUrl: location.origin, supabaseUrl: "https://synthetic.example.test", enabled: false };
    const disabled = window.__sessionFactory(settings);
    disabled.auth.storage!.getItem(disabled.auth.storageKey! + "-code-verifier");
    const disabledReads = reads;
    const enabled = window.__sessionFactory({ ...settings, enabled: true });
    const key = enabled.auth.storageKey!;
    enabled.auth.storage!.setItem(key, "synthetic-memory-token");
    let message = "";
    try { enabled.auth.storage!.setItem(key + "-code-verifier", JSON.stringify("a".repeat(56))); }
    catch (error) { message = (error as Error).message; }
    return { disabledReads, message, token: enabled.auth.storage!.getItem(key) };
  });
  expect(result.disabledReads).toBe(0);
  expect(result.message).toContain("temporary browser storage");
  expect(result.token).toBe("synthetic-memory-token");
});
