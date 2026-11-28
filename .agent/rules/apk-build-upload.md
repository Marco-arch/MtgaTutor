# Build e Upload do APK (MtgaTutor)

Sempre que o usuário pedir para gerar e enviar o APK do projeto no Windows PowerShell:

1. Use `npm.cmd` e `npx.cmd` (em vez de `npm` / `npx`) por causa da política de execução de scripts do PowerShell.
2. **Antes de compilar**, incremente `versionCode` (+1) e `versionName` (ex.: `"1.1"`, `"1.2"`, ...) em `android/app/build.gradle` para garantir que o Android reconheça como atualização nova e não reaproveite cache antigo.
3. Execute `npm.cmd run build` e **`npx.cmd cap sync android`** (obrigatório para copiar `dist/` para `android/app/src/main/assets/public/`), compile o APK debug com `.\gradlew.bat assembleDebug` e envie para o Telegram com nome versionado (`MtgaTutor-v<versionName>.apk`) para evitar que o Telegram no Android abra um APK antigo em cache com o mesmo nome:

```powershell
Get-Content .env.telegram | ForEach-Object { if ($_ -match '^([^=]+)=(.*)$') { [Environment]::SetEnvironmentVariable($matches[1], $matches[2]) } }; npm.cmd run build; if ($LASTEXITCODE -eq 0) { npx.cmd cap sync android }; if ($LASTEXITCODE -eq 0) { cd android; .\gradlew.bat assembleDebug }; if ($LASTEXITCODE -eq 0) { cd ..; $ver = (Select-String -Path "android\app\build.gradle" -Pattern 'versionName\s+"([^"]+)"').Matches[0].Groups[1].Value; $apkName = "MtgaTutor-v$ver.apk"; Copy-Item "android\app\build\outputs\apk\debug\app-debug.apk" $apkName -Force; Copy-Item $apkName "MtgaTutor.apk" -Force; curl.exe -s -F "chat_id=$env:TELEGRAM_CHAT_ID" -F "document=@$apkName" "https://api.telegram.org/bot$env:TELEGRAM_BOT_TOKEN/sendDocument" }
```

4. Confirme ao usuário a versão gerada (`versionCode` / `versionName`), o nome do arquivo enviado e o status do envio no Telegram.
