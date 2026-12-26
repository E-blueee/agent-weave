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
$ErrorActionPreference='Stop'
$Repo = Split-Path -Parent $PSScriptRoot
$Root = Split-Path -Parent $Repo
$Portable = (Split-Path -Leaf $Repo) -eq 'repo' -and
            (Test-Path -LiteralPath (Join-Path $Root 'app/manage.py') -PathType Leaf)
$Python = Get-Command python.exe -ErrorAction SilentlyContinue
if ($Portable) {
    $Python = Get-Command (Join-Path $Root 'tools/python/tools/python.exe') -ErrorAction Stop
}
if (-not $Python -or $Python.Source -like '*WindowsApps*') {
    $Python = Get-Command py.exe -ErrorAction Stop
}
$PathToPython = & $Python.Source -c "import sys; assert sys.version_info >= (3,10); print(sys.executable)"
if ($LASTEXITCODE -ne 0) { throw 'Python 3.10+ required' }
$Deploy = Join-Path $Repo 'deploy.py'
$Params = @('-B','-X','utf8',$Deploy,'--target','windows',$Action)
if ($Artifact) { $Params += @('--artifact',$Artifact) }
if ($Snapshot) { $Params += @('--snapshot',$Snapshot) }
if ($Destination) { $Params += @('--destination',$Destination) }
& $PathToPython @Params
if ($LASTEXITCODE -ne 0) { throw "Agent Weave $Action failed" }
if ($Action -eq 'install' -and -not $Portable) {
    $Shell = New-Object -ComObject WScript.Shell
    $Link = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Agent Weave.lnk'
    $Shortcut = $Shell.CreateShortcut($Link)
    if ((Test-Path -LiteralPath $Link) -and ($Shortcut.Arguments -notlike '*deploy.py*launch*')) {
        throw 'Existing unrelated shortcut retained'
    }
    $Shortcut.TargetPath = Join-Path (Split-Path $PathToPython) 'pythonw.exe'
    $Shortcut.Arguments = '-B -X utf8 "' + $Deploy + '" launch'
    $Shortcut.WorkingDirectory = $Repo
    $Shortcut.Save()
}
