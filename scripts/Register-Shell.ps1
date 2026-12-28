<#
.SYNOPSIS
  Switches the SPSE Shell extension on, off or to another configuration for a site.
.DESCRIPTION
  Run on a SharePoint server, in the SharePoint Management Shell, as a farm administrator.
  Running it again updates the existing registration.
.EXAMPLE
  .\Register-Shell.ps1 -Url https://intranet/sites/hr
.EXAMPLE
  .\Register-Shell.ps1 -Url https://intranet/sites/hr -Scope Web -ConfigUrl "~site/SiteAssets/shell-config.json"
.EXAMPLE
  .\Register-Shell.ps1 -Url https://intranet/sites/hr -Remove
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Url,
  # Site covers the site collection and all its subsites; Web covers one site only.
  [ValidateSet('Site', 'Web')][string]$Scope = 'Site',
  [string]$ConfigUrl = '~sitecollection/SiteAssets/shell-config.json',
  [switch]$Remove
)

$ErrorActionPreference = 'Stop'
$componentId = [Guid]'8d3f0b52-6a0e-4a55-9a2e-1d0c7e5b9f63'

if (-not (Get-Command Get-SPSite -ErrorAction SilentlyContinue)) {
  throw 'SharePoint commands are not available. Run this in the SharePoint Management Shell on a SharePoint server.'
}

if ($Scope -eq 'Site') { $target = Get-SPSite $Url } else { $target = Get-SPWeb $Url }
try {
  $existing = @($target.UserCustomActions | Where-Object { $_.ClientSideComponentId -eq $componentId })

  if ($Remove) {
    foreach ($action in $existing) { $action.Delete() }
    Write-Host "Removed $($existing.Count) registration(s) from $($target.Url)"
    return
  }

  if ($existing.Count -gt 0) { $action = $existing[0] } else { $action = $target.UserCustomActions.Add() }
  $action.Title = 'SPSE Shell'
  $action.Location = 'ClientSideExtension.ApplicationCustomizer'
  $action.ClientSideComponentId = $componentId
  $action.ClientSideComponentProperties = (@{ configUrl = $ConfigUrl } | ConvertTo-Json -Compress)
  $action.Update()
  Write-Host "Registered on $($target.Url) with $ConfigUrl"
}
finally {
  $target.Dispose()
}
