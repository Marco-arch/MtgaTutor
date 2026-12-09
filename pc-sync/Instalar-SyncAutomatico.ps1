# Instala o sync automatico do MtgaTutor (uma vez so).
# Cria uma tarefa do Windows que roda escondida ao entrar no PC: enquanto o MTGA
# estiver aberto, a colecao vai sozinha para o celular pelo codigo de pareamento.
#   Instalar:    powershell -ExecutionPolicy Bypass -File Instalar-SyncAutomatico.ps1 -Code ABC123
#   Desinstalar: powershell -ExecutionPolicy Bypass -File Instalar-SyncAutomatico.ps1 -Remover
param(
    [string]$Code,
    [switch]$Remover
)

$taskName = "MtgaTutor Sync Automatico"
$script = Join-Path $PSScriptRoot "MtgaTutor-Sync.ps1"

if ($Remover) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
    Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" |
        Where-Object { $_.CommandLine -match 'MtgaTutor-Sync\.ps1.*-Agent' } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Write-Host "Sync automatico removido."
    return
}

if (-not $Code) { $Code = Read-Host "Codigo de pareamento do app (Sync & Offline)" }
$Code = ($Code + "").Trim().ToUpper() -replace '[^A-Z0-9]', ''
if ($Code.Length -lt 4) { Write-Host "Codigo invalido."; exit 1 }

$dir = Join-Path $env:LOCALAPPDATA "MtgaTutor"
New-Item -ItemType Directory -Path $dir -Force | Out-Null
@{ code = $Code } | ConvertTo-Json | Set-Content -Path (Join-Path $dir "agent.json") -Encoding UTF8

$action = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`" -Agent"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName $taskName

Write-Host "Pronto: sync automatico instalado com o codigo $Code."
Write-Host "Com o MTGA aberto, a colecao vai sozinha para o celular (log em $dir\agent.log)."
