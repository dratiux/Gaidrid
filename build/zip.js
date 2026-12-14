// Dependency-free ZIP writer/reader for the store package.
// Works identically on Windows, macOS and Linux: no bsdtar/tar.exe needed.
// Uses the ZIP "deflate" method (zlib is built into Node) and UTF-8 names.
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

// Fixed DOS timestamp => byte-for-byte reproducible archives.
const DOS_TIME = 0;
const DOS_DATE = 0x21; // 1980-01-01

function createZip(outPath, rootDir, files, dirs) {
  const local = [];
  const central = [];
  let offset = 0;
  let count = 0;

  const add = (name, data, isDir) => {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = isDir ? Buffer.alloc(0) : data;
    const packed = isDir ? raw : zlib.deflateRawSync(raw, { level: 6 });
    const crc = isDir ? 0 : crc32(raw);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034B50, 0);
    lh.writeUInt16LE(20, 4);       // version needed
    lh.writeUInt16LE(0x0800, 6);   // UTF-8 names
    lh.writeUInt16LE(isDir ? 0 : 8, 8);
    lh.writeUInt16LE(DOS_TIME, 10);
    lh.writeUInt16LE(DOS_DATE, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(packed.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    local.push(lh, nameBuf, packed);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014B50, 0);
    ch.writeUInt16LE(20, 4);       // version made by
    ch.writeUInt16LE(20, 6);       // version needed
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(isDir ? 0 : 8, 10);
    ch.writeUInt16LE(DOS_TIME, 12);
    ch.writeUInt16LE(DOS_DATE, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(packed.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);       // extra
    ch.writeUInt16LE(0, 32);       // comment
    ch.writeUInt16LE(0, 34);       // disk
    ch.writeUInt16LE(0, 36);       // internal attrs
    ch.writeUInt32LE(isDir ? 0x10 : 0, 38);
    ch.writeUInt32LE(offset, 42);
    central.push(ch, nameBuf);
    offset += lh.length + nameBuf.length + packed.length;
    count++;
  };

  for (const d of dirs) add(d.endsWith('/') ? d : d + '/', null, true);
  for (const f of files) add(f, fs.readFileSync(path.join(rootDir, f)), false);

  const localBuf = Buffer.concat(local);
  const centralBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054B50, 0);
  eocd.writeUInt16LE(count, 8);
  eocd.writeUInt16LE(count, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(localBuf.length, 16);
  fs.writeFileSync(outPath, Buffer.concat([localBuf, centralBuf, eocd]));
}

function readZip(file) {
  const b = fs.readFileSync(file);
  let eocd = b.length - 22;
  while (eocd >= 0 && b.readUInt32LE(eocd) !== 0x06054B50) eocd--;
  if (eocd < 0) throw new Error('not a ZIP archive (no end-of-central-directory record)');
  const count = b.readUInt16LE(eocd + 10);
  let p = b.readUInt32LE(eocd + 16);
  const out = new Map();
  for (let n = 0; n < count; n++) {
    if (b.readUInt32LE(p) !== 0x02014B50) throw new Error('bad ZIP central directory');
    const method = b.readUInt16LE(p + 10);
    const csize = b.readUInt32LE(p + 20);
    const usize = b.readUInt32LE(p + 24);
    const nameLen = b.readUInt16LE(p + 28);
    const extraLen = b.readUInt16LE(p + 30);
    const commentLen = b.readUInt16LE(p + 32);
    const localOff = b.readUInt32LE(p + 42);
    const name = b.slice(p + 46, p + 46 + nameLen).toString('utf8');
    if (b.readUInt32LE(localOff) !== 0x04034B50) throw new Error('bad ZIP local header: ' + name);
    const dataOff = localOff + 30 + b.readUInt16LE(localOff + 26) + b.readUInt16LE(localOff + 28);
    const packed = b.slice(dataOff, dataOff + csize);
    const raw = method === 8 ? zlib.inflateRawSync(packed) : Buffer.from(packed);
    if (raw.length !== usize) throw new Error('ZIP size mismatch: ' + name);
    out.set(name, raw);
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

module.exports = { createZip, readZip, crc32 };
