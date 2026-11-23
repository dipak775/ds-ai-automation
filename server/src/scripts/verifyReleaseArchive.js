import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const archive = process.argv[2];
assert(archive, 'Archive path is required');

function zipEntries(file) {
  const buffer = fs.readFileSync(file);
  const minimumEocd = 22;
  const searchStart = Math.max(0, buffer.length - 0xffff - minimumEocd);
  let eocd = -1;
  for (let offset = buffer.length - minimumEocd; offset >= searchStart; offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  assert(eocd >= 0, 'Invalid ZIP: end-of-central-directory record not found');
  const count = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  assert.notEqual(count, 0xffff, 'ZIP64 archives are not supported by this verifier');
  assert.notEqual(centralOffset, 0xffffffff, 'ZIP64 archives are not supported by this verifier');
  assert(centralOffset + centralSize <= buffer.length, 'Invalid ZIP central directory bounds');

  const entries = [];
  let offset = centralOffset;
  for (let index = 0; index < count; index += 1) {
    assert.equal(buffer.readUInt32LE(offset), 0x02014b50, 'Invalid ZIP central directory entry');
    const flags = buffer.readUInt16LE(offset + 8);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const encoding = (flags & 0x0800) !== 0 ? 'utf8' : 'latin1';
    entries.push(buffer.toString(encoding, offset + 46, offset + 46 + nameLength));
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

const entries = zipEntries(archive);
const unsafe = entries.filter((entry) => {
  const normalized = entry.replaceAll('\\', '/');
  const base = path.posix.basename(normalized).toLowerCase();
  return base === '.env' ||
    /\s\(2\)(?:\.|$)/i.test(base) ||
    /(^|\/)(node_modules|dist)(\/|$)/i.test(normalized) ||
    /\.(pem|key|p12|pfx)$/i.test(base) ||
    /(^|[._-])(credentials?|secrets?|tokens?)([._-]|$)/i.test(base);
});
assert.deepEqual(unsafe, [], `Unsafe release entries: ${unsafe.join(', ')}`);
assert(entries.some((entry) => entry.replaceAll('\\', '/').endsWith('server/.env.example')), 'server/.env.example is missing');
console.log(JSON.stringify({ passed: true, archive, entryCount: entries.length, unsafeEntries: 0, inspector: 'Node.js ZIP central directory' }, null, 2));
