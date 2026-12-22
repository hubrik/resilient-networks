#!/bin/sh
# Makes the offline map of one area and uploads it to the project's storage
# (bucket "maps"), where the app downloads it from. Run on a computer with
# internet access, from the repository folder:
#
#   sh scripts/make-map.sh                       # the Kootenays (RDCK)
#   PROJECT=<ref> sh scripts/make-map.sh         # another Supabase project
#   UPLOAD=0 sh scripts/make-map.sh              # make the files only
#
# Safe to run again, also when an earlier run stopped part way.
#
# Needs: curl, unzip, node, and `npx supabase@3.7.0 login` once, on its own (for the upload).
# Map data: OpenStreetMap, via the Protomaps daily build (ODbL).
set -e
ID=${ID:-ca-bc-rdck}
NAME=${NAME:-Kootenays (RDCK)}
BBOX=${BBOX:--118.4,49.0,-116.0,50.95}
MAXZOOM=${MAXZOOM:-14}
PROJECT=${PROJECT:-pikrboawcutdgprcktaq}
PMTILES_VERSION=1.31.2
FONTS="Noto Sans Regular|Noto Sans Medium|Noto Sans Italic"
# Latin, with the letters and marks of Ktunaxa and other languages written in
# it (256-1023, 7424-7935), Cyrillic, Canadian syllabics (5120-5887,
# 6144-6399), punctuation and symbols. The app leaves out any other letter.
RANGES="0-255 256-511 512-767 768-1023 1024-1279 5120-5375 5376-5631 5632-5887 6144-6399 7424-7679 7680-7935 8192-8447 8448-8703"
OUT=${OUT:-build/maps}
mkdir -p "$OUT" build/bin

# The pmtiles tool (protomaps/go-pmtiles).
PM=build/bin/pmtiles
if [ ! -x "$PM" ]; then
  case "$(uname -s)_$(uname -m)" in
    Darwin_arm64) A=Darwin_arm64 ;; Darwin_x86_64) A=Darwin_x86_64 ;; Linux_x86_64) A=Linux_x86_64 ;; Linux_aarch64) A=Linux_arm64 ;;
    *) echo "Get pmtiles from https://github.com/protomaps/go-pmtiles/releases and put it at $PM"; exit 1 ;;
  esac
  if [ "${A#Linux}" != "$A" ]; then
    curl -fsSL "https://github.com/protomaps/go-pmtiles/releases/download/v$PMTILES_VERSION/go-pmtiles_${PMTILES_VERSION}_$A.tar.gz" | tar -xz -C build/bin pmtiles
  else
    curl -fsSL -o build/bin/pmtiles.zip "https://github.com/protomaps/go-pmtiles/releases/download/v$PMTILES_VERSION/go-pmtiles-${PMTILES_VERSION}_$A.zip"
    unzip -o -q build/bin/pmtiles.zip pmtiles -d build/bin && rm build/bin/pmtiles.zip
  fi
fi

# The newest daily world map, cut down to the area.
for back in 0 1 2 3 4 5 6 7; do
  DAY=$(date -u -v-${back}d +%Y%m%d 2>/dev/null || date -u -d "$back days ago" +%Y%m%d)
  if curl -fsI "https://build.protomaps.com/$DAY.pmtiles" >/dev/null 2>&1; then break; fi
  DAY=
done
[ -n "$DAY" ] || { echo "No recent build found at build.protomaps.com"; exit 1; }
FILE="$ID-$DAY.pmtiles"
if [ -s "$OUT/$FILE" ]; then
  echo "Using $OUT/$FILE, made earlier today."
else
  echo "Cutting $NAME from the $DAY world map (zoom 0 to $MAXZOOM)..."
  "$PM" extract "https://build.protomaps.com/$DAY.pmtiles" "$OUT/$FILE" --bbox="$BBOX" --maxzoom="$MAXZOOM"
fi

# Letters for labels (protomaps/basemaps-assets, SIL Open Font License).
IFS='|'
for F in $FONTS; do
  mkdir -p "$OUT/fonts/$F"
  for R in $(echo "$RANGES" | tr ' ' '|'); do
    curl -fsSL -o "$OUT/fonts/$F/$R.pbf" "https://raw.githubusercontent.com/protomaps/basemaps-assets/main/fonts/$(echo "$F" | sed 's/ /%20/g')/$R.pbf"
    # Medium and Italic have no syllabics: use the Regular ones, not a blank.
    if [ "$(wc -c < "$OUT/fonts/$F/$R.pbf")" -lt 100 ]; then cp "$OUT/fonts/Noto Sans Regular/$R.pbf" "$OUT/fonts/$F/$R.pbf"; fi
  done
done
unset IFS

# The list the app reads. Keeps other areas already listed, so stop if the
# current list cannot be read. (Storage answers 400 when there is none yet.)
PUBLIC="https://$PROJECT.supabase.co/storage/v1/object/public/maps"
OLD="$OUT/index-before.json"
CODE=$(curl -sS -o "$OLD" -w '%{http_code}' "$PUBLIC/index.json?now=$(date +%s)") || CODE=000
case "$CODE" in
  200) ;;
  400|404) echo '{"maps":[]}' > "$OLD" ;;
  *) echo "Could not read the current list of maps (answer $CODE). Nothing was uploaded. Check the connection and run this again."; exit 1 ;;
esac
OLD="$OLD" OUT="$OUT" ID="$ID" NAME="$NAME" FILE="$FILE" BBOX="$BBOX" DAY="$DAY" MAXZOOM="$MAXZOOM" FONTS="$FONTS" RANGES="$RANGES" node -e '
const fs = require("fs"), e = process.env;
const m = { v: 1, maps: JSON.parse(fs.readFileSync(e.OLD)).maps, fonts: e.FONTS.split("|"), ranges: e.RANGES.split(" ") };
m.maps = m.maps.filter((x) => x.id !== e.ID);
m.maps.push({ id: e.ID, name: e.NAME, file: e.FILE, bytes: fs.statSync(`${e.OUT}/${e.FILE}`).size, bbox: e.BBOX.split(",").map(Number),
  date: `${e.DAY.slice(0, 4)}-${e.DAY.slice(4, 6)}-${e.DAY.slice(6)}`, maxzoom: Number(e.MAXZOOM) });
fs.writeFileSync(`${e.OUT}/index.json`, JSON.stringify(m, null, 2));
console.log(`${e.FILE}: ${(m.maps.at(-1).bytes / 1e6).toFixed(0)} MB`);
'

if [ "${UPLOAD:-1}" = 1 ]; then
  echo "Uploading to the maps bucket of $PROJECT..."
  # -r is what lets the tool replace a file that is already there, even for one file.
  put() { npx -y supabase@3.7.0 --experimental storage cp --remote="$PROJECT" -r "$@"; }
  put "$OUT/fonts" ss:///maps/ --jobs 4
  THERE=$(curl -sI "$PUBLIC/$FILE" | tr -d '\r' | awk 'tolower($1) == "content-length:" { print $2 }')
  if [ "$THERE" = "$(wc -c < "$OUT/$FILE" | tr -d ' ')" ]; then
    echo "$FILE is already uploaded."
  else
    put "$OUT/$FILE" "ss:///maps/$FILE" --content-type application/octet-stream
  fi
  # Last, so phones only see the new map once all of it is there.
  put "$OUT/index.json" ss:///maps/index.json --content-type application/json --cache-control max-age=300
  echo "Done. Phones can now download the map from Map, in Places."
fi
