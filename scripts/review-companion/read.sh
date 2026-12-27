#!/usr/bin/env bash
# The review companion's one allowed command (#1379): runs read.ts from this repo's own folder, with no env file,
# so nothing in the reviewed checkout (a bunfig.toml preload, a .env) runs. Usage: read.ts's header.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/../.."
exec bun --no-env-file scripts/review-companion/read.ts "$@"
