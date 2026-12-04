'use strict';
// Fixed application inventory. No environment, user data or secret values emitted.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = '/app', next = '/app/apps/cms/.next';
const build = fs.readFileSync(next + '/BUILD_ID', 'utf8').trim();
if (!/^[A-Za-z0-9_-]{5,100}$/.test(build)) throw Error('build id');
const sensitive = /^(?:\.env(?:\..*)?|credentials(?:\..*)?|secrets?(?:\..*)?|id_(?:rsa|ed25519)(?:\..*)?)$|\.(?:pem|key|p12|pfx)$/i;
const textFile = /\.(?:js|cjs|mjs|json|html|rsc|css|txt|map)$/i;
const digest = x => crypto.createHash('sha256').update(x).digest('hex');
const canonical = x => Array.isArray(x) ? x.map(canonical) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canonical(x[k])])) : x;
const entries = [];
const normalizeArtifact = artifactNormalizer.create(
  JSON.parse(fs.readFileSync(next + '/server/server-reference-manifest.json','utf8')),
  () => require('/app/node_modules/next/dist/compiled/acorn').parse);
function walk(full) {
  // This is the only excluded subtree, generated after startup, without application code.
  if (full === next + '/cache') return;
  const rel = path.relative(root, full), generated = full.startsWith(next + '/');
  const normalized = generated ? rel.split(build).join('__BUILD_ID__') : rel;
  const st = fs.lstatSync(full), name = path.basename(full);
  if (sensitive.test(name)) throw Error('sensitive file name');
  const meta = [st.mode & 0o777, st.uid, st.gid];
  if (st.isSymbolicLink()) {
    const link = fs.readlinkSync(full);
    const target = path.resolve(path.dirname(full), link);
    if (!target.startsWith(root + '/')) throw Error('external link');
    entries.push([normalized, 'link', ...meta, link]); return;
  }
  if (st.isDirectory()) {
    entries.push([normalized, 'directory', ...meta]);
    for (const name of fs.readdirSync(full).sort()) walk(path.join(full, name));
    return;
  }
  if (!st.isFile()) throw Error('unexpected file type');
  let buf = fs.readFileSync(full), semantic;
  if (generated && (textFile.test(name) || name === 'BUILD_ID')) {
    let text = buf.toString('utf8').split(build).join('__BUILD_ID__');
    if (name.endsWith('.json') || name.endsWith('.map')) {
      let obj;
      try { obj = JSON.parse(text); } catch (_) { throw Error('invalid generated json'); }
      text = JSON.stringify(canonical(obj));
      if (name.endsWith('.nft.json')) {
        if (!obj || !Number.isInteger(obj.version) || !Array.isArray(obj.files) || obj.files.some(f => typeof f !== 'string' || path.isAbsolute(f))) throw Error('invalid trace');
        // A trace is a list of dependencies to copy, not an execution sequence.
        // Sort without dropping duplicates or changing any path or other field.
        semantic = Buffer.from(JSON.stringify(canonical({...obj, files: [...obj.files].sort()})));
      }
    }
    const normalizedArtifact = normalizeArtifact(rel, text);
    if (normalizedArtifact !== null) semantic = Buffer.from(normalizedArtifact);
    buf = Buffer.from(text);
  }
  entries.push([normalized, 'file', ...meta, digest(buf), digest(semantic || buf)]);
}
walk(root);
entries.sort((a,b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
const routes = JSON.parse(fs.readFileSync(next + '/server/app-paths-manifest.json', 'utf8'));
if (!routes || Object.keys(routes).some(k => !/^\/[a-zA-Z0-9/_().\[\]-]+$/.test(k))) throw Error('route manifest');
function has(file, text) { try { return fs.readFileSync(file, 'utf8').includes(text); } catch (_) { return false; } }
process.stdout.write(JSON.stringify({entries, routes: Object.keys(routes).sort(),
  versions: {node: process.versions.node, next: require('/app/node_modules/next/package.json').version},
  markers: {link: has(next + '/server/app/admin/page.js', '/admin/planejamento/atas-audio'),
    content: has(next + '/server/app/admin/planejamento/atas-audio/page.js', 'Do PRD ao piloto') &&
             has(next + '/server/app/admin/planejamento/atas-audio/page.js', 'Alinhamento institucional')}}));
