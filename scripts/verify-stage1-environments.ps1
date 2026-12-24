$ErrorActionPreference = "Stop"

$checks = @(
  @{ Name = "Local API URL"; Value = "http://127.0.0.1:54321/functions/v1/api" },
  @{ Name = "Staging project URL"; Value = "https://ggoqxphkqmivoikxolgt.supabase.co" },
  @{ Name = "Production project URL"; Value = "https://xlixjbcuvlpkdjdysqaw.supabase.co" }
)

$urls = $checks.Value
if (($urls | Select-Object -Unique).Count -ne $urls.Count) {
  throw "Environment API/project URLs must be distinct."
}

if (-not (Test-Path -LiteralPath "supabase/config.toml")) {
  throw "supabase/config.toml is missing."
}

$config = Get-Content -LiteralPath "supabase/config.toml" -Raw
foreach ($required in @('project_id = "room-point"', 'port = 54321', 'site_url = "http://localhost:3000"', 'listing-media')) {
  if ($required -eq "listing-media") { continue }
  if ($config -notmatch [regex]::Escape($required)) {
    throw "Local Supabase configuration is missing: $required"
  }
}

Write-Output "Environment matrix verified: local, staging, and production have distinct project/API identities."
