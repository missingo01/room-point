import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

const backendNames = [
  "DATABASE_URL", "TEST_DATABASE_URL", "SUPABASE_DB_URL", "SUPABASE_DB_PASSWORD",
  "SUPABASE_ACCESS_TOKEN", "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SECRET_KEYS", "SUPABASE_PUBLISHABLE_KEYS",
  "SUPABASE_JWT_SECRET", "JWT_SECRET", "SUPABASE_JWKS",
  "CORS_ALLOWED_ORIGINS", "SUPABASE_PRIVATE_PHOTO_BUCKET",
  "RETENTION_CRON_SECRET", "PHOTO_MAX_FILES_PER_REVISION", "PHOTO_MAX_FILE_SIZE_BYTES",
  "SMTP_USER", "SMTP_PASSWORD", "SMTP_PASS", "EMAIL_PROVIDER_API_KEY",
  "GOOGLE_CLIENT_SECRET", "SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET",
  "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_SESSION_TOKEN",
  "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "RATE_LIMIT_STORE_URL",
  "SB_REGION", "SB_EXECUTION_ID", "DENO_DEPLOYMENT_ID",
];

// SUPABASE_URL has an explicitly public counterpart in the frontend contract.
const backendName = new RegExp(`\\b(?:NEXT_PUBLIC_)?(?:${backendNames.join("|")})\\b|\\bSUPABASE_URL\\b`);
const credentialPatterns = [
  [/\bsb_secret_[A-Za-z0-9_-]{16,}/, "Supabase secret API key"],
  [/\bsbp_[a-f0-9]{20,}/i, "Supabase personal access token"],
  [/\bpostgres(?:ql)?:\/\/[^\s"'<>]+/i, "PostgreSQL connection URI"],
];

function detectsServiceRoleJwt(content) {
  for (const [, payload] of content.matchAll(/\beyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)) {
    try {
      const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
      if (claims?.role === "service_role") return true;
    } catch {
      // A JWT-shaped string without valid JSON claims is not a service-role credential.
    }
  }
  return false;
}

const root = resolve(process.argv[2] ?? "out");

try {
  if (!lstatSync(root).isDirectory() || !lstatSync(resolve(root, "index.html")).isFile()) {
    throw new Error("expected a Pages export directory with an index.html file");
  }

  const files = [];
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    if (!entry.isFile()) throw new Error("the Pages export contains a link or special file");
    files.push(resolve(entry.parentPath, entry.name));
  }
  if (!files.some((file) => relative(root, file).startsWith(`_next${sep}static${sep}`) && file.endsWith(".js"))) {
    throw new Error("expected JavaScript under _next/static in the Pages export");
  }

  let flaggedFiles = 0;
  for (const file of files) {
    const content = readFileSync(file, "utf8");
    const nameMatch = content.match(backendName);
    const credentialMatch = credentialPatterns.find(([pattern]) => pattern.test(content));
    const reason = nameMatch?.[0] ?? credentialMatch?.[1] ??
      (detectsServiceRoleJwt(content) ? "Supabase service-role JWT" : null);

    if (reason) {
      flaggedFiles++;
      console.error(`${relative(root, file)}: prohibited ${reason}`);
    }
  }

  if (flaggedFiles) {
    throw new Error(`found prohibited content in ${flaggedFiles} file(s)`);
  }
  console.log(`Pages environment check passed across ${files.length} files.`);
} catch (error) {
  console.error(`Pages environment check failed: ${error.message}`);
  process.exitCode = 1;
}
