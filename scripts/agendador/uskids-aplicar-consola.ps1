# =====================================================================
#  uskids-aplicar-consola.ps1 - aplica sozinho o ficheiro da consola USKids
#  (Agendador: "USKids - aplicar ficheiro da consola", de 10 em 10 minutos).
#  Corre em pwsh (UTF-8).
#
#  Quando aparece nas Transferências um ficheiro gravado pela consola
#  (scripts/uskids-consola.js: uskids-AAAA-MM-DD-HHMM*.json, ou o nome antigo
#  uskids-inscritos-…), faz o que até 16/11/2026 se fazia à mão:
#    1. git fetch e fast-forward do main (nunca rebase nem stash — ver «Git» abaixo)
#    2. node scripts/fetch-uskids-draws.js   --replay  <ficheiro>   (draws, desde 18/11/2026)
#       node scripts/fetch-uskids-field.js   --numeros <ficheiro>   (números novos, idem)
#       node scripts/fetch-uskids-field.js   --replay  <ficheiro>   (inscritos)
#       node scripts/fetch-uskids-results.js --replay  <ficheiro>   (resultados)
#    (cada um só se o ficheiro trouxer essa parte)
#    3. npm test com 30 s por teste (repete uma vez se falhar) e npm run build
#       (02/12/2026: com os 5 s do vitest falhou duas vezes seguidas só por tempo esgotado -
#       outras conversas a correr testes ao mesmo tempo; Mariana: «sim, põe a tarefa com 30 s por teste»)
#    4. commit + push SÓ dos public/data/uskids-*  (o Vercel publica)
#    5. arquiva o ficheiro em logs\uskids-consola\ e mostra o resumo
#  Se os testes ou o build falharem: desfaz os dados, guarda o ficheiro em
#  logs\uskids-consola\falhou\ e avisa. Se já houver alterações por gravar nos
#  public/data/uskids-* (alguém a trabalhar no repo), ou se os dados USKids do PC não
#  forem os do GitHub, não mexe e tenta depois (passados 30 min avisa, uma vez).
#
#  Git (10/12/2026): nesta pasta trabalham ao mesmo tempo outras conversas do Claude —
#  ficheiros por gravar, coisas já preparadas no índice, commits locais por enviar. A tarefa
#  não lhes toca: o commit faz-se num índice À PARTE, por cima do origin/main, só com os
#  dados USKids, e envia-se esse commit e mais nada. Antes fazia `git commit` no índice de
#  todos (a 10/12/2026 levou as renomeações que outra conversa tinha preparado e o main
#  publicado deixou de compilar) e `pull --rebase --autostash` (pode deixar o trabalho
#  alheio preso no stash). O main do PC só avança por fast-forward. Tudo isto vive em
#  scripts/lib/git-publicar.js (com testes), o mesmo das outras tarefas que gravam no repo.
#  Vários ficheiros (um «-parcial» e o final): aplica o mais recente, que tem tudo.
#  Log: C:\golf-fpg\logs\uskids-consola.log
#
#  A janela do fim diz O QUE mudou (09/12/2026, Mariana: «o pop up que aparece poderia dar mais
#  info sobre as alterações»): quem entrou e saiu em cada escalão, os torneios com resultados e
#  draws, os números novos com nome e data. Para ver o texto de um ficheiro sem aplicar nada:
#    pwsh scripts/agendador/uskids-aplicar-consola.ps1 -SoResumo <ficheiro.json>
# =====================================================================
param([string]$SoResumo)
$ErrorActionPreference = 'Stop'
$Repo = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$Log  = Join-Path $Repo 'logs\uskids-consola.log'
$Arq  = Join-Path $Repo 'logs\uskids-consola'
$Down = Join-Path $env:USERPROFILE 'Downloads'
try { $d = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path; if ($d) { $Down = $d } } catch {}
# Só para testar: outra pasta e sem janelas de aviso.
if ($env:USKIDS_CONSOLA_PASTA) { $Down = $env:USKIDS_CONSOLA_PASTA }
$SemAvisos = [bool]$env:USKIDS_CONSOLA_SEM_AVISOS

