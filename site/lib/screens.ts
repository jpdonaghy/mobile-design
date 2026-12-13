/**
 * The phone a component is shown in. The owner's rule: a rendered component is never shown
 * outside the frame of a mobile device, or a facsimile of one like the bento cards, so the
 * shapes take a phone's geometry. On every component's page, small components stand alone in
 * the phone card for now. Little vignette scenes for each come later, so they are not lonely
 * on the big stage and show in a natural composed setting.
 *
 * So on a component's page a card is the phone's frame and its well is the screen
 * (components/Room.astro, components/UseReel.astro). Most specimens draw the component alone:
 * it stands in the screen at its own size, with air round it. A few draw a screen of their
 * own, a box that stands for the phone with the component on it: that box fills the well from
 * edge to edge, and the phone takes its proportion.
 */
export interface Screen {
  w: number;
  h: number;
}

/** The phone a component stands alone in. */
export const PHONE: Screen = { w: 360, h: 720 };

/** The specimens that draw a screen of their own, and its size (packages/aura_gallery/lib/specimens/<id>.dart). */
const OWN: Record<string, Screen> = {
  sheet: { w: 360, h: 720 },
  'date-picker': { w: 360, h: 720 },
  'multi-select-sheet': { w: 360, h: 720 },
  'select-panel': { w: 360, h: 720 },
  'full-screen-modal': { w: 360, h: 640 },
  'select-field': { w: 360, h: 640 },
  screen: { w: 360, h: 600 },
};

/** The screen of the phones a component is shown in: its own, or the common one. */
export function phoneOf(specimen: string): Screen {
  return OWN[specimen] ?? PHONE;
}

/**
 * What a live view in a phone is told its screen is (`data-screen`): the screen's size in the
 * component's own pixels, and `full` when the specimen draws the screen itself. The view lays
 * the component out on that screen and scales the screen to the card. So a component is as
 * wide as it is on a phone whatever the window's size, and a small one is scaled like a wide
 * one (packages/aura_gallery/lib/src/layers/frame.dart). `phone` is the card's own screen,
 * when the card belongs to another component's page.
 */
export function screenFor(specimen: string, phone: Screen = PHONE): string {
  const own = OWN[specimen];
  return own ? `${own.w}x${own.h} full` : `${phone.w}x${phone.h}`;
}
