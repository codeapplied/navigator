#!/usr/bin/env bash
# The PR reviewers' one allowed command (#1382, from #1379): runs read.ts from its own checkout with no env file,
# so no .env is read. Usage: read.ts's header.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/../.."
exec bun --no-env-file scripts/review/read.ts "$@"
