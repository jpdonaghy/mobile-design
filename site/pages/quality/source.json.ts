import { catalog } from '../../lib/quality';
import { sourceVersion, wikiCurrent } from '../../../tools/quality-state.mjs';
import { flutterStatus } from '../../../tools/flutter-state.mjs';

export const GET = () => Response.json({
  version: sourceVersion(), rows: catalog(), wiki: wikiCurrent(), flutter: flutterStatus(),
  base: import.meta.env.BASE_URL.replace(/\/+$/, ''),
});
