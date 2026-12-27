#!/bin/sh
# Packs the plugin as release/novaplex-tektite.zip, ready to import in a panel.
set -e
cd "$(dirname "$0")"

# Pelican expects a folder named like the plugin id. Some older versions take that name from the ZIP file.
id=novaplex-tektite
version=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' plugin.json)
work=$(mktemp -d)
trap 'rm -r "$work"' EXIT
mkdir -p release "$work/$id"
cp -r plugin.json README.md LICENSE config lang resources src "$work/$id/"
(cd "$work" && zip -qrX - "$id") > "release/$id.zip"
echo "Packed: release/$id.zip (version $version, $(du -k "release/$id.zip" | cut -f1) kB)"
