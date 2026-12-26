[CmdletBinding()]
param(
    [ValidateSet('install','launch','status','check','update','rollback','sync-mobile')]
    [string]$Action='install',
    [string]$Artifact=''
)
& (Join-Path $PSScriptRoot 'windows/install.ps1') @PSBoundParameters
