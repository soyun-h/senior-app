#!/usr/bin/env bash
set -euo pipefail
app_dir="$(cd "$(dirname "$0")/../.." && pwd)"
stage="$(mktemp -d "$(dirname "$app_dir")/.onboarding-preview.XXXXXX")"
trap 'rm -rf -- "$stage"' EXIT
cd "$app_dir"
cp -R app.json package.json tsconfig.json assets shared src dev "$stage/"
ln -s "$app_dir/node_modules" "$stage/node_modules"
cd "$stage"
node -e "const fs = require('node:fs'); const p = require('./package.json'); p.main = 'dev/onboarding/index.tsx'; fs.writeFileSync('package.json', JSON.stringify(p));"
export EXPO_NO_DOTENV=1 EXPO_NO_TELEMETRY=1 CI=1
export EXPO_PUBLIC_SUPABASE_URL='' EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=''
export EXPO_PUBLIC_WEATHER_MODE=live
export EXPO_PUBLIC_WEATHER_API_URL=https://onboarding-preview.invalid/weather
./node_modules/.bin/expo export --platform web --max-workers 2 --output-dir "${1:?Pass an absolute directory for the local preview Web export}"
