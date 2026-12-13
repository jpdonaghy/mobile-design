---
id: avatar
kind: component
family: chips-badges-avatars
name: "AuraAvatar"
summary: "A circle showing up to two initials. It never shows a photo."
status: built
size: S
logic: true
deps: []
---
# AuraAvatar

> A circle showing up to two initials. It never shows a photo.

| | |
|---|---|
| Category | Chips, badges, avatars |
| Tier | Atom · Inset |

## Purpose
A tinted circle with up to two capital initials. It holds no photos, so a person looks the same in chat, lists and profiles.

**Use when**
- A chat shows who wrote a message.
- A list row names a person.
- A profile needs a circle for a person.

**Don't use when**
- You want to show a real photo. Avatars hold initials only, so use your shared image style.

## Anatomy
1. Circle: square box of `size`, fully round, solid fill.
2. Initials: centred text, one line.

Part ids, back to front: `circle`, `initials`.

## Sizes / Dimensions
| Item | Value |
|---|---|
| Diameter | `size`, default 36. Spec sizes: 24, 32, 36, 40, 56 (chat default), 80 (preview shows 24/32/40/56/80) |
| Shape | circle, no border, no shadow |
| Initials font size | `size` × 0.36 (24 → 8.64; 32 → 11.52; 36 → 12.96; 40 → 14.4; 56 → 20.16; 80 → 28.8) |
| Initials style | `label` role (16/24 · 500, UI face) with size overridden and line height forced to 1.0 |
| Initials text | no letter-case styling beyond uppercase of the string itself; centred horizontally and vertically |

## Variants (tones)
Palette `cool`, light / dark.

| Tone | Fill | Initials |
|---|---|---|
| `neutral` (default) | one of seven soft hues, picked from the initials (below) | that hue's ink |
| `brand` | `brand.primary` `#121524` / `#F0F2F6` | `brand.ink` `#F0F2F6` / `#121524` |
| `pos` | `positive.soft` `#DFF6EB` / `#102A22` | `positive.color` `#026035` / `#8BD5AD` |
| `warn` | `warning.soft` `#FCECDB` / `#332319` | `warning.color` `#772900` / `#FFC17B` |

`brand`, `pos` and `warn` are fixed and can carry lightweight status.

## Neutral colors: the seven avatar hues
Token group `avatar.<hue>.fill|ink`. The set is fixed per brightness and is not palette-overridable (identical in `cool` and `black`). Hues are the data-viz hues as soft tints; they carry no status meaning.

| Index | Hue | Light fill / ink | Dark fill / ink |
|---|---|---|---|
| 0 | `indigo` | `#DCE0EB` / `#273E82` | `#3F4B6E` / `#B0BDE4` |
| 1 | `violet` | `#EFECF8` / `#6F6297` | `#4C4D5D` / `#D8C9FF` |
| 2 | `blueTeal` | `#DBE2E3` / `#1F4851` | `#325159` / `#A3C4C8` |
| 3 | `berry` | `#F7EAEF` / `#935771` | `#534A56` / `#FCBEDC` |
| 4 | `rose` | `#E8DDE2` / `#6E2A4B` | `#634453` / `#D7B6C3` |
| 5 | `gold` | `#F3EDDB` / `#806618` | `#525043` / `#F3D86B` |
| 6 | `slate` | `#DFE1E4` / `#394355` | `#474C58` / `#B9BDC7` |

Ink on fill contrast: 4.66 to 7.60:1 light, 4.57 to 5.74:1 dark.

### Picking the hue (exact algorithm)
1. Normalize the initials: if `initials.length > 2`, take the first 2 UTF-16 code units and uppercase them; otherwise uppercase the whole string. Call it `key` (this is also the text drawn).
2. Hash: `hash = 0`; for each UTF-16 code unit `u` of `key`: `hash = (hash * 31 + u) & 0xFFFFFFFF` (unsigned 32-bit wrap).
3. Index = `hash % 7` into the table above (indigo first). Fill and ink come from that index; tone does not affect it.

Verification (uppercase key → hash → hue): `SB` 2639 indigo, `CB` 2143 violet, `EK` 2214 blueTeal, `JD` 2362 berry, `OK` 2524 rose, `AL` 2091 gold, `DR` 2190 slate. Default `JM` = 2371 gold. Case does not change the color. Two people with identical initials share a color (no user-ID key).

```
function hueIndex(initials):
  key = (initials.length > 2 ? initials.slice(0,2) : initials).toUpperCase()
  h = 0
  for each UTF-16 unit u in key: h = (h*31 + u) mod 2^32
  return h mod 7
```
Hash the string after uppercasing (an uppercase mapping can change length or code units, e.g. ß).

## States
None: inert, no press, hover or focus. Light and dark swap the hue columns.

## Layout & behaviour
- Fixed square; does not shrink or grow with text. Initials are never truncated by ellipsis; keep to two characters.
- Text scaling does not apply to the initials: size is 36% of the diameter.
- Initials longer than 2 are cut to the first 2; shorter strings (1 character, empty) are drawn as given.

## Accessibility
- `semanticLabel` is required: a localized spoken name, or explicit null when adjacent content or a parent already owns identity (avatar then decorative, hidden from semantics). If non-null it must not be blank.
- With a label: one node with that label, initials excluded (not read as letters).

## API
| Name | Type | Default | Purpose |
|---|---|---|---|
| `semanticLabel` | `String?` | required (nullable) | Spoken name, or null for decorative. |
| `initials` | `String` | `'JM'` | Identity text; truncated to 2, uppercased. |
| `size` | `double` | `36` | Diameter. |
| `tone` | `AuraAvatarTone` | `neutral` | `neutral`, `brand`, `pos`, `warn`. |

## Content guidelines
Initials, not photos. Use first and last initial. Use `neutral` for people in lists and chats so they stay distinguishable; reserve `brand`/`pos`/`warn` for lightweight status or product identity.

## Example
```dart
AuraAvatar(initials: 'AL', semanticLabel: 'Alex Lee', size: 40)
AuraAvatar(initials: 'AL', semanticLabel: null, tone: AuraAvatarTone.brand)
```

## Related
[badge.md](badge.md), [../../foundations/color.md](../../foundations/color.md)
