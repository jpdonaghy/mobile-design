---
id: iconography
kind: foundation
name: "Iconography"
summary: "One fixed set of line icons, drawn in a single flat color."
status: spec
---
# Iconography

> One fixed set of line icons, drawn in a single flat color.

Component spec: [../components/06-core/icon.md](../components/06-core/icon.md).

## System at a glance
| Item | Value |
|---|---|
| Glyph count | One name per row in the glyph tables below |
| Style | Outline line icons; a few solid-only names |
| Glyph source | Google Material Icons (outline set; a few `_rounded`/solid) via the Flutter icon font, not custom paths. Two glyphs, `folderOpen` and `editSquare`, are vendored Material Symbols outline SVGs (weight 400, 24-pt optical size, `viewBox="0 -960 960 960"`, the same 24-unit grid at 40x) |
| Canvas / viewBox | 24 × 24 units (Material grid, ~2-unit live-area padding inside the glyph); Symbols SVGs use `0 -960 960 960` |
| Stroke weight | Material outline stroke, about 2 units at 24 (about 1.8 nominal). `strokeWidth` (default 1.8) is an API placeholder with no effect; do not vary it |
| Default size | 22 |
| Sizes in use | 14 (chip icons, badge about 15), 16, 20, 22 default, 24. Scale the box; the glyph scales proportionally, stroke included |
| Color | One flat color, default `ink.primary` (light `#121524` / dark `#F0F2F6`). Pass a theme token (`brand.primary`, `ink.secondary`, `ink.tertiary`, `ink.quaternary` for muted icons and chevrons, semantic status colors). Never multi-color, never hard-coded hex |
| Filled | `filled: true` selects the solid glyph if one is mapped (column below), else the outline stays. Use for selected nav destinations and "yours" states |
| RTL | The glyph is mirrored automatically in right-to-left layouts only where the Material glyph is directional (column "Mirrors in RTL"). Everything else is never mirrored. `northEast` is fixed (forced LTR, then rotated -45 degrees) |
| Vocabulary | Closed. Add a glyph only by extending the enum and mapping; use `AuraAsset` for anything else |

`AuraAsset` is the escape hatch: it renders a bundled SVG or raster artwork (logos, spot illustrations) at `size` (default 22) in its own colors, tinting only when `color` is passed.

## Porting notes
- Recreate each name from the named Material Icons glyph (24 px, outline style). On web, the Material Icons "Outlined" font or the Material Symbols Outlined (weight 400, fill 0, optical size 24) set gives the same shapes; pick the solid (fill 1) glyph named in the solid column for `filled`.
- Several names point at the same Material glyph on purpose (for example `filter` and `customize` both use `tune`; `gavelFilled` and `teamFilled` are solid-only aliases). Keep names distinct because callers use them.
- Names from `adUnits` onward, plus `restaurant` and `timerOff`, pin one exact Material glyph so every surface draws the same icon; do not swap them for siblings.
- `copy`, `dragIndicator`, `warning` and `cancelCircle` are the newest names: `warning` is the severity triangle, `cancelCircle` the danger x in a circle. Info is `info`, success is `checkCircle`, and a safety alert's circle-! is `alert`.
- `northEast`: draw the forward arrow rotated -45 degrees (not the Material `north_east` glyph).

## Glyph names
Groups below are editorial; the enum is flat. Intended-use notes: `chevron` points right (disclosure); `chevronUp`/`chevronDown` are expand/collapse (`expand_less`/`expand_more`); `spark` is the sparkle glyph; `heart` is the reaction glyph used by `AuraBadge.impressions`; `filter` is the filter control; `me`/`profile` are the person glyphs; `more` is the vertical three-dot overflow.

### Navigation and direction

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `home` | `home_outlined` | `home` |  |
| `pay` | `payments_outlined` | `payments` |  |
| `chat` | `chat_outlined` | `chat` |  |
| `bell` | `notifications_outlined` | `notifications` |  |
| `me` | `person_outline` | `person` |  |
| `chevron` | `chevron_right` |  | yes |
| `chevronLeft` | `chevron_left` |  | yes |
| `chevronUp` | `expand_less` |  |  |
| `chevronDown` | `expand_more` |  |  |
| `arrowUp` | `arrow_upward` |  |  |
| `arrowDown` | `arrow_downward` |  |  |
| `arrowRight` | `arrow_forward` |  | yes |
| `northEast` | `arrow_forward rotated -45 deg` |  |  |
| `externalLink` | `open_in_new` |  | yes |
| `swapHoriz` | `swap_horiz_outlined` |  |  |
| `compare` | `compare_arrows` |  |  |
| `more` | `more_vert` |  |  |
| `dragIndicator` | `drag_indicator` |  |  |
| `homeFilled` | `home` |  |  |
| `chatFilled` | `chat` |  |  |
| `chatBubble` | `chat_bubble_outline_outlined` |  |  |

