#!/bin/sh
set -eu

MODE="preview"

case "${1:-}" in
  --prod|--production)
    MODE="production"
    ;;
  ""|--preview)
    MODE="preview"
    ;;
  *)
    echo "Usage: npm run deploy:preview | npm run deploy:prod"
    echo "       scripts/deploy-vercel.sh [--preview|--prod]"
    exit 2
    ;;
esac

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is required. Use your production Neon/Postgres connection string."
  exit 1
fi

if [ -z "${AUTH_SESSION_SECRET:-}" ]; then
  echo "AUTH_SESSION_SECRET is required for deployed login sessions."
  exit 1
fi

echo "Checking TypeScript..."
npm run typecheck

echo "Checking lint..."
npm run lint

echo "Building Next.js app..."
npm run build

echo "Applying database migrations..."
npm run db:migrate

if [ "$MODE" = "production" ]; then
  echo "Deploying production to Vercel..."
  npx vercel deploy --prod
else
  echo "Deploying preview to Vercel..."
  npx vercel deploy
fi
