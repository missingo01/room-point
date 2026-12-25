#Requires -Version 7.4
[CmdletBinding()]
param(
  [ValidateSet('config', 'local', 'hosted')][string]$Mode = 'config',
  [ValidateSet('all', 'staging', 'production')][string]$HostedTarget = 'all'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$config = Get-Content (Join-Path $root 'supabase/config.toml') -Raw
$example = Get-Content (Join-Path $root '.env.example') -Raw
$projects = [ordered]@{
  Local = 'http://127.0.0.1:54321'
  Staging = 'https://ggoqxphkqmivoikxolgt.supabase.co'
  Production = 'https://xlixjbcuvlpkdjdysqaw.supabase.co'
}

foreach ($setting in 'project_id = "room-point"', 'port = 54321', 'port = 54322', 'port = 54323', 'port = 54324') {
  if (-not $config.Contains($setting)) { throw "Local Supabase setting missing: $setting" }
}
foreach ($origin in $projects.Values) {
  if (-not $example.Contains($origin)) { throw "Expected origin missing from .env.example: $origin" }
}
Write-Output 'Repository configuration checks passed.'
if ($Mode -eq 'config') { return }

function Get-Probe($Url, $Headers = @{}, $Method = 'Get') {
  try {
    $response = Invoke-WebRequest -Uri $Url -Method $Method -Headers $Headers -SkipHttpErrorCheck -TimeoutSec 15 -MaximumRedirection 0
    return @{ Status = [int]$response.StatusCode; Body = $response.Content; Headers = $response.Headers }
  } catch {
    return @{ Status = 'unreachable'; Body = '' }
  }
}

$complete = $true
$names = switch ($Mode) {
  'local' { 'Local' }
  'hosted' { 'Staging', 'Production' | Where-Object { $HostedTarget -eq 'all' -or $_ -eq $HostedTarget } }
}
$frontendOrigins = @{ Staging = 'http://localhost:3001'; Production = 'https://missingo01.github.io' }
foreach ($name in $names) {
  $origin = $projects[$name]
  $key = [Environment]::GetEnvironmentVariable("ROOM_POINT_$($name.ToUpperInvariant())_HEALTH_KEY")
  $headers = @{}
  if ($key) {
    $headers.apikey = $key
    # The local function gateway can require the disposable anon JWT.
    if ($name -eq 'Local') { $headers.Authorization = "Bearer $key" }
  }
  $auth = Get-Probe "$origin/auth/v1/health" $headers
  $api = Get-Probe "$origin/functions/v1/api/v1/health" $headers
  $payload = $api.Body | ConvertFrom-Json -ErrorAction SilentlyContinue
  $authLabel = if ($auth.Status -eq 401 -and -not $key) { '401 (gateway reached; Auth health unverified)' } else { $auth.Status }
  $apiOk = $api.Status -eq 200 -and $payload.data.status -eq 'ok' -and $payload.data.service -eq 'room-point-api'
  Write-Output "$name Auth: $authLabel; Room Point API: $($api.Status) (expected payload: $apiOk)"
  if ($auth.Status -ne 200 -or -not $apiOk) { $complete = $false }

  if ($Mode -eq 'hosted') {
    $apiBase = "$origin/functions/v1/api/v1"
    $settingsResponse = Get-Probe "$origin/auth/v1/settings" $headers
    $settings = $settingsResponse.Body | ConvertFrom-Json -ErrorAction SilentlyContinue
    $signInDisabled = $settingsResponse.Status -eq 200 -and $settings.disable_signup -eq $true -and
      $settings.external.email -eq $false -and $settings.external.google -eq $false
    $listings = Get-Probe "$apiBase/listings" $headers
    $listingPayload = $listings.Body | ConvertFrom-Json -ErrorAction SilentlyContinue
    $listingsEmpty = $listings.Status -eq 200 -and $listingPayload.data -is [array] -and $listingPayload.data.Count -eq 0
    $protected = Get-Probe "$apiBase/me/enquiries" $headers
    $protectedPayload = $protected.Body | ConvertFrom-Json -ErrorAction SilentlyContinue
    $authEnforced = $protected.Status -eq 401 -and $protectedPayload.error.code -eq 'AUTHENTICATION_REQUIRED'

    $preflightHeaders = @{ Origin = $frontendOrigins[$name]; 'Access-Control-Request-Method' = 'GET'; 'Access-Control-Request-Headers' = 'apikey' }
    $preflight = Get-Probe "$apiBase/listings" $preflightHeaders 'Options'
    $preflightHeaders.Origin = 'https://room-point-origin-check.invalid'
    $unlisted = Get-Probe "$apiBase/listings" $preflightHeaders 'Options'
    $corsOk = $preflight.Status -eq 204 -and @($preflight.Headers['Access-Control-Allow-Origin']) -contains $frontendOrigins[$name] -and
      $unlisted.Status -eq 204 -and -not $unlisted.Headers.ContainsKey('Access-Control-Allow-Origin')
    Write-Output "$name sign-in disabled: $signInDisabled; public listings empty: $listingsEmpty; protected route denied: $authEnforced; CORS: $corsOk"
    if (-not ($signInDisabled -and $listingsEmpty -and $authEnforced -and $corsOk)) { $complete = $false }
  }
}
if (-not $complete) { throw 'One or more live Auth or Room Point API health checks are incomplete.' }
