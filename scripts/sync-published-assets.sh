#!/bin/sh
# Pre-deploy guard (issue #18).
#
# npm run deploy builds dist/ from src/assets/, so the committed copies of
# tmb-data.json and tmb-item-notes.csv would overwrite the snapshots the
# tmb-import job publishes straight onto gh-pages - silently reverting live
# data to whatever was last committed.
#
# Before building, pull the published copies back in. No auth needed: the
# repo is public, so the gh-pages branch is world-readable. (Discord auth is
# only required by tmb-import when it scrapes TMB itself.)
set -eu

RAW="https://raw.githubusercontent.com/bffs-wow/loot/gh-pages/assets"
DEST="src/assets"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# tmb-data.json is required: without it the app has nothing to render, so a
# failed fetch must abort the deploy rather than publish an empty page.
if ! curl -fsSL "$RAW/tmb-data.json" -o "$TMP/tmb-data.json"; then
  echo "sync-published-assets: could not fetch published tmb-data.json; aborting deploy" >&2
  exit 1
fi

# Item notes are optional until the importer publishes them (issue #13).
if curl -fsSL "$RAW/tmb-item-notes.csv" -o "$TMP/tmb-item-notes.csv"; then
  : # fetched
else
  echo "sync-published-assets: no published item notes yet; leaving local copy untouched"
  rm -f "$TMP/tmb-item-notes.csv"
fi

mv "$TMP/tmb-data.json" "$DEST/tmb-data.json"
[ -f "$TMP/tmb-item-notes.csv" ] && mv "$TMP/tmb-item-notes.csv" "$DEST/tmb-item-notes.csv"

echo "sync-published-assets: using published snapshots ($(wc -c < "$DEST/tmb-data.json") bytes)"
