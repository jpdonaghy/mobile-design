import {resolve} from 'node:path';
import {serveStudy} from '../devices/serve.mjs';

const here = import.meta.dirname;
const styles = '<link rel="stylesheet" href="/anatomy.css">';
const app = '<script type="module" src="/anatomy.js"></script>';
await serveStudy({
  port:4601, title:'Aura Anatomy',
  flutter:resolve(here,'.build/aura_gallery/build/web'),
  files:{
    '/anatomy.js':resolve(here,'anatomy.js'),
    '/anatomy.css':resolve(here,'anatomy.css'),
    '/passage.js':resolve(here,'passage.js'),
    '/flight.js':resolve(here,'../../site/lib/flight.js'),
    '/scenes.json':resolve(here,'../../site/lib/scenes.g.json'),
  },
  enhance(html,feature) {
    if (feature) html = html.replace('data-aura-view data-aura-lazy', 'data-inspectable data-aura-view data-aura-lazy');
    return html.replace('</head>', styles+app+'</head>');
  },
});
