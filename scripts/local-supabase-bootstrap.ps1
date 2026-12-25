#Requires -Version 7.4

$roomPointRoot = Split-Path -Parent $PSScriptRoot
$roomPointLockedMigration = 'supabase/migrations/20261223000000_room_point_initial_schema.sql'
$roomPointLockedBlob = 'd95763fd902bddcb595a93250026c144d5331e0c'
$roomPointAmendedBlob = 'e23ca5b501341190f11aea95051b7558b32966a2'
$roomPointCliVersion = '3.8.0'

function Assert-LockedInitialMigration {
  $actual = git -C $roomPointRoot hash-object "--path=$roomPointLockedMigration" $roomPointLockedMigration
  if ($LASTEXITCODE -ne 0 -or $actual -cne $roomPointLockedBlob) {
    throw 'The initial migration must match the locked Phase 0 Git blob.'
  }
}

function Copy-LocalMigration([string]$Source, [string]$Destination) {
  $name = Split-Path -Leaf $Source
  if ($name -cne (Split-Path -Leaf $roomPointLockedMigration)) {
    Copy-Item -LiteralPath $Source -Destination $Destination
    return
  }

  Assert-LockedInitialMigration
  $sql = [IO.File]::ReadAllText($Source)
  $pattern = '(?m)^(create policy listing_media_owner_(?:insert|read|delete) on storage\.objects [^\r\n]*?owner_id = auth\.uid\(\))'
  if ([regex]::Matches($sql, $pattern).Count -ne 3) {
    throw 'Expected exactly three locked Storage ownership predicates.'
  }

  # The pinned Supabase Storage image exposes owner_id as text. Bootstrap it
  # with the same three casts already applied on the original hosted projects.
  [IO.File]::WriteAllText((Join-Path $Destination $name), [regex]::Replace($sql, $pattern, '$1::text'))
}

function Invoke-LocalSupabase([string]$Workspace, [string[]]$Arguments) {
  Push-Location -LiteralPath $roomPointRoot
  try {
    $installed = Get-Command supabase -CommandType Application -ErrorAction SilentlyContinue
    if ($installed -and (& $installed.Source --version) -ceq $roomPointCliVersion) {
      & $installed.Source --workdir $Workspace @Arguments
    }
    else { npx --yes "supabase@$roomPointCliVersion" --workdir $Workspace @Arguments }
    if ($LASTEXITCODE -ne 0) { throw "Supabase $($Arguments -join ' ') failed for the local workspace." }
  } finally {
    Pop-Location
  }
}

function Remove-LocalMigrationWorkspace([string]$Workspace) {
  $resolved = (Resolve-Path -LiteralPath $Workspace).ProviderPath
  if ($resolved -cne $Workspace -or (Split-Path -Leaf $resolved) -cnotlike 'room-point-migrations-*') {
    throw 'Refusing to remove an unexpected disposable workspace path.'
  }
  Remove-Item -LiteralPath $resolved -Recurse -Force
}
