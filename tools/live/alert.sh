#!/usr/bin/env bash
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
#
# Tell the owner about a scheduled job: a run nobody started is a run nobody looks at. A failure
# opens an issue, assigned to the owner so that GitHub emails them; a failure while it is open adds
# a comment, and the next good run closes it.
#
#   alert.sh <title> <success|failure|...> [file with the run's output]
#
# Needs GH_TOKEN with issues: write, and the variables GitHub Actions sets.
set -euo pipefail
title=$1 result=$2 log=${3:-}
run="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
export TITLE="$title"
open=$(gh api "repos/$GITHUB_REPOSITORY/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100" \
  --jq '[.[] | select(.title == env.TITLE and .pull_request == null)][0].number // empty')

if [ "$result" = success ]; then
  if [ -n "$open" ]; then
    gh api "repos/$GITHUB_REPOSITORY/issues/$open/comments" -f body="Working again: $run" --silent
    gh api -X PATCH "repos/$GITHUB_REPOSITORY/issues/$open" -f state=closed -f state_reason=completed --silent
    echo "closed issue $open"
  fi
  exit 0
fi

body="This run failed: $run"
if [ -n "$log" ] && [ -s "$log" ]; then
  body+=$'\n\n```\n'"$(tail -n 40 "$log" | cut -c1-300)"$'\n```'
fi
if [ -n "$open" ]; then
  gh api "repos/$GITHUB_REPOSITORY/issues/$open/comments" -f body="$body" --silent
  echo "added to issue $open"
else
  body+=$'\n\nThe next run that works closes this issue.'
  gh api "repos/$GITHUB_REPOSITORY/issues" -f title="$title" -f body="$body" -f "assignees[]=$GITHUB_REPOSITORY_OWNER" --jq '"opened issue \(.number)"'
fi
