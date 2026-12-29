import { node } from './review-builder.ts';
import type { Checkpoint, JourneyRun, JourneyView } from './journey-contract.ts';

// Use the original local runtime for each recording, even when two
// recordings in the same comparison came from different player builds.
export function journeyPlayer(title: string, data: JourneyRun, trace: (step: Checkpoint | null) => void,
    observe?: (view: JourneyView) => void) {
  const { player, renderer, document, number, revision, layout, scale } = data;
  if (!/^\/[\w/-]*\/runtime\/[a-f0-9]{64}\/player\.html$/.test(player) ||
      !player.endsWith('/runtime/' + renderer + '/player.html') ||
      new URL(player, location.origin).origin !== location.origin) throw Error('Invalid journey player.');
  const frame = node('iframe');
  frame.title = title;
  frame.referrerPolicy = 'no-referrer';
  const loaded = new Promise<void>(resolve => { frame.onload = () => resolve(); });
  frame.src = player;
  async function start() {
    let timer = 0;
    const mount = async () => {
      await loaded;
      if (!frame.isConnected) return;
      const play = frame.contentWindow?.mountJourney;
      if (!play) throw Error('The retained player is unavailable. Check the local runtime.');
      await play({ document, number, player, renderer, revision, layout, scale },
        height => { frame.style.height = height + 'px'; }, trace, observe);
    };
    try {
      await Promise.race([mount(), new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(Error('Unable to open Preview. Check the saved player.')), 30000);
      })]);
    } finally {
      window.clearTimeout(timer);
    }
  }
  return { frame, start };
}
