import { readReport } from '../../../tools/quality-state.mjs';

export const GET = () => Response.json(readReport());
