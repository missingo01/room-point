/** Hosted clients require publishable keys. Only disposable loopback stacks may
 * use the CLI's legacy anon JWT; service-role/secret keys are never accepted. */
export function browserPublicKey(key: string, projectUrl: string) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  try {
    const url = new URL(projectUrl);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return false;
    const claims = JSON.parse(atob(key.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
    return claims.role === "anon";
  } catch { return false; }
}
