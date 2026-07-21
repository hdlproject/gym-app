#!/bin/sh
set -eu

MODE="preview"

case "${1:-}" in
  --build)
    MODE="build"
    ;;
  --deploy)
    MODE="deploy"
    ;;
  ""|--preview)
    MODE="preview"
    ;;
  *)
    echo "Usage: npm run cf:build | npm run cf:preview | npm run cf:deploy"
    echo "       scripts/deploy-cloudflare.sh [--build|--preview|--deploy]"
    exit 2
    ;;
esac

# proxy.ts is the Node-runtime entrypoint Vercel/next dev use. Cloudflare's
# opennextjs adapter doesn't support Next 16's Node-only proxy.ts yet, so we
# swap in a throwaway middleware.ts (deprecated convention, still Edge) for
# this build only. Next.js errors if both files exist, so proxy.ts is moved
# aside and restored on exit.
cleanup() { rm -f middleware.ts; mv -f proxy.ts.bak proxy.ts; }
trap cleanup EXIT

mv proxy.ts proxy.ts.bak
sed 's/export async function proxy/export async function middleware/' proxy.ts.bak > middleware.ts

echo "Building for Cloudflare..."
npx opennextjs-cloudflare build

case "$MODE" in
  build)
    ;;
  deploy)
    echo "Deploying to Cloudflare..."
    npx opennextjs-cloudflare deploy
    ;;
  preview)
    echo "Previewing Cloudflare build locally..."
    npx opennextjs-cloudflare preview
    ;;
esac
