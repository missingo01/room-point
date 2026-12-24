param(
  [Parameter(Mandatory = $true)][ValidateSet("staging", "production")][string]$Environment,
  [Parameter(Mandatory = $true)][string]$ProjectRef
)

$ErrorActionPreference = "Stop"

if (-not $env:SUPABASE_ACCESS_TOKEN) {
  throw "Set SUPABASE_ACCESS_TOKEN in the protected shell before deploying. Never commit it."
}

Write-Host "Linking $Environment project $ProjectRef"
npx supabase link --project-ref $ProjectRef

Write-Host "Pushing migrations"
npx supabase db push

Write-Host "Deploying Edge Functions"
npx supabase functions deploy api --project-ref $ProjectRef
npx supabase functions deploy retention --project-ref $ProjectRef

Write-Host "Deployment completed for $Environment. Configure public variables and protected function secrets separately."

