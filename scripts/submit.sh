#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "$0")" && pwd)"
repo_root="$(cd "$script_dir/.." && pwd)"
cd "$repo_root"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "ERROR: 当前目录不在 Git 仓库中。" >&2
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "ERROR: 仍有未提交改动，请先显式 git add 并 commit。" >&2
  git status --short
  exit 1
fi

commit="$(git rev-parse HEAD)"
branch="$(git branch --show-current)"
remote="$(git remote get-url origin 2>/dev/null || true)"

if [[ -z "$remote" ]]; then
  echo "ERROR: 没有 origin 远端，无法形成有效提交。" >&2
  exit 1
fi

git push origin "$branch"

cat <<EOF
SHIP60_SUBMISSION
repo=$remote
branch=$branch
commit=$commit
submitted_at=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
EOF
