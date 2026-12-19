#ifndef AppVer
  #define AppVer "1.0.0"
#endif
#define AppName "SKPPOS"
#define Port "8080"

[Setup]
AppId={{6B1F3C52-7A0E-4E55-9C61-5A9905AA0001}
AppName={#AppName} ระบบขายหน้าร้าน
AppVersion={#AppVer}
DefaultDirName={autopf}\SKPPOS
DefaultGroupName=SKPPOS
OutputDir=..\dist
OutputBaseFilename=SKPPOS-Setup
Compression=lzma2
SolidCompression=yes
PrivilegesRequired=admin
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
UninstallDisplayName=SKPPOS ระบบขายหน้าร้าน

[Files]
Source: "..\dist\node.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\dist\app\*"; DestDir: "{app}\app"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "run.cmd"; DestDir: "{app}"; Flags: ignoreversion
Source: "install-task.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "remove-task.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "remote-setup.ps1"; DestDir: "{app}"; Flags: ignoreversion

[Dirs]
Name: "{commonappdata}\SKPPOS"

[Icons]
; Cashier shortcut: Edge app window, prints receipts straight to the default printer (no dialog)
Name: "{commondesktop}\SKPPOS (หน้าขาย)"; Filename: "{commonpf32}\Microsoft\Edge\Application\msedge.exe"; Parameters: "--kiosk-printing --app=http://localhost:{#Port}/"
Name: "{commonprograms}\SKPPOS\SKPPOS (หน้าขาย)"; Filename: "{commonpf32}\Microsoft\Edge\Application\msedge.exe"; Parameters: "--kiosk-printing --app=http://localhost:{#Port}/"
Name: "{commonprograms}\SKPPOS\เปิดใช้นอกร้าน"; Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\remote-setup.ps1"""
Name: "{commonprograms}\SKPPOS\โฟลเดอร์ข้อมูลและสำรอง"; Filename: "{commonappdata}\SKPPOS"

[Run]
Filename: "netsh"; Parameters: "advfirewall firewall delete rule name=""SKPPOS"""; Flags: runhidden
Filename: "netsh"; Parameters: "advfirewall firewall add rule name=""SKPPOS"" dir=in action=allow protocol=TCP localport={#Port} profile=private,domain"; Flags: runhidden
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\install-task.ps1"" -AppDir ""{app}"""; Flags: runhidden; StatusMsg: "กำลังเริ่มระบบ..."
; Optional, interactive installs only (needs the owner to sign in to Tailscale in a browser)
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\remote-setup.ps1"""; Description: "เปิดใช้งานจากนอกร้าน (ต้องมีอินเทอร์เน็ตและบัญชี Tailscale)"; Flags: postinstall skipifsilent unchecked nowait

[UninstallRun]
Filename: "{commonpf64}\Tailscale\tailscale.exe"; Parameters: "funnel reset"; Flags: runhidden skipifdoesntexist; RunOnceId: "FunnelOff"
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\remove-task.ps1"""; Flags: runhidden; RunOnceId: "RemoveTask"
Filename: "netsh"; Parameters: "advfirewall firewall delete rule name=""SKPPOS"""; Flags: runhidden; RunOnceId: "RemoveFw"

[Code]
var
  PwPage: TInputQueryWizardPage;

// Stop the running service first, otherwise node.exe / DLLs are locked and the upgrade fails
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Rc: Integer;
  Script: String;
begin
  Script := ExpandConstant('{app}\remove-task.ps1');
  if FileExists(Script) then
    Exec('powershell.exe', '-NoProfile -ExecutionPolicy Bypass -File "' + Script + '"', '', SW_HIDE, ewWaitUntilTerminated, Rc);
  Sleep(1500);
  Result := '';
end;

// If anything failed, never leave the shop without a running system
procedure DeinitializeSetup;
var
  Rc: Integer;
begin
  Exec('powershell.exe', '-NoProfile -Command "Start-ScheduledTask -TaskName ''SKPPOS'' -ErrorAction SilentlyContinue"', '', SW_HIDE, ewWaitUntilTerminated, Rc);
end;

function ConfigPath: String;
begin
  Result := ExpandConstant('{commonappdata}\SKPPOS\config.env');
end;

procedure InitializeWizard;
begin
  PwPage := CreateInputQueryPage(wpSelectDir, 'รหัสผ่านผู้ดูแล', 'ตั้งรหัสผ่านสำหรับเข้าเมนูผู้ดูแล (ชื่อผู้ใช้: admin)', 'พนักงานขายไม่ต้องใช้รหัสผ่าน ใช้เฉพาะเมนูจัดการสินค้า/สต็อก/รายงาน');
  PwPage.Add('รหัสผ่านผู้ดูแล (อย่างน้อย 8 ตัวอักษร):', True);
  PwPage.Add('ยืนยันรหัสผ่าน:', True);
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  // Upgrade: keep the existing password
  Result := (PageID = PwPage.ID) and FileExists(ConfigPath);
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID = PwPage.ID then
  begin
    if Length(PwPage.Values[0]) < 8 then begin MsgBox('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร', mbError, MB_OK); Result := False; end
    else if PwPage.Values[0] <> PwPage.Values[1] then begin MsgBox('รหัสผ่านทั้งสองช่องไม่ตรงกัน', mbError, MB_OK); Result := False; end;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Rc: Integer;
  Lines: TArrayOfString;
begin
  // no password typed (silent update): write nothing, so a later manual install still asks
  if (CurStep = ssInstall) and (not FileExists(ConfigPath)) and (PwPage.Values[0] <> '') then
  begin
    // [Dirs] has not run yet at this step
    ForceDirectories(ExtractFileDir(ConfigPath));
    SetArrayLength(Lines, 3);
    Lines[0] := 'ADMIN_USERNAME=admin';
    Lines[1] := 'ADMIN_PASSWORD=' + PwPage.Values[0];
    Lines[2] := 'PORT={#Port}';
    // UTF-8, the server reads it as such
    if not SaveStringsToUTF8File(ConfigPath, Lines, False) then
      RaiseException('บันทึกรหัสผ่านไม่สำเร็จ: ' + ConfigPath);
    // only SYSTEM and Administrators may read the password file
    Exec('icacls.exe', '"' + ConfigPath + '" /inheritance:r /grant:r SYSTEM:F Administrators:F', '', SW_HIDE, ewWaitUntilTerminated, Rc);
  end;
  // never show a dialog during silent/automatic updates, it would hang the update
  if (CurStep = ssPostInstall) and (not WizardSilent) then
    MsgBox('ติดตั้งเสร็จแล้ว' + #13#10 + #13#10 +
      'เครื่องนี้: เปิดไอคอน "SKPPOS (หน้าขาย)" บนเดสก์ท็อป' + #13#10 +
      'เครื่องอื่น/มือถือ (ต่อ Wi-Fi ร้าน): เปิดเบราว์เซอร์ไปที่' + #13#10 +
      '  http://' + GetComputerNameString + ':{#Port}' + #13#10 + #13#10 +
      'ข้อมูลและไฟล์สำรองอัตโนมัติอยู่ที่ C:\ProgramData\SKPPOS', mbInformation, MB_OK);
end;
