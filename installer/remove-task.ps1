Stop-ScheduledTask -TaskName 'SKPPOS' -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName 'SKPPOS' -Confirm:$false -ErrorAction SilentlyContinue
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*skppos-server.js*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
