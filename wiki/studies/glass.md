[Aura wiki](../index.md) · [Gallery](../reference/site.md)

# Aura · Prism

Start the local study with `node studies/glass/serve.mjs` from the repository root
and open [Prism](http://127.0.0.1:4596/). Run `npm run build` first if the gallery
has not been built. The server binds to loopback and reads the existing gallery.
Refined Prism uses the gallery's built stylesheet. Only the first version is specific to the study.

## Reviewing Prism

- **Compare** places the first and refined versions over the same frame. Afterlight
  uses one cached image from the gallery's still renderer. Draft uses the existing
  vector prints. Drag either search bar vertically, or focus it and use the up
  and down arrows. The dock's center control resets both bars.
- **In Aura** loads one real gallery. Choose a version without reloading it.
  Open the page menu for search results, the [Time Off umbrella](http://127.0.0.1:4596/?view=live&page=time-off),
  Switch or Button. Scroll the component pages to release the artwork from Signature.
- Use the scene menu or arrows to pin a subject. The play control opens the home
  rotation. Stop to pin the current subject. Use the theme controls for Afterlight
  or Draft. Toggle **Pre-Prism** to see the original glass.
  Hold Space with the page background focused for a momentary comparison.
- The umbrella is part of the gallery's normal build. Both search images share the
  same paths in `tools/art/prints.mjs`. Only the two static WebP images reach the browser.

## How the light works

Each scene has an authored light direction and two colors. The existing glass lens
and luminance band stay in place. Only the reflections fade. During rotation,
Afterlight signals the change from the existing particle clock.
Draft supplies the timing from its own artwork animation. There is no second
renderer, pointer tracking for lighting, canvas readback or new animation loop.
The moving search tiles stay solid. The opaque and higher contrast modes still apply.

## Checking performance

With the server running, use `node studies/glass/perf.mjs` in another terminal.
Use `CPU_RATE=4 node studies/glass/perf.mjs` to simulate a slower CPU. Set `PORT`
in both terminals to move the study from 4596.

To measure the built gallery directly, start its preview server and run
`node studies/glass/perf.mjs --gallery`. The default gallery address is
[the local preview](http://127.0.0.1:4586/sub/path/index.html).
Set `DEMO_ORIGIN` to its base including the subpath if using another address.
The direct run tests the existing lens with Prism off and on in the same page.

The script warms the search cache in headless Chrome at 1440 × 920 with a 2× device
scale. It tests the gallery glass, first Prism and refined Prism in forward and
reverse order. Each pass traces Northern Lights for 2.3 seconds, then opens search,
types “sw” and closes it. Scene fps uses compositor DrawFrame events. Search work
is total renderer task time over the interaction. It does not measure input latency.
The CPU slowdown does not emulate a slower GPU. These are short local samples.
