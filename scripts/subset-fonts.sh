#!/bin/sh
# Cuts the four small first-screen fonts out of the full ones. Run again when the text of the first screen changes.
# Needs uv. The full fonts are OFL; see public/fonts/OFL-*.txt.
set -e
cd "$(dirname "$0")/../src/landing/fonts"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
ft() { uvx --from 'fonttools[woff]' "$@"; }
cut() { # source axis-value text output
  ft fonttools varLib.instancer "$1.woff2" "wght=$2" -o "$T/f.ttf" -q
  ft pyftsubset "$T/f.ttf" --text="$3" --layout-features='kern,liga,lnum,ccmp' --flavor=woff2 --output-file="$4.woff2"
}
cut imbue 560 'justusepostgres' t560
cut imbue 420 'One database, fewer moving parts.' t420
cut piazzolla 400 "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,;:-–_’↓+&()/" p400
cut piazzolla 600 'See the projects' p600
