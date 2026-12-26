[CmdletBinding()]
param(
    [ValidateSet('install','launch','status','check','update','rollback','sync-mobile',
                 'backup','backup-list','backup-migration','verify-backup','restore-backup',
                 'accept-migration','cleanup-preview','cleanup','maintenance')]
    [string]$Action='install',
    [string]$Artifact='',
    [string]$Snapshot='',
    [string]$Destination=''
)
& (Join-Path $PSScriptRoot 'windows/install.ps1') @PSBoundParameters
