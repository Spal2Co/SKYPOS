# Releasing an update

1. Change code. If the DB schema changed, add `prisma/migrations-sql/NNN_name.sql` (see its README) and update `prisma/schema.prisma`.
2. Bump `version` in `package.json`.
3. Build: `powershell -ExecutionPolicy Bypass -File scripts\build-installer.ps1`
   Output: `dist\SKPPOS-Setup.exe` and `dist\latest.json` (version, URL, SHA256).
4. Publish a GitHub release tagged `v<version>` on `Spal2Co/SKYPOS` and attach **both** files.
5. Shop PCs check `https://github.com/Spal2Co/SKYPOS/releases/latest/download/latest.json` every 6 h
   and install automatically between 01:00 and 05:00. Admin > ตั้งค่าร้าน has an "update now" button.

Config (`C:\ProgramData\SKPPOS\config.env`): `UPDATE_URL=<manifest url>` overrides the source; `UPDATE_URL=` (empty) disables updates.

Safety: SHA256 must match the manifest, download must be https (http only for localhost), DB is copied to `backups\pre-update-*.bak` first.
The installer is not code-signed; protect the GitHub account with 2FA.