function Log($m) { Add-Content -Path $Log -Value ("{0}  [aplicar] {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m) -Encoding UTF8 }
function Aviso([string]$texto, [string]$tipo = 'Information') {
    Log ("aviso: " + ($texto -replace "`n+", ' / '))
    if ($SemAvisos) { return }
    # A janela abre noutro processo e a tarefa acaba já (20/11/2026: a janela à espera do OK
    # deixava a tarefa «a correr» e o Agendador recusava as passagens seguintes — o ficheiro
    # das 15:28 ficou por aplicar até alguém carregar em OK).
    $cmd = "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.MessageBox]::Show(`$env:USKIDS_AVISO_TEXTO, 'USKids - recolha da consola', 'OK', '$tipo') | Out-Null"
    $env:USKIDS_AVISO_TEXTO = $texto
    $b64 = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd))
    Start-Process -FilePath (Get-Process -Id $PID).Path -ArgumentList @('-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', $b64)
}
# (não se pode chamar «Git»: o PowerShell não distingue maiúsculas e a função chamava-se a si própria)
function G { & git.exe -C $Repo @args 2>&1 | ForEach-Object { "$_" } }

# «12/20/2026» (M/D/AAAA, como vem da USKids) → «20/12/2026»
function Format-DataPt([string]$s) {
    if ($s -match '^(\d{1,2})/(\d{1,2})/(\d{4})') { return ('{0:00}/{1:00}/{2}' -f [int]$Matches[2], [int]$Matches[1], $Matches[3]) }
    return $s
}
function Get-DataUs([string]$s) {
    try { return [datetime]::ParseExact(($s -split ' ')[0], 'M/d/yyyy', [Globalization.CultureInfo]::InvariantCulture) } catch { return $null }
}
function Format-NomeCurto([string]$s) { return (($s -replace ' \(Tour Championship\)', ' (TC)') -replace '\s+', ' ') }

# As contagens que a tarefa usa para decidir o que aplicar (e que entram no commit).
function Get-Contagens($j) {
    [pscustomobject]@{
        Ins  = @($j.torneios).Count
        Alt  = @($j.alteracoes).Count
        Res  = if ($j.resultados) { @($j.resultados.torneios).Count } else { 0 }
        Draw = if ($j.draws) { @($j.draws.torneios).Count } else { 0 }
        Num  = if ($j.numeros -and $j.numeros.entradas) { @($j.numeros.entradas.PSObject.Properties).Count } else { 0 }
    }
}

