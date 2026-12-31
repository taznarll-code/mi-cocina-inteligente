import assert from 'node:assert/strict';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// The release is defined once in version.json; mismatches must block validation.
export function validateReleaseMetadata(meta, html, worker) {
  const version = meta?.version;
  assert.equal(typeof version, 'string', 'Missing release version');
  assert.match(version, /^\d+\.\d+\.\d+$/, 'Invalid release version');
  assert.equal(html.match(/const diagnosticVersion='([^']+)'/)?.[1], version, 'Diagnostic version differs from version.json');
  assert.equal(html.match(/Novedades · v(\d+\.\d+\.\d+)/)?.[1], version, 'Visible version differs from version.json');
  const cacheVersion = worker.match(/const CACHE='mi-cocina-shell-(\d+\.\d+\.\d+)(?:-[^']+)?';/)?.[1];
  assert.equal(cacheVersion, version, 'Service-worker cache version differs from version.json');
  return version;
}

// A green check is never permission to publish: only main + explicit intent.
// Match the current release exactly, not a hard-coded historical release.
export function publicationPlan({ ref, eventName, event = {}, version }) {
  if (ref !== 'refs/heads/main') return { publish: false, indexnow: false };
  if (eventName === 'workflow_dispatch') {
    const requested = event.inputs?.publish;
    return { publish: requested === true || requested === 'true', indexnow: false };
  }
  if (eventName !== 'push') return { publish: false, indexnow: false };
  const message = event.head_commit?.message ?? '';
  const markers = [...message.matchAll(/\[publish-([^\]\r\n]*)\]/g)].map(match => match[1]);
  if (markers.length === 0) return { publish: false, indexnow: false };
  assert.deepEqual(markers, [version], 'Publication marker must uniquely match version.json');
  return { publish: true, indexnow: message.includes('[indexnow-launch]') };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const version = validateReleaseMetadata(
    JSON.parse(readFileSync('version.json', 'utf8')),
    readFileSync('index.html', 'utf8'),
    readFileSync('sw.js', 'utf8')
  );
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const plan = publicationPlan({ ref: process.env.GITHUB_REF, eventName: process.env.GITHUB_EVENT_NAME, event, version });
  assert.ok(process.env.GITHUB_OUTPUT, 'Missing GitHub Actions output path');
  appendFileSync(process.env.GITHUB_OUTPUT, `publish=${plan.publish}\nindexnow=${plan.indexnow}\nversion=${version}\n`);
  console.log(`Release ${version}: validation successful; publish=${plan.publish}; indexnow=${plan.indexnow}`);
}
