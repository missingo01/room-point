#Requires -Version 7.4
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = Split-Path -Parent $PSScriptRoot
$workspace = [IO.Directory]::CreateTempSubdirectory('room-point-auth-').FullName
$configDir = Join-Path $workspace 'supabase'
$project = 'rp-auth-' + [guid]::NewGuid().ToString('N').Substring(0, 10)
$ports = @()
foreach ($index in 1..5) {
  do {
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
    $listener.Start()
    $port = $listener.LocalEndpoint.Port
    $listener.Stop()
  } while ($port -in $ports)
  $ports += $port
}
$oldGateway = $env:ROOM_POINT_AUTH_TEST_GATEWAY
$oldAnon = $env:ROOM_POINT_AUTH_TEST_ANON_KEY
$oldService = $env:ROOM_POINT_AUTH_TEST_SERVICE_KEY
$oldMail = $env:ROOM_POINT_AUTH_TEST_MAIL
try {
  New-Item -ItemType Directory -Path $configDir | Out-Null
  foreach ($name in @('migrations', 'seed.sql')) {
    Copy-Item -LiteralPath (Join-Path $root "supabase/$name") -Destination $configDir -Recurse
  }
  @"
project_id = "$project"
[api]
enabled = true
port = $($ports[0])
[db]
port = $($ports[1])
shadow_port = $($ports[2])
major_version = 17
[local_smtp]
enabled = true
port = $($ports[3])
smtp_port = $($ports[4])
[auth]
enabled = true
jwt_expiry = 3600
site_url = "http://localhost:3001"
additional_redirect_urls = ["http://localhost:3001/auth/callback", "http://localhost:3001/reset-password"]
enable_signup = true
[auth.email]
enabled = true
enable_confirmations = true
max_frequency = "0s"
"@ | Set-Content -LiteralPath (Join-Path $configDir 'config.toml')

  & (Join-Path $PSScriptRoot 'start-local-supabase.ps1') -Workspace $workspace -Exclude realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
  $statusLines = npx --yes supabase@3.8.0 --workdir $workspace status --output env
  $status = @{}
  foreach ($line in $statusLines) {
    if ($line -match '^([A-Z_]+)="(.*)"$') { $status[$Matches[1]] = $Matches[2] }
  }
  if (-not $status.ANON_KEY -or -not $status.SERVICE_ROLE_KEY) { throw 'Missing disposable Auth test credentials.' }
  $env:ROOM_POINT_AUTH_TEST_GATEWAY = "http://127.0.0.1:$($ports[0])"
  $env:ROOM_POINT_AUTH_TEST_MAIL = "http://127.0.0.1:$($ports[3])"
  $env:ROOM_POINT_AUTH_TEST_ANON_KEY = $status.ANON_KEY
  $env:ROOM_POINT_AUTH_TEST_SERVICE_KEY = $status.SERVICE_ROLE_KEY
  Push-Location -LiteralPath $root
  try { npm run test:auth:integration } finally { Pop-Location }
} finally {
  $env:ROOM_POINT_AUTH_TEST_GATEWAY = $oldGateway
  $env:ROOM_POINT_AUTH_TEST_ANON_KEY = $oldAnon
  $env:ROOM_POINT_AUTH_TEST_SERVICE_KEY = $oldService
  $env:ROOM_POINT_AUTH_TEST_MAIL = $oldMail
  try { npx --yes supabase@3.8.0 --workdir $workspace stop --no-backup | Out-Null }
  finally {
    $resolved = (Resolve-Path -LiteralPath $workspace).ProviderPath
    if ($resolved -cne $workspace -or (Split-Path -Leaf $resolved) -cnotlike 'room-point-auth-*') {
      throw 'Refusing cleanup outside the disposable Auth workspace.'
    }
    Remove-Item -LiteralPath $resolved -Recurse -Force
  }
}
