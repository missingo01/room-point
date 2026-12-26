#Requires -Version 7.4
[CmdletBinding()]
param(
  [string]$SourceSha,
  [Parameter(Mandatory)][string]$WorkflowSha
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$rpCandidate = if ([string]::IsNullOrWhiteSpace($SourceSha)) { $WorkflowSha } else { $SourceSha }
foreach ($rpCommit in @($WorkflowSha, $rpCandidate)) {
  if ($rpCommit -cnotmatch '^[0-9a-f]{40}$') { throw 'Release references must be full lowercase commit SHAs.' }
  $rpType = git cat-file -t $rpCommit
  if ($rpType -cne 'commit') { throw 'Release references must identify commits, not tags or other Git objects.' }
}
git merge-base --is-ancestor $rpCandidate $WorkflowSha
if ($LASTEXITCODE -ne 0) { throw 'Release source is not in the checked-out main workflow history.' }
Write-Output $rpCandidate
