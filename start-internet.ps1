param([ValidateRange(1024,65535)][int]$Port=5087)
$ErrorActionPreference='Stop'
$projectRoot=$PSScriptRoot
$mutex=New-Object Threading.Mutex($false,"Local\SkockoInternet$Port")
$locked=$false
try {
    try {$locked=$mutex.WaitOne(0)} catch [Threading.AbandonedMutexException] {$locked=$true}
    if (!$locked) { throw 'Priprema internet veze je vec u toku.' }
    $health=Invoke-RestMethod "http://127.0.0.1:$Port/api/arena/health" -TimeoutSec 10
    if (!$health.ok -or !$health.instanceId) { throw 'Pokreni server preko desktop aplikacije.' }
    function Test-PublicLink($address) {
        try {
            $probe=Invoke-RestMethod "$address/api/arena/health" -TimeoutSec 10
            return $probe.ok -and $probe.instanceId -eq $health.instanceId
        } catch { return $false }
    }
    $data=Join-Path $projectRoot 'BE\arena-data'
    New-Item -ItemType Directory -Path $data -Force | Out-Null
    $stopFile=Join-Path $data "internet-stopped-$Port"
    if (Test-Path -LiteralPath $stopFile) { Remove-Item -LiteralPath $stopFile }
    $connection=Invoke-RestMethod "http://127.0.0.1:$Port/api/arena/connection" -TimeoutSec 15
    if (!$connection.publicMode) { throw 'Pokreni server u javnom Arena rezimu.' }
    if ($connection.publicUrl -and (Test-PublicLink $connection.publicUrl)) {
        Write-Host "Internet igra vec radi: $($connection.publicUrl)"
        exit 0
    }
    $tools=Join-Path $projectRoot '.tools'
    New-Item -ItemType Directory -Path $tools -Force | Out-Null
    $binary=Join-Path $tools 'cloudflared.exe'
    $savedLink=Join-Path $data 'public-link.json'
    if (Test-Path -LiteralPath $savedLink) {
        try {
            $saved=Get-Content -Raw -LiteralPath $savedLink | ConvertFrom-Json
            $owned=Get-Process -Id $saved.pid -ErrorAction Stop
            if ([string]::Equals($owned.Path,$binary,[StringComparison]::OrdinalIgnoreCase)) { Stop-Process -Id $owned.Id -ErrorAction Stop }
        } catch {}
    }
    if (!(Test-Path -LiteralPath $binary)) {
        Write-Host 'Preuzimam zvanicni Cloudflare tunnel alat...'
        $release=Invoke-RestMethod 'https://api.github.com/repos/cloudflare/cloudflared/releases/latest'
        $asset=$release.assets | Where-Object name -eq 'cloudflared-windows-amd64.exe'
        if (!$asset) { throw 'Zvanicni Windows alat nije dostupan.' }
        $download=Join-Path $tools 'cloudflared.download'
        $ProgressPreference='SilentlyContinue'
        Invoke-WebRequest -UseBasicParsing $asset.browser_download_url -OutFile $download
        if ($asset.digest -and $asset.digest.StartsWith('sha256:')) {
            if ((Get-FileHash -LiteralPath $download -Algorithm SHA256).Hash -ne $asset.digest.Substring(7)) { throw 'Provjera preuzetog alata nije prosla.' }
        }
        Move-Item -LiteralPath $download -Destination $binary -Force
    }
    $stamp=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $log=Join-Path $tools "tunnel-$stamp.log"
    $relativeLog=Join-Path '.tools' "tunnel-$stamp.log"
    $process=Start-Process -FilePath $binary -ArgumentList @('tunnel','--no-autoupdate','--protocol','http2','--url',"http://127.0.0.1:$Port",'--logfile',$relativeLog) -WorkingDirectory $projectRoot -WindowStyle Hidden -RedirectStandardOutput ($log+'.out') -RedirectStandardError ($log+'.err') -PassThru
    $deadline=[DateTimeOffset]::UtcNow.AddSeconds(120)
    $publicUrl=$null
    while ([DateTimeOffset]::UtcNow -lt $deadline) {
        if ($process.HasExited) { throw "Internet veza nije pokrenuta. Pogledaj $log" }
        if (Test-Path -LiteralPath $log) {
            $match=[regex]::Match((Get-Content -Raw -LiteralPath $log),'https://[a-z0-9-]+\.trycloudflare\.com')
            if ($match.Success -and (Test-PublicLink $match.Value)) { $publicUrl=$match.Value; break }
        }
        Start-Sleep -Milliseconds 500
    }
    if (!$publicUrl) { Stop-Process -Id $process.Id; throw "Nije dobijen HTTPS link. Pogledaj $log" }
    [IO.File]::WriteAllText($savedLink,(@{url=$publicUrl;pid=$process.Id;port=$Port;startedAt=[DateTimeOffset]::UtcNow.ToString('o')} | ConvertTo-Json))
    Write-Host "IGRA PREKO INTERNETA: $publicUrl"
    Write-Host 'Otvori ovaj link na telefonu i napravi sobu. Racunar mora ostati ukljucen; adresa je privremena.'
} finally { if ($locked) {$mutex.ReleaseMutex()}; $mutex.Dispose() }
