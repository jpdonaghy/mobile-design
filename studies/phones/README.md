# Aura phone study

Run `node studies/phones/serve.mjs` from the repository root after the gallery and its Flutter bundle have been built. Open [the study](http://127.0.0.1:4599/). The loopback server adds the controls, frame styling and the live edge markers as it serves each page. It leaves the gallery build untouched.

- Use **Stage** for a single interactive specimen or **Variants** for the row. The current variant follows you between them.
- Scroll, tap a neighboring phone, or use the arrows. The loupe enlarges the live screen.
- Toggle **Original** or press **O** for the existing phone treatment at the same position.
- Use the presentation picker for Afterlight and Draft. The half-moon in the dock switches the specimen between light and dark.
- Search for another component with the magnifier or **/**.

## Compositions

- [Date picker with Shorebreak](http://127.0.0.1:4599/?backdrop=shorebreak) shows the calendar in context and the contrast of the captions against white water.
- [Avatar with Northern Lights](http://127.0.0.1:4599/sub/path/components/avatar/index.html?theme=dark&presentation=afterlight&view=variants&phone=2&backdrop=northern-lights) places the selected avatar against cool reflected light.
- [Switch in Draft](http://127.0.0.1:4599/sub/path/components/switch/index.html?theme=dark&presentation=draft&view=variants&phone=2) shows the screen dimensions and a bracket at the selected control.
- [Button on stage](http://127.0.0.1:4599/sub/path/components/button/index.html?theme=dark&presentation=afterlight) has six interaction states to try.

Set `view=variants` and `phone=2` in a component URL to start on its second variant. Set `original=1` to open the comparison in the current production style.

## Rendering

Both treatments wrap the same Flutter surfaces at the same size. Draft dimensions use the logical width and height supplied by the specimen. When Flutter reports a highlighted region, a narrow reflection or drawing bracket follows the nearer edge. Full-screen subjects keep a clean rim. The row uses the gallery's scroll interpolation for scale, angle and falloff. The study adds no canvas, background animation loop or backdrop filtering on the phones.

Run `node studies/phones/check.mjs` with the server running. The check exercises both finishes, compares their geometry, verifies view reuse and checks the keyboard, zoom, resizing, search, Back and reduced motion. It compares animation callback intervals for the same scroll path in Chrome at 1440 × 900 and 2× device scale. These intervals describe callback pacing only. They do not measure CPU or GPU utilisation or frames presented by the display.
