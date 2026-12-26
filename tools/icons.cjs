// Offline asset build only. Install sharp@0.35.6 outside the app's runtime.
const {readFileSync, writeFileSync} = require('node:fs');
const {resolve} = require('node:path');
const assert = require('node:assert/strict');
const sharp = require('sharp');

const path = file => resolve(__dirname, '..', file);
const near = readFileSync(path('docs/images/agent-weave.svg'), 'utf8');
// Both views use the same paths. Reveal the full frame for the launch screen.
const far = near.replace('viewBox="280 280 464 464"', 'viewBox="0 0 1024 1024"')
  .replace('x="280" y="280" width="464" height="464" rx="97.44"',
           'x="0" y="0" width="1024" height="1024" rx="218"');
assert(far.includes('viewBox="0 0 1024 1024"') && far.includes('rx="218"'));

function emit(file, bytes) {
  if (process.argv.includes('--check')) {
    assert(bytes.equals(readFileSync(path(file))), 'Stale asset: ' + file);
  } else {
    writeFileSync(path(file), bytes);
  }
}

function ico(frames, sizes) {
  const directory = Buffer.alloc(6 + 16 * sizes.length);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(sizes.length, 4);
  let offset = directory.length;
  const images = sizes.map((size, index) => {
    const png = frames.get(size);
    const entry = 6 + 16 * index;
    directory[entry] = directory[entry + 1] = size === 256 ? 0 : size;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
    return png;
  });
  return Buffer.concat([directory, ...images]);
}

async function build() {
  const desktop = [16, 24, 32, 48, 64, 128, 256];
  const web = [16, 32, 180, 192, 512];
  const hicolor = [16, 22, 24, 32, 48, 64, 128, 256, 512];
  const shared = new Set([...web, ...hicolor]);
  const frames = new Map();
  const source = sharp(Buffer.from(near)).ensureAlpha();
  for (const size of new Set([...desktop, ...shared, 1024])) {
    frames.set(size, await source.clone().resize(size, size).png().toBuffer());
  }
  for (const size of shared) emit('common/icons/' + size + '.png', frames.get(size));
  emit('linux/agent-weave.png', frames.get(1024));
  emit('windows/agent-weave.ico', ico(frames, desktop));
  emit('common/icons/favicon.ico', ico(frames, [16, 32, 48]));
  emit('common/icons/splash.png', await sharp(Buffer.from(far)).png().toBuffer());
}

build().catch(error => { console.error(error); process.exitCode = 1; });