# O texto da janela: o que mudou, com nomes. Tectos para a janela não crescer sem fim —
# o resto está sempre no registo (logs\uskids-consola.log) e no próprio ficheiro.
function Get-ResumoDetalhado($j, $c, [string]$nomeFicheiro) {
    $MAX_ESCALOES = 14; $MAX_NUMEROS = 15
    $L = New-Object System.Collections.Generic.List[string]
    $cab = "Ficheiro $nomeFicheiro · $($j.pedidos) pedidos à USKids"
    if ($j.recusa) { $cab += " · a USKids RECUSOU a meio (HTTP $($j.recusa.status)); vai o que veio até aí" }
    elseif ($j.parcial) { $cab += ' · gravado a meio (uskidsGravar)' }
    $L.Add($cab); $L.Add('')

    # ── Draws ──
    if ($c.Draw -eq 0) { $L.Add('DRAWS: nenhum (só se pedem até 3 dias antes de um torneio do Manuel).') }
    else {
        $L.Add("DRAWS: $($c.Draw) torneio(s)")
        $chaves = @($j.draws.respostas.PSObject.Properties.Name)
        foreach ($d in $j.draws.torneios) {
            $fids = @($d.alvos | ForEach-Object { "$($_.flight_id)" })
            $voltas = @($chaves | ForEach-Object { if ($_ -match '^GetPlayerTeeTimes:(\d+):(\d+):' -and $fids -contains $Matches[1]) { [int]$Matches[2] } } | Sort-Object -Unique)
            $txtV = if ($voltas.Count) { ($voltas | ForEach-Object { "R$_" }) -join ', ' } else { 'nenhuma ainda' }
            $L.Add("  $(Format-NomeCurto $d.name) ($(Format-DataPt $d.date_inicio)): $(@($d.alvos).Count) escalões · voltas com draw: $txtV")
        }
    }
    $L.Add('')

    # ── Inscritos ──
    $comNomes = @($j.alteracoes | Where-Object { $_.entraram -or $_.sairam })
    $novosNaApp = @($j.alteracoes | Where-Object { $_.escalao -eq '(torneio novo na app)' })
    $soContagem = $c.Alt - $comNomes.Count - $novosNaApp.Count
    if ($c.Alt -eq 0) { $L.Add("INSCRITOS: $($c.Ins) torneios lidos, sem alterações.") }
    else {
        $L.Add("INSCRITOS: $($c.Ins) torneios lidos · $($c.Alt) alterações ($($comNomes.Count) com nomes, $soContagem só na contagem de um escalão)")
        foreach ($a in ($comNomes | Select-Object -First $MAX_ESCALOES)) {
            $partes = @()
            if ($a.entraram) { $partes += "entrou $($a.entraram -replace '\s+', ' ')" }
            if ($a.sairam) { $partes += "saiu $($a.sairam -replace '\s+', ' ')" }
            $L.Add("  $(Format-NomeCurto $a.torneio) · $($a.escalao) ($($a.antes)→$($a.agora)): $($partes -join ' · ')")
        }
        if ($comNomes.Count -gt $MAX_ESCALOES) { $L.Add("  … e mais $($comNomes.Count - $MAX_ESCALOES) escalões com nomes (tudo no registo).") }
        foreach ($a in $novosNaApp) { $L.Add("  Torneio novo na app: $(Format-NomeCurto $a.torneio) ($($a.agora) inscritos)") }
    }
    $L.Add('')

    # ── Resultados ──
    if ($c.Res -eq 0) { $L.Add('RESULTADOS: nenhum torneio novo nem a decorrer.') }
    else {
        $L.Add("RESULTADOS: $($c.Res) torneio(s)")
        $hoje = (Get-Date).Date
        foreach ($t in $j.resultados.torneios) {
            $meta = $j.resultados.respostas."GetMeta:$t"
            $tt = if ($meta) { $meta.tournament } else { $null }
            $nome = if ($tt -and $tt.name) { Format-NomeCurto $tt.name } else { "t=$t" }
            $ini = if ($tt) { Format-DataPt $tt.start_date } else { '' }
            $fim = if ($tt) { Format-DataPt $tt.end_date } else { '' }
            $datas = if ($ini -and $fim -and $ini -ne $fim) { "$ini–$fim" } else { $ini }
            $dFim = if ($tt) { Get-DataUs $tt.end_date } else { $null }
            $estado = if ($dFim -and $dFim -ge $hoje) { ' · A DECORRER (as voltas já jogadas)' } else { '' }
            $esc = if (@($j.resultados.todos_escaloes) -contains $t) { 'todos os escalões' } else { 'escalões Boys' }
            $voltas = if ($tt -and $tt.rounds) { "$($tt.rounds) volta(s), " } else { '' }
            $L.Add("  $nome ($datas): $voltas$esc$estado")
        }
    }
    $L.Add('')

    # ── Números novos ──
    $n = $j.numeros
    $bur = ''
    if ($n -and $n.buracos_vistos) {
        $bur = " · buracos revistos: $($n.buracos_vistos)" + $(if ($n.buracos_achados) { ", $($n.buracos_achados) passaram a existir" } else { ', nenhum passou a existir' })
    }
    if ($c.Num -eq 0) {
        $gama = if ($n) { " (pedidos $($n.inicio)–$($n.fim))" } else { '' }
        $L.Add("NÚMEROS NOVOS DE TORNEIOS: nenhum$gama$bur.")
    } else {
        $L.Add("NÚMEROS NOVOS DE TORNEIOS: $($c.Num) ($($n.inicio)–$($n.fim))$bur")
        $ents = @($n.entradas.PSObject.Properties | Sort-Object { [int]$_.Name })
        foreach ($p in ($ents | Select-Object -First $MAX_NUMEROS)) {
            $e = $p.Value
            $tour = if ($e.tour -and $e.tour -ne $e.n) { " [$($e.tour)]" } else { '' }
            $L.Add("  $($p.Name)  $(Format-DataPt $e.s)  $($e.n)$tour")
        }
        if ($ents.Count -gt $MAX_NUMEROS) { $L.Add("  … e mais $($ents.Count - $MAX_NUMEROS) (tudo no registo).") }
        $L.Add('  (quais entram na app decide-o a classificação de sempre: internacionais, Tour Championships e os seguidos)')
    }
    return ($L -join "`n")
}

if ($SoResumo) {
    $fx = Get-Item -LiteralPath $SoResumo
    $jx = Get-Content -Raw -Encoding UTF8 $fx.FullName | ConvertFrom-Json
    Write-Output (Get-ResumoDetalhado $jx (Get-Contagens $jx) $fx.Name)
    exit 0
}

