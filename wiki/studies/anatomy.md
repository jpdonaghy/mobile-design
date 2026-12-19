[Aura wiki](../index.md) · [Gallery](../reference/site.md)

# Aura Anatomy

Run `node studies/anatomy/build.mjs` after the regular gallery build, with the local Flutter SDK and gallery packages available offline. Then run `node studies/anatomy/serve.mjs` and open [Schedule](http://127.0.0.1:4601/). The gallery now measures scene slots directly. The study keeps its separate copy of the source and web bundle in the ignored `.build` directory. The study server reads the static gallery from `dist` and serves its own bundle only on its review port.

## Inspect a feature

- In **Inspect**, hover over a name or a part of the screen. A click opens the corresponding component. With touch, tap to highlight and tap the highlighted part again to open it.
- With the keyboard, focus a component in **Made of**, use the arrow keys, then press Enter. Escape or Back returns from a component. Escape on a feature switches to **Live**.
- **Live** restores the device controls. Hovering a name still locates the component. Add `?inspect=off` to start in Live or `?part=timeline` to start with that visible component.
- Afterlight borrows the subject's Prism colors. Draft adds registration marks and the visible part's logical dimensions. Compact windows keep the highlight and matching name and omit the long leader.

## How the study works

The Flutter inspector uses the existing scene slots. It reports visible bounds as fractions of each view during frames Flutter already paints. The inspector maps the slot IDs to the gallery scene catalog. The wider Schedule concept uses HTML elements as sample equivalents. Each list follows the currently visible scene. When a feature has only phone scenes the larger frames inspect that centered phone layout.

A single SVG path follows the selected part. On activation the existing Continuity renderer uses the component print and measured source and destination. Reduced motion skips the trip. The browser test covers the four features, the example layouts, both presentations, turning devices, touch, keyboard and return navigation. Run `node studies/anatomy/check.mjs` while the server is running.