### Actions and controls

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `plus` | `add` |  |  |
| `plusOutlined` | `add_outlined` |  |  |
| `minus` | `remove` |  |  |
| `search` | `search` |  |  |
| `filter` | `tune` |  |  |
| `customize` | `tune_outlined` | `tune` |  |
| `download` | `download` |  |  |
| `share` | `ios_share` |  |  |
| `send` | `send_outlined` |  | yes |
| `mic` | `mic_none_outlined` |  |  |
| `paperclip` | `attach_file` |  |  |
| `edit` | `edit_outlined` |  |  |
| `editSquare` | `(vendored Material Symbols outline SVG)` |  |  |
| `pencil` | `mode_edit_outline_outlined` |  |  |
| `copy` | `content_copy_outlined` |  |  |
| `cycle` | `refresh` |  |  |
| `update` | `update_outlined` |  |  |
| `close` | `close` |  |  |
| `check` | `check` |  |  |
| `checkCircle` | `check_circle_outline` | `check_circle` |  |
| `checkCircleFilled` | `check_circle` |  |  |
| `link` | `link_outlined` |  |  |
| `logout` | `logout_outlined` |  |  |
| `lock` | `lock_outline` |  |  |
| `eye` | `visibility_outlined` |  |  |
| `eyeOff` | `visibility_off_outlined` |  |  |
| `settings` | `settings_outlined` | `settings` |  |
| `pin` | `push_pin_outlined` | `push_pin` |  |
| `grid` | `grid_view_outlined` | `grid_view` |  |
| `appsOutlined` | `apps_outlined` | `apps` |  |
| `groupAdd` | `group_add_outlined` |  |  |
| `thumbUp` | `thumb_up_alt_outlined` | `thumb_up_alt` |  |
| `thumbDown` | `thumb_down_alt_outlined` | `thumb_down_alt` |  |

### Status and feedback

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `info` | `info_outline` | `info` |  |
| `infoCircle` | `info_outlined` |  |  |
| `alert` | `error_outline` | `error` |  |
| `warning` | `warning_amber` | `warning` |  |
| `exclamation` | `priority_high` |  |  |
| `cancelCircle` | `cancel_outlined` | `cancel` |  |
| `help` | `help_outline` |  | yes |
| `questionMark` | `help_outline_outlined` |  | yes |
| `bellNone` | `notifications_none_outlined` |  |  |
| `feedback` | `feedback_outlined` | `feedback` |  |
| `heart` | `favorite_border_outlined` | `favorite` |  |
| `starBorder` | `star_border_outlined` |  |  |
| `starBorderRounded` | `star_border_rounded` |  |  |
| `sparkle` | `star_outline` | `star` |  |
| `spark` | `auto_awesome_outlined` | `auto_awesome` |  |
| `celebration` | `celebration_outlined` |  |  |
| `trophy` | `emoji_events_outlined` | `emoji_events` |  |
| `workspacePremium` | `workspace_premium_rounded` |  |  |
| `campaign` | `campaign_outlined` |  |  |

### Time and calendar

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `calendar` | `calendar_month_outlined` | `calendar_month` |  |
| `clock` | `access_time_outlined` | `access_time_filled` |  |
| `scheduleClock` | `schedule_outlined` |  |  |
| `dateRange` | `date_range_outlined` |  |  |
| `dateRangeFilled` | `date_range` |  |  |
| `event` | `event_outlined` |  |  |
| `eventAvailable` | `event_available_outlined` |  |  |
| `eventNote` | `event_note_outlined` |  | yes |
| `timeline` | `view_timeline_outlined` |  |  |
| `timerOff` | `timer_off_outlined` | `timer_off` |  |
| `punchClock` | `punch_clock_outlined` | `punch_clock` |  |
| `timesheet` | `list_alt_outlined` | `list_alt` | yes |
| `pendingActions` | `pending_actions_outlined` |  |  |