$ficheiros = @(Get-ChildItem -Path $Down -File -Filter 'uskids-*.json' -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match '^uskids-(inscritos-)?\d{4}-\d{2}-\d{2}-\d{4}' } | Sort-Object LastWriteTime)
if ($ficheiros.Count -eq 0) { exit 0 }

$f = $ficheiros[-1]
# O browser pode ainda estar a escrever: esperar que o tamanho pare.
$t1 = $f.Length; Start-Sleep -Seconds 5; $f.Refresh(); if ($f.Length -ne $t1) { exit 0 }

$Dados = @('public/data/uskids-field.json', 'public/data/uskids-pid-anchors.json',
           'public/data/uskids-results.json', 'public/data/uskids-results-index.json',
           'public/data/uskids-draws.json', 'public/data/uskids-tcode-catalog.json',
           'public/data/uskids-discovery-cache.json')
New-Item -ItemType Directory -Force -Path $Arq | Out-Null

function Arquivar([string]$destino) {
    New-Item -ItemType Directory -Force -Path $destino | Out-Null
    foreach ($x in $ficheiros) {
        Move-Item -LiteralPath $x.FullName -Destination (Join-Path $destino $x.Name) -Force
        Remove-Item -LiteralPath (Join-Path $Arq "espera-$($x.Name).txt") -Force -ErrorAction SilentlyContinue
    }
}

# Fica para a próxima passagem (o ficheiro fica nas Transferências). Se já espera há mais de
# 30 min, avisa — uma vez por ficheiro — para não ficar parado sem ninguém saber porquê.
function Esperar([string]$motivo) {
    Log "$motivo — não aplico, tento daqui a pouco."
    $marca = Join-Path $Arq "espera-$($f.Name).txt"
    if (((Get-Date) - $f.LastWriteTime).TotalMinutes -ge 30 -and -not (Test-Path -LiteralPath $marca)) {
        Set-Content -LiteralPath $marca -Value $motivo -Encoding UTF8
        Aviso ("A recolha USKids ($($f.Name)) está à espera há mais de 30 minutos:`n$motivo.`n`n" +
            "A tarefa tenta de 10 em 10 minutos e aplica-a sozinha quando isto se resolver. Se continuar, diz ao Claude.") 'Warning'
    }
    exit 0
}

# O git das tarefas: scripts/lib/git-publicar.js (o mesmo do process-draw-inbox.js). Devolve o
# código de saída (0 pronto/enviado · 2 esperar · 1 erro) e o motivo/erro; o resto vai para o registo.
function GitPublicar {
    # O node escreve UTF-8; sem isto os acentos chegavam trocados ao registo («ÔÇª»).
    $antes = [Console]::OutputEncoding
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    try {
        $saida = @(& node (Join-Path $Repo 'scripts\lib\git-publicar.js') --repo $Repo @args 2>&1 | ForEach-Object { "$_" })
        $rc = $LASTEXITCODE
    } finally { [Console]::OutputEncoding = $antes }
    $motivo = ''
    foreach ($l in $saida) {
        if ($l -match '^(ESPERA|ERRO): (.*)$') { $motivo = $Matches[2] }
        elseif ($l -notmatch '^SHA: ') { Log "git: $l" }
    }
    return [pscustomobject]@{ Codigo = $rc; Motivo = $motivo }
}

