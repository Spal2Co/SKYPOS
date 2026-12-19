# Turns on access from outside the shop: installs Tailscale and publishes SKPPOS with Funnel (HTTPS).
# Funnel points at the tunnel-only port (8081), which the server never treats as inside the shop.
$ErrorActionPreference = 'Stop'
$TunnelPort = 8081

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole('Administrators')) {
  Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  return
}

try {
  $ts = Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe'
  if (-not (Test-Path $ts)) {
    Write-Host 'กำลังดาวน์โหลด Tailscale...'
    $msi = Join-Path $env:TEMP 'tailscale-setup.msi'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest 'https://pkgs.tailscale.com/stable/tailscale-setup-latest-amd64.msi' -OutFile $msi -UseBasicParsing
    $sig = Get-AuthenticodeSignature $msi
    if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Tailscale') { throw 'ไฟล์ Tailscale ไม่ได้ลงลายเซ็นที่ถูกต้อง' }
    $p = Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /qn /norestart" -Wait -PassThru
    if ($p.ExitCode -notin 0, 3010) { throw "ติดตั้ง Tailscale ไม่สำเร็จ ($($p.ExitCode))" }
    Start-Sleep 5
  }

  Write-Host 'ล็อกอิน Tailscale ในเบราว์เซอร์ที่เปิดขึ้น (หรือเปิดลิงก์ที่แสดงด้านล่าง)'
  & $ts up --unattended          # unattended: keeps running when nobody is logged in to Windows
  if ($LASTEXITCODE) { throw 'ล็อกอิน Tailscale ไม่สำเร็จ' }

  Write-Host 'กำลังเปิด Funnel (ถ้ามีลิงก์ให้อนุญาต ให้เปิดแล้วกดอนุญาต)'
  & $ts funnel --bg $TunnelPort
  if ($LASTEXITCODE) { throw 'เปิด Funnel ไม่สำเร็จ' }

  $name = (& $ts status --json | ConvertFrom-Json).Self.DNSName.TrimEnd('.')
  $url = "https://$name"
  Set-Content (Join-Path $env:ProgramData 'SKPPOS\remote-url.txt') $url -Encoding ascii
  Write-Host ""
  Write-Host "ลิงก์ใช้งานนอกร้าน: $url" -ForegroundColor Green
  Write-Host 'อย่าลืมตั้ง PIN ที่ ผู้ดูแล > ตั้งค่าร้าน'
} catch {
  Write-Host "ไม่สำเร็จ: $($_.Exception.Message)" -ForegroundColor Red
}
Read-Host 'กด Enter เพื่อปิด'
