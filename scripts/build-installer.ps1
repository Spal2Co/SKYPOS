# Builds dist\SKPPOS-Setup.exe (needs Node + Inno Setup 6 on the build machine only)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
npx prisma generate
[IO.File]::WriteAllText("$root\prisma\init.sql", ((npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script) -join "`n"), (New-Object Text.UTF8Encoding($false)))
npx next build
Remove-Item dist -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory dist\app | Out-Null
Copy-Item .next\standalone\* dist\app -Recurse -Force
Copy-Item .next\standalone\.next dist\app\.next -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory dist\app\.next -Force | Out-Null
Copy-Item .next\static dist\app\.next\static -Recurse -Force
New-Item -ItemType Directory dist\app\prisma -Force | Out-Null
Copy-Item prisma\init.sql dist\app\prisma\init.sql
Copy-Item prisma\migrations-sql dist\app\prisma\migrations-sql -Recurse -Force
Copy-Item skppos-server.js dist\app\
Remove-Item dist\app\.env -Force -ErrorAction SilentlyContinue
Copy-Item (Get-Command node).Source dist\node.exe
$iscc = "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
if (-not (Test-Path $iscc)) { $iscc = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe" }
$ver = (Get-Content package.json -Raw | ConvertFrom-Json).version
& $iscc "/DAppVer=$ver" installer\skppos.iss

# Update manifest: upload SKPPOS-Setup.exe and latest.json to the GitHub release tagged v$ver
$exe = "dist\SKPPOS-Setup.exe"
$sha = (Get-FileHash $exe -Algorithm SHA256).Hash.ToLower()
$url = "https://github.com/Spal2Co/SKYPOS/releases/download/v$ver/SKPPOS-Setup.exe"
$json = @{ version = $ver; url = $url; sha256 = $sha } | ConvertTo-Json
[IO.File]::WriteAllText("$root\dist\latest.json", $json, (New-Object Text.UTF8Encoding($false)))
Write-Host "Version $ver  sha256 $sha"
Write-Host "Publish: GitHub release v$ver with dist\SKPPOS-Setup.exe and dist\latest.json"
