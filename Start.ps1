$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Write-Host 'Node.js 20 or newer is required. Install Node.js LTS: winget install OpenJS.NodeJS.LTS' -ForegroundColor Yellow
    exit 1
}
$major = [int]((node -v).TrimStart('v').Split('.')[0])
if ($major -lt 20) { throw 'Please update Node.js to version 20 or newer.' }
$env:PORT = '3000'
$env:HOST = '127.0.0.1'
$url = 'http://127.0.0.1:3000'
Write-Host 'Starting ArenaPass...' -ForegroundColor Cyan
Write-Host 'No npm packages, accounts, API keys or payment credentials required.' -ForegroundColor Gray
$server = Start-Process -FilePath $node.Source -ArgumentList 'server.mjs' -WorkingDirectory $PSScriptRoot -NoNewWindow -PassThru
try {
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        if ($server.HasExited) { throw 'Server stopped during startup. Check if port 3000 is already in use.' }
        try {
            $response = Invoke-WebRequest -Uri "$url/api/catalog" -UseBasicParsing -TimeoutSec 2
            if ($response.StatusCode -eq 200) { $ready = $true; break }
        } catch { Start-Sleep -Milliseconds 250 }
    }
    if (-not $ready) { throw 'ArenaPass did not start. Run node server.mjs to see server logs.' }
    Start-Process $url
    Write-Host "ArenaPass is ready at $url" -ForegroundColor Green
    Write-Host 'Press Ctrl+C to stop the server.' -ForegroundColor Yellow
    Wait-Process -Id $server.Id
} finally {
    if (-not $server.HasExited) { Stop-Process -Id $server.Id -ErrorAction SilentlyContinue }
}
