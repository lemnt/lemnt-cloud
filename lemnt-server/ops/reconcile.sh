#!/bin/sh
# 由调度系统监控退出状态。参数透传 mysql，例如 --login-path=lemnt-audit。
set -eu
result=$(mysql "$@" --batch --skip-column-names < "$(dirname "$0")/reconcile.sql") || exit 1
if [ -n "$result" ]; then
    printf '%s\n' "$result" >&2
    exit 2
fi
