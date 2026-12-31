import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicationPlan, validateReleaseMetadata } from './worker-publication.mjs';

const version = validateReleaseMetadata(
  JSON.parse(readFileSync('version.json', 'utf8')),
  readFileSync('index.html', 'utf8'),
  readFileSync('sw.js', 'utf8')
);
const exampleVersion = '99.12.3';
const html = `const diagnosticVersion='${exampleVersion}'; Novedades · v${exampleVersion}`;
const sw = `const CACHE='mi-cocina-shell-${exampleVersion}-test';`;
assert.equal(validateReleaseMetadata({ version: exampleVersion }, html, sw), exampleVersion);
assert.throws(() => validateReleaseMetadata({ version: '99.12.4' }, html, sw));
assert.throws(() => validateReleaseMetadata({ version: exampleVersion }, html.replace('Novedades · v99.12.3', 'Novedades · v99.12.4'), sw));
assert.throws(() => validateReleaseMetadata({ version: exampleVersion }, html, sw.replace('99.12.3', '99.12.30')));
assert.throws(() => validateReleaseMetadata({ version: 'not-a-version' }, html, sw));

const no = { publish: false, indexnow: false };
const yes = { publish: true, indexnow: false };
const main = 'refs/heads/main';
const branch = 'refs/heads/review/candidate';
const push = (message, ref = main) => publicationPlan({ ref, eventName: 'push', event: { head_commit: { message } }, version });
const dispatch = (publish, ref = main) => publicationPlan({ ref, eventName: 'workflow_dispatch', event: { inputs: { publish } }, version });
assert.deepEqual(push('Validation only'), no);
assert.deepEqual(push('[indexnow-launch]'), no);
assert.deepEqual(push(`Release [publish-${version}]`), yes);
assert.deepEqual(push(`Release [publish-${version}] [indexnow-launch]`), { publish: true, indexnow: true });
assert.throws(() => push('[publish-0.0.0]'));
assert.throws(() => push(`[publish-${version}] [publish-0.0.0]`));
assert.deepEqual(push(`[publish-${version}]`, branch), no);
assert.deepEqual(dispatch(false), no);
assert.deepEqual(dispatch('false'), no);
assert.deepEqual(dispatch(undefined), no);
assert.deepEqual(dispatch(true), yes);
assert.deepEqual(dispatch('true'), yes);
assert.deepEqual(dispatch(true, branch), no);
assert.deepEqual(publicationPlan({ ref: main, eventName: 'pull_request', event: { inputs: { publish: true }, head_commit: { message: `[publish-${version}]` } }, version }), no);
console.log('PASS release metadata, exact publication marker, branch protection, manual opt-in and IndexNow gate');
