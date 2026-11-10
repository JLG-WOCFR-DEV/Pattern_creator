#!/usr/bin/env bash
# Local quality gate (R0) — the reference gate for this repository.
# .github/workflows/ci.yml exists, but GitHub Actions is disabled on the
# repository, so nothing runs remotely; re-enabling it is a maintainer setting.
# Runs `npm run check` then `npm run smoke:all`.
# Reports land in output/local-ci/<stamp>/ (gitignored).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

export CI="${CI:-1}"

STAMP="$(date +%Y-%m-%dT%H-%M-%S)"
REPORT_DIR="$ROOT/output/local-ci/$STAMP"
mkdir -p "$REPORT_DIR"

LOG="$REPORT_DIR/log.txt"
EXIT_CODE=0

log() {
  printf '%s\n' "$*" | tee -a "$LOG"
}

finish() {
  printf '%s\n' "$EXIT_CODE" >"$REPORT_DIR/exit-code.txt"
  log "local-ci done exit=$EXIT_CODE report=$REPORT_DIR"
  if [ "$EXIT_CODE" -ne 0 ] && [ -d "$ROOT/test-results" ]; then
    cp -R "$ROOT/test-results" "$REPORT_DIR/test-results" || true
    log "copied test-results/"
  fi
}

trap finish EXIT

run_step() {
  local label="$1"
  shift
  log "=== $label ==="
  if "$@" >>"$LOG" 2>&1; then
    log "OK: $label"
    return 0
  else
    local code=$?
    log "FAIL: $label (exit $code)"
    EXIT_CODE=$code
    return 0
  fi
}

log "local-ci start $(date -u +%Y-%m-%dT%H:%M:%SZ)"
log "root=$ROOT"
log "node=$(command -v node || true) $(node -v 2>/dev/null || true)"

run_step "npm run check" npm run check
if [ "$EXIT_CODE" -eq 0 ]; then
  run_step "npm run smoke:all" npm run smoke:all
fi
if [ "$EXIT_CODE" -eq 0 ] && [ "${LOCAL_CI_SCREENSHOTS:-}" = 1 ]; then
  run_step "screenshots" npm run screenshots
fi

exit "$EXIT_CODE"
