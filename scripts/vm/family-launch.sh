#!/bin/bash
# Starts a chat its parent launched, and records it as the launch's child (#883): this shell's
# process id and start time become Claude's by exec, so the record names the very chat in the pane.
# The record is written once per launch (family.ts child), never on a restart of the same pane.
#
#   NAVI_LAUNCH=<id> family-launch.sh claude <args>
#
# No NAVI_LAUNCH, or a record that fails to write: Claude starts all the same.
[ -z "${NAVI_LAUNCH:-}" ] || bun "$(dirname "$(readlink -f "$0")")/family.ts" child "$NAVI_LAUNCH" $$ >/dev/null 2>&1 || true
exec "$@"
