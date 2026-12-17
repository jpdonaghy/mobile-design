/**
 * Still phones for the Decide page's cards about shift requests. Each is a screen of the feature
 * design (features/schedule/requests), drawn as the feature's own page draws it, with one of the
 * design's ways switched for the option shown.
 */
import { envAsDesigned } from '../../../features/schedule/requests/model.ts';
import { still } from '../../../features/schedule/requests/screens.ts';
import { drawScreen, reveal } from '../../lib/wire.ts';

type Frame = Parameters<typeof still>[0];

/** One phone: whose it is, the moment, where it stands, and what is switched. */
export interface Shot {
  caption: string;
  seat: Frame['seat'];
  moment: Frame['moment'];
  kind?: Frame['kind'];
  nav?: Frame['nav'];
  /** Conditions to set, by path: `way.accept`, `server.receipt`. */
  env?: Record<string, string | number | boolean>;
  /** On a long page, the words to bring to the top of what shows: a heading or a label. */
  show?: string;
}

export function drawStills(): void {
  for (const well of document.querySelectorAll<HTMLElement>('[data-request-still]:not([data-drawn])')) {
    const shot = JSON.parse(well.dataset.requestStill!) as Shot;
    const env = envAsDesigned();
    for (const [path, value] of Object.entries(shot.env ?? {})) {
      const [group, key] = path.split('.') as [string, string];
      (env as unknown as Record<string, Record<string, unknown>>)[group]![key] = value;
    }
    const wire = drawScreen(still({ seat: shot.seat, label: shot.caption, moment: shot.moment, kind: shot.kind ?? 'swap', nav: shot.nav }, env), { still: true });
    // A picture of a screen: nothing on it answers.
    wire.inert = true;
    well.append(wire);
    reveal(wire);
    if (shot.show) {
      const words = shot.show;
      const bring = (): void => {
        const page = wire.querySelector<HTMLElement>(':scope > .wire__body');
        const at = page && [...page.querySelectorAll<HTMLElement>('*')].find((one) => [...one.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim() === words));
        if (!page || !at || !page.offsetHeight) return;
        // The phone is drawn smaller than its points: measure, then count in points.
        const scale = page.getBoundingClientRect().height / page.offsetHeight || 1;
        page.scrollTop += (at.getBoundingClientRect().top - page.getBoundingClientRect().top) / scale - 16;
      };
      bring();
      // Once more when the typeface is in, since lines may have moved.
      void document.fonts.ready.then(bring);
    }
    well.dataset.drawn = '';
  }
}
