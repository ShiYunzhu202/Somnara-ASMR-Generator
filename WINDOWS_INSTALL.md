# Windows clean installation

This revision uses Node.js' built-in `node:sqlite` module. It does not require
`better-sqlite3`, `node-gyp`, Python, Visual Studio, or the C++ build tools.

## Required runtime

Use Node.js 24 LTS (64-bit). Confirm in PowerShell:

```powershell
node -v
npm -v
```

The Node version should begin with `v24.`.

## Clean reinstall after a failed npm install

Run these commands from the folder that contains `package.json`:

```powershell
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force

if (Test-Path .\node_modules) {
  cmd /c rmdir /s /q node_modules
}

if (Test-Path .\package-lock.json) {
  Remove-Item .\package-lock.json -Force
}

npm cache verify
npm install
Copy-Item .env.example .env -Force
npm run dev
```

Do not run `npm run dev` unless `npm install` finishes successfully.

## Addresses

- Website: http://localhost:5173
- Sleep box dashboard: http://localhost:5173/sleepbox
- API health check: http://localhost:3001/api/health
