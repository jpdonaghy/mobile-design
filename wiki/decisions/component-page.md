[Aura wiki](../index.md) · [Component maintenance](../guides/components.md) · [Verification](../guides/verification.md)

# Component page layout

Approved on 2026-12-19 for the desktop gallery in Afterlight and Draft. The shared template applies to new components automatically. The owner approved the layout after reviewing the usage lighting while scrolling.

## Reading order

| Section | Appears when | Interaction |
|---|---|---|
| Stage · `#stage` | A live specimen exists | Try variants and states. Inspect anatomy when the selected variant renders a recognized child. |
| Variants · `#variants` | The specimen has multiple variants | Scroll or step through phones. Each has a `#variant-<id>` link. |
| Exploded · `#parts` | A published model exists | Select a part to see its dimensions. Defer work until the reader approaches. |
| Use it when · `#use` | The usage reel has a positive example | Show the component with a soft green glow. |
| Not when · `#avoid` | The reel has an alternative | Show the linked example with a soft red glow. |
| In the wild · `#in-the-wild` | A registered feature screen includes the live component in a scene slot | Hover or focus a screen to see the component highlighted. Open it in Inspect. Back or Escape returns to that row. |
| Related · `#related` | The live component has dependencies or consumers | Explore links with one shared illustration. The full spec remains accessible even without related entries. |

A spec without a specimen keeps a text page. Usage cards form a single reel when at least two cases exist. The masthead reflects the visible sections and tracks scroll progress. A jump should keep Back useful and avoid waking every skipped view.

## Section navigation

Nearby links scroll through the page, including between the two halves of a usage reel. On a [longer jump](../../site/lib/preview/section-travel.js), the visible content eases out, the page moves once and the destination settles into place. The [view pool](../../site/lib/aura-views.ts) prepares the requested screen during the exit and defers neighbouring reels outside the viewport. The fixed controls and artwork stay in place. Reduced motion goes straight to the target.

Use the shared sections when adding a component. The [masthead](../../site/lib/preview/phones.js) discovers its links from their anchors. The latest click wins, manual input takes over and each selected anchor replaces the current hash. Run the [section navigation tests](../guides/verification.md#desktop-checks) after changing the shared layout.

## What to preserve

- Keep the component central. The selected example, backdrop and label share the canvas. The phone rim ends at the screen and the caption sits below it.
- Keep ambient light attached to the caption. Let the whole ellipse fade out as the stage releases, crossfade the two colors with the phones and ease into the next section. The strongest light at a clipped viewport edge created a hard horizontal line.
- [In the wild](../../site/components/InTheWild.astro) reuses one lazy scene view for all destinations. The [feature registry](../../site/lib/features.ts) supplies the links and Flutter reports the highlight bounds. Keep the preview and destination on the same real scene.
- Keep anatomy tied to rendered children. A dependency absent from the current variant can still appear in Related. An exploded model shows separate drawing layers and has its own selection.
- A new component supplies data. A layout change belongs in the shared template and should be reviewed across the catalog.

[Template](../../site/components/ComponentPage.astro) · [Stage and variants](../../site/components/Room.astro) · [Section navigation](../../site/lib/preview/phones.js) · [Usage lighting](../../site/styles/use-reel.css) · [Layout check](../../tools/component-layout.mjs) · [Browser checks](../../tools/gallery-desktop.test.mjs)
