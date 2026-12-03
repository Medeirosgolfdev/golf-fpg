# =====================================================================
#  registar-golfbox-draw.ps1 - regista no Agendador a tarefa que traz o draw do GolfBox
#  das provas do Portugal Junior Tour (pedido da Mariana, 02/12/2026: «quando o draw do
#  Morgado sair no GolfBox, traz-o»).
#
#      .\scripts\agendador\registar-golfbox-draw.ps1                    # mostra o que faz
#      .\scripts\agendador\registar-golfbox-draw.ps1 -Aplicar           # regista (só traz e avisa)
#      .\scripts\agendador\registar-golfbox-draw.ps1 -Aplicar -Publicar # regista a publicar sozinha
#      ... -Ate '2027-01-06 21:00'                                       # outra prova, outro fim
#
#  ESCOLHA DA MARIANA (02/12/2026): «Só traz e avisa». A tarefa está registada SEM -Publicar e
#  não se volta a registar com -Publicar sem ela o pedir; publicar o draw é com o sim dela.
#
#  "Golf FPG - draw do GolfBox"  de 30 em 30 minutos, de agora até -Ate (por omissão o fim
#  do Morgado, 06/12/2026 21:00); o Agendador apaga-a um dia depois de acabar.
#      golfbox-draw-manual.ps1: corre scripts/golfbox-draw-manual.js; sem -Publicar só traz
#      o draw para a pasta local e avisa; com -Publicar testa, faz o build e publica.
#  As provas que vigia estão em scripts/golfbox-draw-manual-scope.json.
#
#  Como o utilizador actual, só com sessão iniciada (precisa do ecrã para os avisos e do
#  git/npm dela). StartWhenAvailable: se o PC estiver desligado à hora, corre ao ligar.
#
#  PARAR / REMOVER:
#    Disable-ScheduledTask -TaskName "Golf FPG - draw do GolfBox"
#    Unregister-ScheduledTask -TaskName "Golf FPG - draw do GolfBox" -Confirm:$false
# =====================================================================
param([switch]$Aplicar, [switch]$Publicar, [string]$Ate = '2026-12-06 21:00')
$ErrorActionPreference = 'Stop'
$Nome = 'Golf FPG - draw do GolfBox'

$pwsh = (Get-Command pwsh -ErrorAction SilentlyContinue).Source
if (-not $pwsh) { $pwsh = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\pwsh.exe' }
if (-not (Test-Path $pwsh)) { throw "Não encontrei o pwsh (PowerShell 7)." }
$script = Join-Path $PSScriptRoot 'golfbox-draw-manual.ps1'
if (-not (Test-Path $script)) { throw "Não encontrei $script" }

$inicio = (Get-Date).AddMinutes(2)
$fim = [datetime]::ParseExact($Ate, 'yyyy-MM-dd HH:mm', [Globalization.CultureInfo]::InvariantCulture)
if ($fim -le $inicio) { throw "O fim ($Ate) já passou." }

$modo = if ($Publicar) { 'traz, testa e PUBLICA sozinha' } else { 'só traz para a pasta local e avisa' }
Write-Host ("{0}  ->  golfbox-draw-manual.ps1{1}" -f $Nome, $(if ($Publicar) { ' -Publicar' } else { '' })) -ForegroundColor Cyan
Write-Host ("   de 30 em 30 min, de {0:dd/MM HH:mm} a {1:dd/MM HH:mm} — {2}" -f $inicio, $fim, $modo)

if ($Aplicar) {
    $arg = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`"" + $(if ($Publicar) { ' -Publicar' } else { '' })
    $accao = New-ScheduledTaskAction -Execute $pwsh -Argument $arg
    $trig = New-ScheduledTaskTrigger -Once -At $inicio -RepetitionInterval (New-TimeSpan -Minutes 30) -RepetitionDuration ($fim - $inicio)
    $trig.EndBoundary = $fim.ToString('s')
    $def = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
        -ExecutionTimeLimit (New-TimeSpan -Minutes 60) -MultipleInstances IgnoreNew -DeleteExpiredTaskAfter (New-TimeSpan -Days 1)
    $desc = "Traz do GolfBox o draw das provas do Portugal Junior Tour (scripts/golfbox-draw-manual-scope.json) para o fpg-admissions-draws.json; $modo. Pedido da Mariana a 02/12/2026. Log: logs\golfbox-draw.log."
    Register-ScheduledTask -TaskName $Nome -Description $desc -Action $accao -Trigger $trig -Settings $def -Force | Out-Null
    Write-Host '   registada.' -ForegroundColor Green
} else {
    Write-Host "`nNada registado. Correr com -Aplicar para registar." -ForegroundColor Yellow
}
