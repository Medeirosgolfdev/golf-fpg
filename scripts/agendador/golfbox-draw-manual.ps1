# =====================================================================
#  golfbox-draw-manual.ps1 - traz do GolfBox o draw (horários de saída) das provas do
#  Portugal Junior Tour que estão na /FPG com tcode provisório (Agendador: "Golf FPG - draw
#  do GolfBox", de 30 em 30 minutos até ao fim da prova). Corre em pwsh (UTF-8).
#
#  Pedido da Mariana (02/12/2026): «quando o draw do Morgado sair no GolfBox, traz-o».
#    1. node scripts/golfbox-draw-manual.js -> põe os horários nas entradas _manual do
#       public/data/fpg-admissions-draws.json (provas e classes em
#       scripts/golfbox-draw-manual-scope.json). Sem horários no GolfBox: não faz nada.
#    2. Sem -Publicar: avisa numa janela que o draw chegou ao site LOCAL; publicar fica com
#       ela («Sim, publica» -> o Claude corre o script com --publicar).
#       Com -Publicar: se o origin/main ainda não o tem, corre npm test (30 s por teste,
#       repete uma vez) e npm run build e publica SÓ o fpg-admissions-draws.json por cima do
#       origin/main (o script com --publicar: não leva nada da pasta de trabalho, onde há
#       alterações por gravar de outras conversas). Testes ou build a falhar: não publica,
#       avisa e deixa de tentar até alguém apagar logs\golfbox-draw\parado.txt.
#  GolfBox em baixo ou com erro (acontece: 520/521 a 02/12/2026): só fica no registo; tenta
#  na passagem seguinte.
#  Log: C:\golf-fpg\logs\golfbox-draw.log
#  Só para testar: GOLFBOX_DRAW_ARGS (argumentos a mais para o script, ex. outro --scope e
#  --file), GOLFBOX_DRAW_ENSAIO=1 (faz o commit e não o empurra), GOLFBOX_DRAW_SEM_AVISOS=1.
# =====================================================================
param([switch]$Publicar)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$Repo   = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$Log    = Join-Path $Repo 'logs\golfbox-draw.log'
$Dir    = Join-Path $Repo 'logs\golfbox-draw'
$Parado = Join-Path $Dir 'parado.txt'
$SemAvisos = [bool]$env:GOLFBOX_DRAW_SEM_AVISOS
$Extra  = if ($env:GOLFBOX_DRAW_ARGS) { @($env:GOLFBOX_DRAW_ARGS -split '\s+' | Where-Object { $_ }) } else { @() }
$ModoPub = if ($env:GOLFBOX_DRAW_ENSAIO) { '--ensaio' } else { '--publicar' }
New-Item -ItemType Directory -Force -Path $Dir | Out-Null

function Log($m) { Add-Content -Path $Log -Value ("{0}  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m) -Encoding UTF8 }
function Aviso([string]$texto, [string]$tipo = 'Information') {
    Log ("aviso: " + ($texto -replace "`n+", ' / '))
    if ($SemAvisos) { return }
    # A janela abre noutro processo e a tarefa acaba já (como na USKids: uma janela à espera do
    # OK deixava a tarefa «a correr» e o Agendador saltava as passagens seguintes).
    $cmd = "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.MessageBox]::Show(`$env:GOLFBOX_AVISO_TEXTO, 'Golfe - draw do GolfBox', 'OK', '$tipo') | Out-Null"
    $env:GOLFBOX_AVISO_TEXTO = $texto
    $b64 = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd))
    Start-Process -FilePath (Get-Process -Id $PID).Path -ArgumentList @('-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', $b64)
}
# Corre o script e devolve { Codigo; Linhas } (tudo vai também para o registo).
function Draw([string[]]$a) {
    $linhas = @(& node scripts/golfbox-draw-manual.js @a @Extra 2>&1 | ForEach-Object { "$_" })
    $codigo = $LASTEXITCODE
    foreach ($l in $linhas) { Log "  $l" }
    [pscustomobject]@{ Codigo = $codigo; Linhas = $linhas }
}
# As linhas do resumo («Morgado … - Rapazes, R1 de 04/12: 27 jogadores em 9 grupos»).
function Resumo($r) { (@($r.Linhas | Where-Object { $_ -match '^\s{6}\S' } | ForEach-Object { $_.Trim() }) | Select-Object -Unique) -join "`n" }

Push-Location $Repo
try {
    $r = Draw @()
    if ($r.Codigo -eq 1) { Log 'erro (ver acima) - tento na próxima passagem.'; exit 0 }
    $trouxe = ($r.Codigo -eq 0)

    if (-not $Publicar) {
        if ($trouxe) {
            Aviso ("Saiu o draw no GolfBox e já está no site local:`n`n$(Resumo $r)`n`n" +
                "Para aparecer em golf-fpg.vercel.app, diz ao Claude: «publica o draw do Morgado».")
        }
        exit 0
    }

    if (Test-Path $Parado) {
        Log "publicação parada ($Parado existe) - só trouxe para a pasta local."
        if ($trouxe) { Aviso ("Draw novo no GolfBox, já no site local:`n`n$(Resumo $r)`n`nNão publiquei: a publicação automática está parada desde uma falha (ver $Parado).") 'Warning' }
        exit 0
    }
    $v = Draw @('--publicar', '--dry')
    if ($v.Codigo -ne 0) { exit 0 }   # 2 = o origin/main já tem tudo · 1 = erro (já no registo)

    & npm.cmd test -- --testTimeout=30000 *>> $Log
    if ($LASTEXITCODE -ne 0) { Log 'testes falharam - repito uma vez.'; & npm.cmd test -- --testTimeout=30000 *>> $Log }
    $falha = if ($LASTEXITCODE -ne 0) { 'npm test falhou' } else { $null }
    if (-not $falha) { & npm.cmd run build *>> $Log; if ($LASTEXITCODE -ne 0) { $falha = 'npm run build falhou' } }
    if ($falha) {
        Set-Content -Path $Parado -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm') - $falha (registo: $Log). Apagar este ficheiro para a tarefa voltar a publicar." -Encoding UTF8
        Aviso ("O draw do GolfBox está no site local mas NÃO foi publicado: $falha.`n`n$(Resumo $v)`n`nDiz ao Claude para ver (registo em $Log).") 'Warning'
        exit 1
    }

    $p = Draw @($ModoPub)
    if ($p.Codigo -eq 0) {
        Aviso ("Draw do GolfBox publicado:`n`n$(Resumo $v)`n`nDaqui a uns minutos já se vê em golf-fpg.vercel.app.")
    } elseif ($p.Codigo -eq 1) {
        Aviso ("O draw do GolfBox NÃO foi publicado (erro ao publicar).`n`nDiz ao Claude para ver (registo em $Log).") 'Warning'
        exit 1
    }
} catch {
    Log "ERRO: $($_.Exception.Message)"
    exit 1
} finally { Pop-Location }
