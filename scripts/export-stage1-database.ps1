#Requires -Version 7.4
[CmdletBinding()]
param([Parameter(Mandatory)][ValidateSet('staging', 'production')][string]$Environment)

$ErrorActionPreference = 'Stop'
if (-not $IsWindows) { throw 'This backup uses Windows user-scoped data protection.' }

$projects = @{ staging = 'ggoqxphkqmivoikxolgt'; production = 'xlixjbcuvlpkdjdysqaw' }
$project = $projects[$Environment]
$root = Split-Path -Parent $PSScriptRoot
$stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffZ')
$backup = Join-Path $env:LOCALAPPDATA "RoomPoint/backups/$Environment/$project/$stamp"
New-Item -ItemType Directory -Path $backup | Out-Null

$sections = [ordered]@{
  roles = @('--role-only')
  schema = @()
  data = @('--data-only', '--use-copy', '--schema', 'public,private,auth,storage,supabase_migrations')
}

$verified = foreach ($section in $sections.Keys) {
  $flags = $sections[$section]
  $lines = npx --no-install supabase --workdir $root db dump "--remote=$project" --output-format text @flags
  if ($LASTEXITCODE -ne 0 -or -not $lines) { throw "The $Environment $section export failed." }

  $plaintext = [Text.Encoding]::UTF8.GetBytes(($lines -join "`n") + "`n")
  $scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
  $sealed = [Security.Cryptography.ProtectedData]::Protect($plaintext, $null, $scope)
  $file = Join-Path $backup "$section.sql.dpapi"
  $stream = [IO.File]::Open($file, [IO.FileMode]::CreateNew)
  try { $stream.Write($sealed, 0, $sealed.Length) } finally { $stream.Dispose() }

  $restored = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file), $null, $scope)
  $originalDigest = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($plaintext))
  $restoredDigest = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($restored))
  if ($originalDigest -cne $restoredDigest) { throw "The $Environment $section export failed its decryption check." }

  [pscustomobject]@{
    File = "$section.sql.dpapi"
    Bytes = $sealed.Length
    EncryptedSha256 = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
  }
}

[pscustomobject]@{
  Environment = $Environment
  Project = $project
  UtcTimestamp = $stamp
  BackupDirectory = $backup
  Files = $verified
  DecryptionVerified = $true
} | ConvertTo-Json -Depth 4
