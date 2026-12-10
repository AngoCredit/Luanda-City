param(
    [Parameter(Mandatory = $true)]
    [string] $Saida
)

$ErrorActionPreference = 'Stop'
$compilador = Join-Path $env:windir 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if (!(Test-Path -LiteralPath $compilador)) {
    $compilador = Join-Path $env:windir 'Microsoft.NET/Framework/v4.0.30319/csc.exe'
}
if (!(Test-Path -LiteralPath $compilador)) {
    throw 'Compilador C# do .NET Framework indisponível.'
}
$fonte = Join-Path $PSScriptRoot 'LuandaCity.cs'
$saidaAbsoluta = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Saida)
& $compilador /nologo /target:winexe /platform:anycpu /reference:System.Windows.Forms.dll "/out:$saidaAbsoluta" $fonte
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
