#!/bin/bash
# Sync local code with GitHub repo: PERSONAL-GROWTH

REPO_URL="https://PoojaMaulekhi@github.com/PoojaMaulekhi/PERSONAL-GROWTH.git"
BRANCH="main"
MSG="${1:-Auto sync $(date '+%Y-%m-%d %H:%M')}"

# Pehli baar: git init + remote set
if [ ! -d ".git" ]; then
  git init
  git branch -M "$BRANCH"
  git remote add origin "$REPO_URL"
fi

# Pehle remote ke changes la lo
git pull origin "$BRANCH" --rebase 2>/dev/null

# Local changes add + commit
git add .
git commit -m "$MSG" 2>/dev/null || echo "Koi naya change nahi hai commit ke liye."

# Push
if git push -u origin "$BRANCH"; then
  echo "Sync complete!"
else
  echo "ERROR: git push failed! Check GitHub login/permissions."
  exit 1
fi