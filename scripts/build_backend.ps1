# Empacota a API local em um executável único (sidecar do Tauri).
$raiz = Split-Path $PSScriptRoot -Parent
Set-Location $raiz
& .\.venv\Scripts\python.exe -m PyInstaller --noconfirm --onefile --name irfacil-backend `
  --add-data "knowledge\official_sources\links.json;knowledge\official_sources" --add-data "knowledge\faq.json;knowledge" --add-data "PRIVACY.md;." --add-data "TERMOS.md;." `
  --collect-submodules uvicorn --hidden-import uiautomation --collect-all comtypes `
  app\backend\serve.py
$dest = "app\desktop\src-tauri\binaries"
New-Item -ItemType Directory -Force $dest | Out-Null
Copy-Item dist\irfacil-backend.exe "$dest\irfacil-backend-x86_64-pc-windows-msvc.exe" -Force
