param([ValidateRange(1024,65535)][int]$Port=5087)
$ErrorActionPreference='Stop'
$mutex=New-Object Threading.Mutex($false,"Local\SkockoInternetWatch$Port")
$locked=$false
$stopFile=Join-Path $PSScriptRoot "BE\arena-data\internet-stopped-$Port"
try {
    try { $locked=$mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $locked=$true }
    if (!$locked) { return }
    $misses=0
    while (!(Test-Path -LiteralPath $stopFile)) {
        Start-Sleep -Seconds 30
        if (Test-Path -LiteralPath $stopFile) { break }
        try {
            $connection=Invoke-RestMethod "http://localhost:$Port/api/arena/connection" -TimeoutSec 10
            if ($connection.publicUrl) { $misses=0; continue }
            $misses++
            # Avoid changing the invitation after a single transient failure.
            if ($misses -lt 3) { continue }
            & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'start-internet.ps1') -Port $Port
            $misses=0
        } catch {
            try { $null=Invoke-RestMethod "http://localhost:$Port/api/arena/health" -TimeoutSec 5 }
            catch { break }
        }
    }
} finally { if ($locked) { $mutex.ReleaseMutex() }; $mutex.Dispose() }