### Money and finance

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `money` | `attach_money` |  |  |
| `bank` | `account_balance_outlined` | `account_balance` |  |
| `card` | `credit_card_outlined` | `credit_card` |  |
| `wallet` | `account_balance_wallet_outlined` | `account_balance_wallet` |  |
| `receipt` | `receipt_long_outlined` | `receipt_long` |  |
| `requestPage` | `request_page_outlined` |  |  |
| `tax` | `request_quote_outlined` | `request_quote` |  |
| `loyalty` | `loyalty_outlined` | `loyalty` |  |

### Charts and data

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `pie` | `pie_chart_outline` | `pie_chart` |  |
| `chart` | `bar_chart_outlined` |  |  |
| `lineChart` | `show_chart` |  | yes |
| `lineChartRounded` | `show_chart_rounded` |  | yes |
| `trendingUp` | `trending_up` |  | yes |
| `insights` | `insights_outlined` |  |  |
| `insightsFilled` | `insights` |  |  |
| `performance` | `speed_outlined` | `speed` |  |
| `dashboard` | `dashboard_outlined` |  |  |

### Documents and files

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `doc` | `description_outlined` | `description` |  |
| `article` | `article_outlined` |  |  |
| `assignment` | `assignment_outlined` |  | yes |
| `assignmentLate` | `assignment_late_rounded` |  |  |
| `textSnippet` | `text_snippet_outlined` |  |  |
| `newsFeed` | `feed_outlined` |  |  |
| `feed` | `library_books_outlined` | `library_books` |  |
| `folder` | `folder_outlined` | `folder` |  |
| `folderOpen` | `(vendored Material Symbols outline SVG)` |  |  |
| `image` | `image_outlined` | `image` |  |
| `dvr` | `dvr_outlined` |  | yes |
| `todo` | `checklist_outlined` |  |  |
| `adUnits` | `ad_units_outlined` |  |  |

### People and organization

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `team` | `groups_outlined` | `groups` |  |
| `teamFilled` | `groups` |  |  |
| `profile` | `account_circle_outlined` |  |  |
| `profileRounded` | `account_circle_rounded` |  |  |
| `hand` | `front_hand_outlined` | `front_hand` |  |
| `recruiting` | `person_search_outlined` | `person_search` |  |
| `onboarding` | `how_to_reg_outlined` | `how_to_reg` |  |
| `admin` | `admin_panel_settings_outlined` | `admin_panel_settings` |  |
| `company` | `business_outlined` | `business` |  |
| `businessCenter` | `business_center_outlined` |  |  |
| `job` | `work_outline` | `work` |  |
| `workOutline` | `work_outline_outlined` |  |  |

### HR and life topics

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `plane` | `flight_outlined` |  |  |
| `timeoff` | `beach_access_outlined` |  |  |
| `coffee` | `coffee_outlined` |  |  |
| `restaurant` | `restaurant_outlined` | `restaurant` |  |
| `retire` | `savings_outlined` | `savings` |  |
| `retireRounded` | `savings_rounded` |  |  |
| `benefits` | `health_and_safety_outlined` | `health_and_safety` |  |
| `monitorHeart` | `monitor_heart_outlined` |  |  |
| `volunteerActivism` | `volunteer_activism_outlined` |  |  |
| `eco` | `eco_outlined` | `eco` |  |
| `learning` | `school_outlined` | `school` |  |
| `science` | `science_outlined` |  |  |
| `gavel` | `gavel_outlined` | `gavel` |  |
| `gavelFilled` | `gavel` |  |  |
| `homeWork` | `home_work_outlined` | `home_work` |  |
| `storefront` | `storefront_outlined` |  |  |
| `rocketLaunch` | `rocket_launch_outlined` |  |  |
| `wrench` | `build_outlined` |  |  |

### Appearance, device, place

| Name | Outline glyph (Material Icons) | Solid glyph (`filled: true`) | Mirrors in RTL |
|---|---|---|---|
| `moon` | `dark_mode_outlined` |  |  |
| `sun` | `light_mode_outlined` |  |  |
| `smartphone` | `smartphone_outlined` | `smartphone` |  |
| `computer` | `computer_outlined` |  |  |
| `language` | `language_outlined` |  |  |
| `location` | `location_on_outlined` | `location_on` |  |
| `shield` | `shield_outlined` | `shield` |  |

## Reaction color
- Heart color for reactions: `reaction.heart` (`#D21F4A` / `#FF6B8A`), applied by `AuraBadge.impressions`, not by `AuraIcon`.
