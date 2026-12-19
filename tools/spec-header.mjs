// Read the same YAML front matter as the gallery, including quoted IDs and block lists.
import { parse } from 'yaml';
import { validateSpec } from '../site/lib/authoring.ts';

export function specHeader(path, body) {
  const block = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(body);
  if (!block) throw Error(path + ' needs YAML front matter between --- lines');
  let data;
  try { data = parse(block[1]); }
  catch (error) { throw Error(path + ' · ' + error.message); }
  validateSpec(path, data ?? {});
  return { status: 'spec', deps: [], ...data };
}