$Repetir = $false   # true = a falha é de espera (os dados mudaram no GitHub a meio): o ficheiro fica para a próxima
try {
    Log "ficheiro: $($f.Name) ($([math]::Round($f.Length / 1KB)) KB)"

    $j = Get-Content -Raw -Encoding UTF8 $f.FullName | ConvertFrom-Json
    $c = Get-Contagens $j
    $nIns = $c.Ins; $nAlt = $c.Alt; $nRes = $c.Res; $nDraw = $c.Draw; $nNum = $c.Num
    $resumo = Get-ResumoDetalhado $j $c $f.Name
    $recusa = if ($j.recusa) { " A USKids recusou a meio (HTTP $($j.recusa.status)); vai o que veio até aí." } else { '' }
    if ($nIns -eq 0 -and $nRes -eq 0 -and $nDraw -eq 0 -and $nNum -eq 0) {
        Log 'ficheiro sem torneios — nada a aplicar.'
        Arquivar $Arq
        Aviso "O ficheiro da consola não trouxe torneios nenhuns — nada a publicar.$recusa" 'Warning'
        exit 0
    }

    # Dados USKids sem nada por gravar; trazer o GitHub e avançar o main do PC só por fast-forward.
    # Os dados da consola aplicam-se por cima dos ficheiros USKids do PC: têm de ser os do GitHub,
    # senão o commit apagava o que lá entrou entretanto.
    $prep = GitPublicar preparar @Dados
    if ($prep.Codigo -eq 2) { Esperar "dados USKids: $($prep.Motivo)" }
    if ($prep.Codigo -ne 0) { throw "git (preparar): $($prep.Motivo)" }

    Push-Location $Repo
    try {
        if ($nDraw -gt 0) {
            & node scripts/fetch-uskids-draws.js --replay $f.FullName *>> $Log
            if ($LASTEXITCODE -notin 0, 2) { throw "fetch-uskids-draws --replay saiu com $LASTEXITCODE" }
        }
        if ($nNum -gt 0) {
            & node scripts/fetch-uskids-field.js --numeros $f.FullName *>> $Log
            if ($LASTEXITCODE -notin 0, 2) { throw "fetch-uskids-field --numeros saiu com $LASTEXITCODE" }
        }
        if ($nIns -gt 0) {
            & node scripts/fetch-uskids-field.js --replay $f.FullName *>> $Log
            if ($LASTEXITCODE -notin 0, 2) { throw "fetch-uskids-field --replay saiu com $LASTEXITCODE" }
        }
        if ($nRes -gt 0) {
            & node scripts/fetch-uskids-results.js --replay $f.FullName *>> $Log
            if ($LASTEXITCODE -notin 0, 2) { throw "fetch-uskids-results --replay saiu com $LASTEXITCODE" }
        }

        $mudou = G status --porcelain -- $Dados
        if (-not $mudou) {
            Log 'nada de novo para gravar.'
            Arquivar $Arq
            Aviso "Ficheiro aplicado: nada de novo para publicar (a app já tinha tudo).`n`n$resumo"
            exit 0
        }

        # 30 s por teste (o vitest dá 5 s): com o PC ocupado, os testes esgotavam o tempo e a
        # recolha não era publicada (02/12/2026). O npm passa o argumento ao vitest.
        & npm.cmd test -- --testTimeout=30000 *>> $Log
        if ($LASTEXITCODE -ne 0) { Log 'testes falharam — repito uma vez.'; & npm.cmd test -- --testTimeout=30000 *>> $Log }
        if ($LASTEXITCODE -ne 0) { throw 'npm test falhou' }
        & npm.cmd run build *>> $Log
        if ($LASTEXITCODE -ne 0) { throw 'npm run build falhou' }

        # Commit só dos dados, por cima do origin/main, num índice à parte, e push desse commit e de
        # mais nada (nem o que outra conversa tenha preparado no índice, nem commits locais por
        # enviar). Push recusado = o GitHub avançou: refaz por cima. Depois, o main do PC avança
        # por fast-forward, que traz os dados de volta.
        $msg = "data: USKids pela consola do browser ($($f.Name): draws $nDraw, inscritos $nIns, resultados $nRes, números $nNum)"
        $pub = GitPublicar publicar --msg $msg @Dados
        if ($pub.Codigo -eq 2) { $Repetir = $true; throw "dados USKids: $($pub.Motivo)" }
        if ($pub.Codigo -ne 0) { throw "git (publicar): $($pub.Motivo)" }
    } finally { Pop-Location }

    Log "publicado: draws $nDraw, inscritos $nIns torneios ($nAlt alterações), resultados $nRes torneios, números novos $nNum."
    Arquivar $Arq
    Aviso ("Site actualizado com a recolha da consola.`n`n$resumo`n`n" +
        "Daqui a uns minutos já se vê em golf-fpg.vercel.app.")
} catch {
    $msg = $_.Exception.Message
    # Desfazer os dados (só os USKids).
    G checkout -- $Dados | Out-Null
    if ($Repetir) { Esperar $msg }
    Log "ERRO: $msg"
    # Pôr o ficheiro de lado, para não repetir de 10 em 10 minutos.
    Arquivar (Join-Path $Arq 'falhou')
    Aviso ("A recolha USKids NÃO foi publicada: $msg.`n`nO ficheiro ficou em $Arq\falhou\ e o registo em $Log.`nDiz ao Claude para ver.") 'Warning'
    exit 1
}
