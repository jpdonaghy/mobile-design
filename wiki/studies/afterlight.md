[Aura wiki](../index.md) · [Gallery](../reference/site.md)

# Afterlight

Four collections of experimental particle drawings for Aura. The approved collection lives in the gallery under `site/lib/afterlight`. This directory keeps the independent review versions.

From the project root with the project's Node version, run `node studies/afterlight/serve.mjs` and open [Afterlight](http://127.0.0.1:4582/). An optional port number can follow the command. The server only listens on the local machine.

Run `node studies/afterlight/serve.mjs 4583 --second` to open [Afterlight II](http://127.0.0.1:4583/). The second collection opens with the Signature flowing into Event horizon, followed by Breaker, Passage, Willow, High country, Moon jelly, Totality, Wish and the Signature itself.

Run `node studies/afterlight/serve.mjs 4584 --third` to open [Afterlight III](http://127.0.0.1:4584/). Shorebreak, Passage, Willow and High country compare against their second-round versions with V. In Shorebreak, drag **Wave cycle** in settings to pause at a point in the wave. The main lip falls at about 3–6 seconds. Choose **Play motion** to resume.

Run `node studies/afterlight/serve.mjs 4585 --fourth` to open [Afterlight IV](http://127.0.0.1:4585/#lights). Northern Lights replaces High country in this collection. The peaks form first and the aurora rises behind them. Passage moves the flock back by reducing its projected size and motion by 15%. Shorebreak smooths the lip, the landing and the wash. Press V on any of these three to compare with round three. When you pause Shorebreak with **Wave cycle**, V keeps the same time on the slider. Willow is unchanged.

## Review

- From the second collection onward, press T to replay the transition into any subject, or turn on **Play transition on selection** in settings. Select Signature and then any other piece to play that transition directly. V toggles between revisions of the same subject. In round two both trees compare with Ember maple.
- **In Aura → Scroll** uses the existing Search field page. Scroll down to form the subject and back up to gather the lettering. The replay control scrolls for you. Reduced motion skips automatic playback and switches between the two stills when scrolling.

- Use the arrow keys, thumbnails, or number keys to select a drawing. Press S to shuffle through the collection without repeats.
- H hides the controls. Space toggles motion when a control is not focused. Escape returns to the previous view.
- **In Aura** previews a drawing at 30% brightness behind the local gallery. **Original** shows the existing page. **Study** brings the drawing back. These controls appear when the gallery build is present in `dist`. The preview changes the served HTML in memory and leaves the build on disk untouched.
- Open the sliders to adjust light and speed or inspect the study's timing. CPU and GPU figures cover the drawing alone. GPU timing needs browser support.

## Rendering

`plates.js`, `second.js` and `third.js` generate a seeded point cloud for the selected subject in a worker. `engine.js` uploads it once and animates the points in one WebGL 2 point pass per frame. The new Event horizon adds one quad for the shadow. Transition origins are assigned by spatial rank in the worker and uploaded when first needed. The moving points follow curved paths computed in the vertex shader. Breaker uses a sculpted moving break. Shorebreak instead uses a one-dimensional shallow-water solver on a sloping bed. The worker extracts 192 samples of crest position, height, flow velocity and wet edge. The GPU reads that small table, staggers the wave along the shore and adds an overhanging lip and airborne spray. The crest and foam are art-directed approximations. Round four filters the time series in the worker, blends the two moving waterlines and uses cubic interpolation on the GPU. Northern Lights uses the same texture slot for a stationary mountain profile. Each drifting curtain is clipped against the ridge after the wind moves it. No extra drawing pass is needed.

The black hole uses a stylized lens projection. The renderer limits resolution and frame rate, rests when hidden, respects reduced motion, and renders a still with Canvas 2D if WebGL 2 is unavailable. The thumbnails in `prints` are captures of the drawings. Signature uses the gallery's own wordmark geometry.
