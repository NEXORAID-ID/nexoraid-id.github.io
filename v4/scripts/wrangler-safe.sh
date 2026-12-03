#!/usr/bin/env bash
# Audit the same resolved dependency graph that is installed and executed.
set -euo pipefail
work="$(mktemp -d)"
child=""
trap 'rm -rf -- "$work"' EXIT
trap 'if [[ -n "$child" ]]; then kill -TERM "$child" 2>/dev/null || true; wait "$child" || true; fi; exit 143' TERM
trap 'if [[ -n "$child" ]]; then kill -INT "$child" 2>/dev/null || true; wait "$child" || true; fi; exit 130' INT
printf '%s\n' '{"name":"nexoraid-release-tools","version":"1.0.0","private":true,"dependencies":{"wrangler":"4.168.0","playwright":"1.56.1"},"overrides":{"ws":"8.23.0"}}' > "$work/package.json"
npm --prefix "$work" install --package-lock-only --ignore-scripts --no-audit --no-fund >&2
npm --prefix "$work" audit --omit=dev --audit-level=high >&2
if [[ "${1:-}" == --audit-only ]]; then
  [[ "$#" == 1 ]]
  exit 0
fi
npm --prefix "$work" ci --no-audit --no-fund >&2
node -e 'const l=require(process.argv[1]);const ws=Object.entries(l.packages).filter(([p])=>/(^|\/)node_modules\/ws$/.test(p));if(!ws.length||ws.some(([,v])=>v.version!=="8.23.0"))throw Error("Unpatched ws dependency")' "$work/package-lock.json" >&2
# Keep caller cwd/config semantics. npm output goes to stderr for JSON consumers.
# Foreground calls retain stdin for CLI confirmation. Only dev needs an
# asynchronous child so CI can signal the wrapper and stop the local Worker.
if [[ "${1:-}" != dev ]]; then
  "$work/node_modules/.bin/wrangler" "$@"
else
  "$work/node_modules/.bin/wrangler" "$@" <&0 &
  child=$!
  wait "$child"
fi
