# diagnostico.ps1
# Diagnóstico só de leitura: onde é que cada launcher guarda os jogos.
# Não altera o registo, não toca nos jogos nem nos ficheiros de login.
# Único output: diagnostico.json no Ambiente de trabalho.

$ErrorActionPreference = 'Stop'

# Corre uma secção isolada: se falhar (chave em falta, pasta desligada, ficheiro partido),
# devolve $null em vez de parar o script.
function Invoke-Secao {
    param(
        [string]$Nome,
        [scriptblock]$Bloco
    )
    try {
        return & $Bloco
    }
    catch {
        Write-Warning "Secção '$Nome' ignorada: $($_.Exception.Message)"
        return $null
    }
}

# ---------- Steam ----------
$steam = Invoke-Secao 'steam' {
    $caminhoSteam = (Get-ItemProperty -Path 'HKCU:\Software\Valve\Steam' -Name SteamPath).SteamPath
    $ficheiroVdf = Join-Path $caminhoSteam 'steamapps\libraryfolders.vdf'

    $conteudoVdf = $null
    $pastas = @(Join-Path $caminhoSteam 'steamapps')
    if (Test-Path -LiteralPath $ficheiroVdf) {
        $conteudoVdf = Get-Content -LiteralPath $ficheiroVdf -Raw -Encoding UTF8
        # Cada biblioteca extra aparece como "path"  "D:\\SteamLibrary" (barras duplicadas no VDF)
        $correspondencias = [regex]::Matches($conteudoVdf, '"path"\s+"([^"]+)"')
        foreach ($m in $correspondencias) {
            $pastas += (Join-Path ($m.Groups[1].Value -replace '\\\\', '\') 'steamapps')
        }
    }

    $bibliotecas = @()
    foreach ($pasta in ($pastas | Select-Object -Unique)) {
        $existe = Test-Path -LiteralPath $pasta
        $manifestos = @()
        if ($existe) {
            # Só os nomes dos ficheiros, nunca o conteúdo
            $manifestos = @(Get-ChildItem -LiteralPath $pasta -Filter 'appmanifest_*.acf' -File -ErrorAction SilentlyContinue |
                ForEach-Object { $_.Name })
        }
        $bibliotecas += [ordered]@{
            caminho    = $pasta
            existe     = $existe
            manifestos = $manifestos
        }
    }

    [ordered]@{
        SteamPath        = $caminhoSteam
        libraryfolders   = $conteudoVdf
        bibliotecas      = $bibliotecas
    }
}

# ---------- Epic ----------
$epic = Invoke-Secao 'epic' {
    $pastaManifestos = 'C:\ProgramData\Epic\EpicGamesLauncher\Data\Manifests'
    $itens = @(Get-ChildItem -LiteralPath $pastaManifestos -Filter '*.item' -File -ErrorAction SilentlyContinue)

    $primeiro = $null
    if ($itens.Count -gt 0) {
        try {
            $dados = Get-Content -LiteralPath $itens[0].FullName -Raw -Encoding UTF8 | ConvertFrom-Json
            # Só estas chaves do primeiro manifesto
            $primeiro = [ordered]@{
                DisplayName      = $dados.DisplayName
                AppName          = $dados.AppName
                CatalogNamespace = $dados.CatalogNamespace
                CatalogItemId    = $dados.CatalogItemId
                InstallLocation  = $dados.InstallLocation
                LaunchExecutable = $dados.LaunchExecutable
            }
        }
        catch {
            Write-Warning "Manifesto Epic ilegível: $($_.Exception.Message)"
        }
    }

    [ordered]@{
        manifestos         = @($itens | ForEach-Object { $_.Name })
        primeiro_manifesto = $primeiro
    }
}

# ---------- Ubisoft Connect ----------
$ubisoft = Invoke-Secao 'ubisoft' {
    $chave = 'HKLM:\SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs'
    if (-not (Test-Path -LiteralPath $chave)) {
        return @()
    }
    @(Get-ChildItem -LiteralPath $chave | ForEach-Object {
        $propriedades = Get-ItemProperty -LiteralPath $_.PSPath
        [ordered]@{
            subchave   = $_.PSChildName
            InstallDir = $propriedades.InstallDir
        }
    })
}

# ---------- GOG Galaxy ----------
$gog = Invoke-Secao 'gog' {
    $chave = 'HKLM:\SOFTWARE\WOW6432Node\GOG.com\Games'
    if (-not (Test-Path -LiteralPath $chave)) {
        return @()
    }
    @(Get-ChildItem -LiteralPath $chave | ForEach-Object {
        $propriedades = Get-ItemProperty -LiteralPath $_.PSPath
        [ordered]@{
            subchave = $_.PSChildName
            gameName = $propriedades.gameName
            path     = $propriedades.path
            exe      = $propriedades.exe
            gameID   = $propriedades.gameID
        }
    })
}

# ---------- EA app / Origin ----------
$ea = Invoke-Secao 'ea' {
    $chave = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall'
    if (-not (Test-Path -LiteralPath $chave)) {
        return @()
    }
    $entradas = @()
    foreach ($item in (Get-ChildItem -LiteralPath $chave)) {
        $propriedades = Get-ItemProperty -LiteralPath $item.PSPath
        if ($propriedades.Publisher -notlike '*Electronic Arts*') {
            continue
        }
        $localInstalacao = $propriedades.InstallLocation
        $installerDataExiste = $null
        if (-not [string]::IsNullOrWhiteSpace($localInstalacao)) {
            # Só verifica a existência do ficheiro, não o lê
            $installerDataExiste = Test-Path -LiteralPath (Join-Path $localInstalacao '__Installer\installerdata.xml')
        }
        $entradas += [ordered]@{
            subchave                = $item.PSChildName
            DisplayName             = $propriedades.DisplayName
            Publisher               = $propriedades.Publisher
            InstallLocation         = $localInstalacao
            installerdata_existe    = $installerDataExiste
        }
    }
    @($entradas)
}

# ---------- Resultado ----------
$resultado = [ordered]@{
    gerado_em = (Get-Date).ToString('s')
    steam     = $steam
    epic      = $epic
    ubisoft   = $ubisoft
    gog       = $gog
    ea        = $ea
}

$destino = Join-Path ([Environment]::GetFolderPath('Desktop')) 'diagnostico.json'

try {
    $json = $resultado | ConvertTo-Json -Depth 6
    $codificacao = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($destino, $json, $codificacao)
    Write-Host "Diagnóstico guardado em: $destino"
}
catch {
    Write-Error "Não foi possível guardar o diagnóstico em '$destino': $($_.Exception.Message)"
}
