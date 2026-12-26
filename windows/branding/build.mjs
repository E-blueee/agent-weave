// Local packaging step. Never overwrite an input or retain its signer.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {basename, resolve} from 'node:path';
import {createRequire} from 'node:module';

const [input, icon, output, version, deps] = process.argv.slice(2);
const {Data, NtExecutable, NtExecutableResource, Resource} =
  createRequire(resolve(deps, 'package.json'))('resedit');
const name = 'Agent Weave';
assert.equal(basename(output), name + '.exe');
const match = /^(\d+)\.(\d+)\.(\d+)(?:-(?:dev|beta)\.(\d+))?$/.exec(version);
assert(match, 'Unrecognised version');
const parts = match.slice(1).map(x => Number(x ?? 0));
assert(parts.every(x => x <= 65535));
const sha = b => createHash('sha256').update(Buffer.from(b)).digest('hex');
const bytes = readFileSync(input);
// Pin the reviewed Windows x64 runtime. Recheck resource layout on runtime upgrades.
assert.equal(sha(bytes), 'd7b30359a09f31dc49dcb9745c8ae5679f70c66883a0e9fe3ae20b3452cff90e');
const exe = NtExecutable.from(bytes, {ignoreCert:true});
const resources = NtExecutableResource.from(exe);
const {VersionInfo, IconGroupEntry} = Resource;
const versions = VersionInfo.fromEntries(resources.entries);
const groups = IconGroupEntry.fromEntries(resources.entries);
assert.equal(versions.length, 1);
assert.equal(groups.length, 1);
const payload = pe => pe.getAllSections().filter(s => s.info.name !== '.rsrc')
  .map(s => [s.info.name, s.data && sha(s.data)]);
const other = entries => entries.filter(r => ![3,14,16].includes(r.type))
  .map(r => JSON.stringify([r.type,r.id,r.lang,sha(r.bin)])).sort();
const sections = payload(exe);
const retained = other(resources.entries);
const v = versions[0];
v.setFileVersion(...parts);
v.setProductVersion(...parts);
const strings = {CompanyName:name, ProductName:name, FileDescription:name,
  InternalName:name, OriginalFilename:basename(output), FileVersion:version, ProductVersion:version};
for (const lang of v.getAllLanguagesForStringValues()) v.setStringValues(lang, strings);
v.outputToResourceEntries(resources.entries);
const ico = readFileSync(icon);
const images = Data.IconFile.from(ico).icons.map(i => i.data);
assert(images.length > 0);
IconGroupEntry.replaceIconsForResource(resources.entries, groups[0].id, groups[0].lang, images);
resources.outputResource(exe);
const result = Buffer.from(exe.generate());
const check = NtExecutable.from(result);
const {entries} = NtExecutableResource.from(check);
assert.deepEqual(payload(check), sections, 'Unexpected change outside PE resources');
assert.deepEqual(other(entries), retained, 'Unexpected change to other Windows resources');
const actual = entries.filter(r=>r.type===3).map(r=>sha(r.bin)).sort();
const expected = images.map(i=>sha(i.isIcon() ? i.generate() : i.bin)).sort();
assert.deepEqual(actual, expected);
const updated = VersionInfo.fromEntries(entries)[0];
for (const lang of updated.getAllLanguagesForStringValues()) {
  const values = updated.getStringValues(lang);
  for (const [key, value] of Object.entries(strings)) assert.equal(values[key],value);
}
writeFileSync(output, result, {flag:'wx'});
console.log(JSON.stringify({version, original:sha(bytes), executable:sha(result),
  icon:sha(ico), images:images.length, signed:false}));
