import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync('index.html','utf8');
const url='https://www.facebook.com/1572766102577839';
const links=[...html.matchAll(/<a class="recipe-facebook-link official-facebook-link" href="([^"]+)" target="_blank" rel="noopener noreferrer">/g)];
assert.equal(links.length,2);for(const match of links)assert.equal(match[1],url);
assert.ok(html.includes('function officialFacebookLink()'));
assert.ok(html.includes('+officialFacebookLink()+'));
const profile=html.split('\n').find(line=>line.startsWith('function profileScreen()'));
assert.ok(profile?.includes('card(officialFacebookLink()+'));
assert.ok(profile?.includes('data-tab="soporte">Ayuda y contacto</button>'));
assert.ok(html.includes('Compartir en Facebook'));
// Release consistency is validated separately by worker-publication.mjs.
console.log('PASS official Facebook page links, independent from sharing');
