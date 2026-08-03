#!/usr/bin/env bash
set -euo pipefail

fail=0

check_command() {
  if command -v "$1" >/dev/null 2>&1; then
    printf 'PASS  %-18s %s\n' "$1" "$("$1" --version 2>&1 | head -n 1)"
  else
    printf 'FAIL  %-18s not found\n' "$1"
    fail=1
  fi
}

check_command git
check_command docker

if docker compose version >/dev/null 2>&1; then
  printf 'PASS  %-18s %s\n' "docker compose" "$(docker compose version)"
else
  printf 'FAIL  %-18s unavailable\n' "docker compose"
  fail=1
fi

if docker info >/dev/null 2>&1; then
  printf 'PASS  %-18s running\n' "Docker daemon"
else
  printf 'FAIL  %-18s not running\n' "Docker daemon"
  fail=1
fi

if docker image inspect node:22-alpine >/dev/null 2>&1; then
  printf 'PASS  %-18s cached\n' "node:22-alpine"
else
  printf 'WARN  %-18s not cached\n' "node:22-alpine"
  echo "      赛前请执行：docker pull node:22-alpine"
fi

if [[ "$fail" -ne 0 ]]; then
  echo
  echo "环境检查未通过，请在赛前解决以上 FAIL。"
  exit 1
fi

echo
echo "环境检查通过。赛前可执行 docker compose build 验证公开环境；"
echo "14:00 前不要实现题目核心功能。"
