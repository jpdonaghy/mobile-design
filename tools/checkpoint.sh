#!/bin/sh
# Re-renders every sheet in chrome/screenshots/, or in the folder named by O. Needs the dev server running.
#   sh tools/checkpoint.sh
#   O=/somewhere/else sh tools/checkpoint.sh
set -e
cd "$(dirname "$0")/.."
O=${O:-chrome/screenshots}
mkdir -p "$O"
# One pinned set of samples; each backdrop is scrolled to the middle of the window behind it.
sp="@.demo-pin .demo-specimen~56"
pn="@.demo-pin .demo-specimen__panel~20"

set --
for b in "word|the word, in particles" "busy|busy canvas" "white|white" "black|black" "colour|saturated colour" "quiet|the room"; do
  set -- "$@" "light · ${b#*|}|/index.html?t=3|[data-band=${b%%|*}]+center|$sp" "dark · ${b#*|}|/index.html?t=3&theme=dark|[data-band=${b%%|*}]+center|$sp"
done
node tools/sheet.mjs $O/01-material.png 2 2 1440x900 "$@"

node tools/sheet.mjs $O/01b-material-close.png 2 4 1440x900 \
 "light · panel over the busy canvas|/index.html?t=3|[data-band=busy]+center|$pn" "dark|/index.html?t=3&theme=dark|[data-band=busy]+center|$pn" \
 "light · search over stripes|/index.html?t=3|[data-band=busy]+118|560,4,320,60" "dark|/index.html?t=3&theme=dark|[data-band=busy]+118|560,4,320,60" \
 "light · toggles over ruled lines|/index.html?t=3|[data-band=busy]+118|1100,4,320,60" "dark|/index.html?t=3&theme=dark|[data-band=busy]+118|1100,4,320,60"


H="0,0,1440,92"
node tools/sheet.mjs $O/02-header.png 2 2 1440x900 \
 "light · the room|/room/index.html?t=3||$H" "dark · the room|/room/index.html?t=3&theme=dark||$H" \
 "light · busy canvas|/index.html?t=3|[data-band=busy]+118|$H" "dark · busy canvas|/index.html?t=3&theme=dark|[data-band=busy]+118|$H"

node tools/states.mjs $O/03-header-states-light.png ""
node tools/states.mjs $O/03-header-states-dark.png "theme=dark"

H2="0,0,1440,76"
node tools/sheet.mjs $O/04-header-settings.png 1 2 1440x900 \
 "right-to-left · light|/index.html?t=3&dir=rtl|[data-band=busy]+118|$H2" \
 "reduced transparency · light|/index.html?t=3|[data-band=busy]+118|$H2|prefers-reduced-transparency:reduce" "reduced transparency · dark|/index.html?t=3&theme=dark|[data-band=busy]+118|$H2|prefers-reduced-transparency:reduce" \
 "more contrast · light|/index.html?t=3|[data-band=busy]+118|$H2|prefers-contrast:more" "more contrast · dark|/index.html?t=3&theme=dark|[data-band=busy]+118|$H2|prefers-contrast:more" \
 "no lens (engines that can't draw it) · light|/index.html?t=3&tune=--glass-bezel:0px|[data-band=busy]+118|$H2" "no lens · dark|/index.html?t=3&theme=dark&tune=--glass-bezel:0px|[data-band=busy]+118|$H2"

P="0,0,390,150"
node tools/sheet.mjs $O/05-header-phone-width.png 4 3 390x760 \
 "light · the room|/room/index.html?t=3||$P" "dark · the room|/room/index.html?t=3&theme=dark||$P" "light · over the phone|/room/index.html?t=3|400|$P" "dark · over the phone|/room/index.html?t=3&theme=dark|400|$P" \
 "light · busy canvas|/index.html?t=3|[data-band=busy]+47|$P" "dark · busy canvas|/index.html?t=3&theme=dark|[data-band=busy]+47|$P" "light · white|/index.html?t=3|[data-band=white]|$P" "dark · white|/index.html?t=3&theme=dark|[data-band=white]|$P"

node tools/transitions.mjs $O/06-header-in-motion.png "t=3" --dpr 1 --theme 60,160,300 --nav 60,120,200

# The room: its words, the loupe in their place, and the bento grid under them.
R=/room/index.html?t=3
node tools/sheet.mjs $O/08-room.png 2 1 1440x900 \
 "light · the words and the pager|$R" "dark · the words and the pager|$R&theme=dark" \
 "light · Redlines on: the loupe|$R&redlines=on" "dark · the loupe, third variant|$R&theme=dark&redlines=on&act=2" \
 "right-to-left · the loupe, second variant|$R&redlines=on&dir=rtl&act=1" "reduced transparency · the loupe, fourth variant|$R&redlines=on&act=3|||prefers-reduced-transparency:reduce" \
 "light · the bento grid|$R|.demo-below+20" "dark · the bento grid|$R&theme=dark|.demo-below+20"

# Every part, one by one.
Q=/parts/index.html?t=3
node tools/sheet.mjs $O/09-parts.png 2 1 1440x900 \
 "light · pager and loupe|$Q" "dark · pager and loupe|$Q&theme=dark" \
 "light · spec lists and callouts|$Q|#spec" "dark · spec lists and callouts|$Q&theme=dark|#spec" \
 "light · a choice: labels over content|$Q|#labels" "dark · a choice: labels over content|$Q&theme=dark|#labels" \
 "light · the tile, and the brief’s kept as an option|$Q|#bento" "dark · the tile, and the brief’s kept as an option|$Q&theme=dark|#bento"

# The search field: open with nothing typed, with results, with none, and in two settings.
F=/field/index.html?t=3
node tools/sheet.mjs $O/07-search.png 2 1 1440x900 \
 "light · open|$F||||/" "dark · open|$F&theme=dark||||/" \
 "light · “bu”|$F||||/,type:bu" "dark · “bu”|$F&theme=dark||||/,type:bu" \
 "light · nothing matches|$F||||/,type:zzqx" "dark · nothing matches|$F&theme=dark||||/,type:zzqx" \
 "right-to-left · light · “bu”|$F&dir=rtl||||/,type:bu" "reduced transparency · dark · “bu”|$F&theme=dark|||prefers-reduced-transparency:reduce|/,type:bu"
