#Requires -Version 7.4
[CmdletBinding()]
param(
  [string]$BaseRef = 'HEAD',
  [switch]$HistoryOnly
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$root = Split-Path -Parent $PSScriptRoot
$migrationPath = 'supabase/migrations'
$migrationRoot = Join-Path $root $migrationPath
$namePattern = '^(?<version>[0-9]{14})_[a-z0-9_]+\.sql$'
$migrations = [ordered]@{}

foreach ($file in (Get-ChildItem -LiteralPath $migrationRoot -Force | Sort-Object Name)) {
  if ($file.PSIsContainer -or $file.LinkType -or $file.Name -cnotmatch $namePattern) {
    throw "Invalid migration file: $($file.Name)"
  }
  $version = $Matches.version
  [datetime]::ParseExact($version, 'yyyyMMddHHmmss', [cultureinfo]::InvariantCulture) | Out-Null
  if ($migrations.Contains($version)) { throw "Duplicate migration version: $version" }
  $migrations[$version] = $file.FullName
}

$versions = @($migrations.Keys)
if ($versions.Count -lt 2) { throw 'The rehearsal needs a current and previous migration version.' }
$latest = $versions[-1]
$baseCommit = git -C $root rev-parse --verify --end-of-options "${BaseRef}^{commit}"
if ($LASTEXITCODE -ne 0) { throw "Cannot resolve migration comparison ref: $BaseRef" }

$baseFiles = @(git -C $root ls-tree -r --name-only $baseCommit -- $migrationPath)
if ($LASTEXITCODE -ne 0) { throw 'Cannot read the base migration history.' }
$changed = @(git -C $root diff --name-only --no-renames --diff-filter=DMT --ignore-cr-at-eol $baseCommit -- $migrationPath)
if ($LASTEXITCODE -ne 0) { throw 'Cannot compare the base migration history.' }
if ($changed.Count) { throw "Add a new migration instead of changing committed migrations: $($changed -join ', ')" }

$baseVersions = @(foreach ($path in $baseFiles) {
  if ((Split-Path -Leaf $path) -cmatch $namePattern) { $Matches.version }
})
$baselines = @($versions[-2])
if ($baseVersions.Count) {
  $baseLatest = @($baseVersions | Sort-Object)[-1]
  foreach ($version in $versions) {
    if ($version -notin $baseVersions -and $version -cle $baseLatest) {
      throw "New migration $version must sort after the base version $baseLatest."
    }
  }
  if ($baseLatest -clt $latest -and $baseLatest -notin $baselines) { $baselines += $baseLatest }
}

Write-Host "Migration history verified against $baseCommit. Target version: $latest."
if ($HistoryOnly) { return }

if ($env:SUPABASE_STACK) { throw 'Unset SUPABASE_STACK before starting disposable migration rehearsals.' }
$cliVersion = '3.8.0'
$supabase = Get-Command supabase -CommandType Application -ErrorAction SilentlyContinue
$installedVersion = if ($supabase) { & $supabase.Source --version }
$useInstalled = $installedVersion -ceq $cliVersion
$schemaSql = Get-Content -LiteralPath (Join-Path $root 'tests/integration/migration-schema.sql') -Raw
$fixtureSql = Get-Content -LiteralPath (Join-Path $root 'supabase/fixtures/stage1.sql') -Raw
$snapshotSql = Get-Content -LiteralPath (Join-Path $root 'tests/integration/migration-fixture-snapshot.sql') -Raw
$config = Get-Content -LiteralPath (Join-Path $root 'supabase/config.toml') -Raw
$majorVersion = [regex]::Match($config, '(?m)^major_version\s*=\s*(\d+)').Groups[1].Value
if (-not $majorVersion) { throw 'Set the local Postgres major version in supabase/config.toml.' }

function Invoke-LocalSupabase([string]$Workspace, [string[]]$Arguments) {
  if ($useInstalled) { & $supabase.Source --workdir $Workspace @Arguments }
  else { npx --yes "supabase@$cliVersion" --workdir $Workspace @Arguments }
  if ($LASTEXITCODE -ne 0) { throw "Supabase $($Arguments -join ' ') failed in the disposable workspace." }
}

function Get-LoopbackPort {
  $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
  $listener.Start()
  try { $listener.LocalEndpoint.Port }
  finally { $listener.Stop() }
}

function Invoke-DatabaseSql([string]$Container, [string]$Sql) {
  $rows = @($Sql | docker exec -i $Container psql -XqAt -U postgres -d postgres -v ON_ERROR_STOP=1)
  if ($LASTEXITCODE -ne 0) { throw "Postgres assertion failed in $Container." }
  $rows
}

function Assert-AppliedVersions([string]$Container, [string[]]$Expected, [string]$Step) {
  $applied = @(Invoke-DatabaseSql $Container 'select version from supabase_migrations.schema_migrations order by version;')
  if (($applied -join ',') -cne ($Expected -join ',')) {
    throw "$Step applied versions: $($applied -join ', '). Expected: $($Expected -join ', ')."
  }
  Write-Host "$Step versions: $($applied -join ', ')"
}

function Test-DisposableDatabase([string]$Baseline) {
  $workspace = [IO.Directory]::CreateTempSubdirectory('room-point-migrations-').FullName
  $project = 'rp-migration-' + [guid]::NewGuid().ToString('N').Substring(0, 12)
  $container = "supabase_db_$project"
  $configDir = Join-Path $workspace 'supabase'
  $scratchMigrations = Join-Path $configDir 'migrations'
  $databasePort = Get-LoopbackPort
  do { $shadowPort = Get-LoopbackPort } while ($shadowPort -eq $databasePort)
  $startAttempted = $false
  try {
    New-Item -ItemType Directory -Path $scratchMigrations -Force | Out-Null
    @"
project_id = "$project"
[db]
port = $databasePort
shadow_port = $shadowPort
major_version = $majorVersion
[db.seed]
enabled = false
"@ | Set-Content -LiteralPath (Join-Path $configDir 'config.toml')

    $startAttempted = $true
    Invoke-LocalSupabase $workspace @('db', 'start') | Out-Null
    $empty = Invoke-DatabaseSql $container @'
select current_setting('server_version') || '|' || (
  to_regclass('auth.users') is not null and to_regclass('storage.objects') is not null
  and to_regclass('public.listings') is null and to_regclass('supabase_migrations.schema_migrations') is null
)::text;
'@
    if ($empty -notmatch '^\d+(?:\.\d+)+\|true$') { throw 'Expected a Supabase database with no application migrations.' }
    $postgresVersion = ($empty -split '\|')[0]
    Write-Host "Postgres $postgresVersion on disposable port $databasePort started without application migrations."

    if ($Baseline) {
      $previous = @($versions | Where-Object { $_ -cle $Baseline })
      foreach ($version in $previous) { Copy-Item -LiteralPath $migrations[$version] -Destination $scratchMigrations }
      Invoke-LocalSupabase $workspace @('migration', 'up')
      Assert-AppliedVersions $container $previous "Upgrade baseline $Baseline"
      Invoke-DatabaseSql $container $fixtureSql | Out-Null
      $before = Invoke-DatabaseSql $container $snapshotSql

      if ($Baseline -clt '20261225000000') {
        # Reproduce the narrower hosted service-role access fixed by this migration.
        $privilege = Invoke-DatabaseSql $container @'
revoke select on public.listings from service_role;
select has_table_privilege('service_role', 'public.listings', 'SELECT');
'@
        if ($privilege -cne 'f') { throw 'Expected the hosted-like service-role grant to be absent before upgrade.' }
      }
    }

    foreach ($version in $versions) {
      if (-not $Baseline -or $version -cgt $Baseline) {
        Copy-Item -LiteralPath $migrations[$version] -Destination $scratchMigrations
      }
    }
    Invoke-LocalSupabase $workspace @('migration', 'up')
    $label = if ($Baseline) { "Upgrade $Baseline to $latest" } else { 'Fresh database' }
    Assert-AppliedVersions $container $versions $label
    Invoke-DatabaseSql $container $schemaSql | Out-Null
    Write-Host "$label passed schema, index, constraint, and permission checks."

    if ($Baseline) {
      Invoke-LocalSupabase $workspace @('migration', 'up')
      Assert-AppliedVersions $container $versions 'Repeat migration'
      $after = Invoke-DatabaseSql $container $snapshotSql
      if ($before -cne $after) { throw "Upgrade from $Baseline changed the synthetic fixture data." }
      Write-Host "Upgrade from $Baseline preserved the synthetic owner, PG, and shop across the repeat run."
    }
  } finally {
    try {
      if ($startAttempted) { Invoke-LocalSupabase $workspace @('stop', '--no-backup') }
    } finally {
      $resolved = (Resolve-Path -LiteralPath $workspace).ProviderPath
      if ($resolved -cne $workspace -or (Split-Path -Leaf $resolved) -cnotlike 'room-point-migrations-*') {
        throw 'Refusing to remove an unexpected disposable workspace path.'
      }
      Remove-Item -LiteralPath $resolved -Recurse -Force
    }
  }
}

Test-DisposableDatabase
foreach ($baseline in $baselines) { Test-DisposableDatabase $baseline }
Write-Host "Migration verification passed through $latest. Next.js and hosted projects were outside the rehearsal."
