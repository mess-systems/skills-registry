#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Commit registry/ to the default branch and push each generated marketplace
# to its own repository. Catalog publication is done by the calling workflow.
#
# Required environment:
#   MARKETPLACE_TOKEN     token that may write the marketplace repositories
#   MARKETPLACE_GIT_BASE  git base URL, for example https://github.com/example-org
# Optional:
#   DEFAULT_BRANCH        branch that receives registry/ (default: main)
set -euo pipefail

: "${MARKETPLACE_TOKEN:?set MARKETPLACE_TOKEN to the bot token that writes marketplace repositories}"
: "${MARKETPLACE_GIT_BASE:?set MARKETPLACE_GIT_BASE, for example https://github.com/example-org}"

branch="${DEFAULT_BRANCH:-main}"
git add registry
if git diff --cached --quiet; then
  echo "registry/ is unchanged"
else
  git -c user.name="skills-registry-ci" -c user.email="skills-registry-ci@users.noreply.github.com" \
    commit -s -m "chore: record skill releases"
  git push origin "HEAD:refs/heads/${branch}"
fi

auth_header="Authorization: Basic $(printf 'x-access-token:%s' "$MARKETPLACE_TOKEN" | base64 -w0)"

for dir in generated/marketplaces/*; do
  name="$(basename "$dir")"
  [ "$name" = "_admin" ] && continue
  [ -d "$dir" ] || continue
  tmp="$(mktemp -d)"
  remote="${MARKETPLACE_GIT_BASE%/}/${name}.git"
  if ! git -c http.extraheader="$auth_header" clone --depth 1 "$remote" "$tmp/repo"; then
    mkdir -p "$tmp/repo"
    git -C "$tmp/repo" init -b "$branch"
    git -C "$tmp/repo" remote add origin "$remote"
  fi
  find "$tmp/repo" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
  cp -a "$dir"/. "$tmp/repo"/
  git -C "$tmp/repo" add -A
  if git -C "$tmp/repo" diff --cached --quiet; then
    echo "marketplace $name is unchanged"
  else
    git -C "$tmp/repo" -c user.name="skills-registry-ci" -c user.email="skills-registry-ci@users.noreply.github.com" \
      commit -s -m "chore: publish marketplace $name"
    git -C "$tmp/repo" -c http.extraheader="$auth_header" push origin "HEAD:refs/heads/${branch}"
  fi
  rm -rf "$tmp"
done
