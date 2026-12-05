/**
 * Small file writers for the desktop packages (npm run installers), so they are made the same way on any computer:
 * - zip files that keep the Unix permissions (a macOS app must stay "executable" inside the zip);
 * - tar.gz files (the portable Linux package);
 * - a macOS "universal" program that holds both the Intel and the Apple Silicon version (what Apple's lipo does).
 */

import { crc32, deflateRawSync, gzipSync } from "node:zlib";

export interface ArchiveEntry {
  /** The path inside the archive, with forward slashes. A folder ends with "/". */
  name: string;
  data?: Buffer;
  /** Unix permissions, for example 0o755 for a program. Default 0o644 (folders 0o755). */
  mode?: number;
}

/** The date and time written into the files, so the same input always gives the same archive. */
const FIXED_DATE = new Date("2026-01-08T12:00:00Z");

function dosDateTime(date: Date): { time: number; day: number } {
  return {
    time: (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | Math.floor(date.getUTCSeconds() / 2),
    day: ((date.getUTCFullYear() - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate(),
  };
}

/** A zip file. Files are compressed; the permissions go into the "Unix" part of each entry. */
export function zipFile(entries: ArchiveEntry[]): Buffer {
  const { time, day } = dosDateTime(FIXED_DATE);
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const folder = entry.name.endsWith("/");
    const raw = entry.data ?? Buffer.alloc(0);
    const packed = folder || raw.length === 0 ? raw : deflateRawSync(raw, { level: 9 });
    const method = folder || raw.length === 0 ? 0 : 8;
    const crc = crc32(raw);
    const name = Buffer.from(entry.name, "utf8");
    const mode = (folder ? 0o040000 : 0o100000) | (entry.mode ?? (folder ? 0o755 : 0o644));

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // the name is UTF-8
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, packed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // made on Unix, so the permissions below are read
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(day, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(((mode << 16) | (folder ? 0x10 : 0)) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + packed.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/** A .tar.gz file (the "ustar" tar format). */
export function tarGzFile(entries: ArchiveEntry[]): Buffer {
  const blocks: Buffer[] = [];
  const mtime = Math.floor(FIXED_DATE.getTime() / 1000);
  for (const entry of entries) {
    const folder = entry.name.endsWith("/");
    const data = entry.data ?? Buffer.alloc(0);
    const header = Buffer.alloc(512);
    let name = entry.name;
    let prefix = "";
    if (Buffer.byteLength(name) > 100) {
      const cut = name.lastIndexOf("/", name.length - 2);
      prefix = name.slice(0, cut);
      name = name.slice(cut + 1);
    }
    const octal = (value: number, width: number) => `${value.toString(8).padStart(width - 1, "0")}\0`;
    header.write(name, 0, 100, "utf8");
    header.write(octal(entry.mode ?? (folder ? 0o755 : 0o644), 8), 100, "ascii");
    header.write(octal(0, 8), 108, "ascii");
    header.write(octal(0, 8), 116, "ascii");
    header.write(octal(folder ? 0 : data.length, 12), 124, "ascii");
    header.write(octal(mtime, 12), 136, "ascii");
    header.write("        ", 148, "ascii");
    header.write(folder ? "5" : "0", 156, "ascii");
    header.write("ustar\0", 257, "ascii");
    header.write("00", 263, "ascii");
    header.write("root", 265, "ascii");
    header.write("root", 297, "ascii");
    header.write(prefix, 345, 155, "utf8");
    let sum = 0;
    for (const byte of header) sum += byte;
    header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, "ascii");
    blocks.push(header);
    if (!folder && data.length > 0) {
      blocks.push(data);
      const pad = (512 - (data.length % 512)) % 512;
      if (pad) blocks.push(Buffer.alloc(pad));
    }
  }
  blocks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(blocks), { level: 9 });
}

/**
 * A macOS universal program made of several one-architecture programs (a "fat" Mach-O file): a small table of
 * contents, then each program at an aligned place. Each keeps its own signature.
 */
export function universalMachO(programs: Buffer[]): Buffer {
  const slices = programs.map((data) => {
    if (data.readUInt32LE(0) !== 0xfeedfacf) throw new Error("not a 64-bit Mach-O program");
    const cpuType = data.readInt32LE(4);
    // arm64 programs are placed on 16 KB pages, Intel ones on 4 KB pages (as Apple's lipo does).
    const align = cpuType === 0x0100000c ? 14 : 12;
    return { data, cpuType, cpuSubtype: data.readInt32LE(8), align };
  });
  const header = Buffer.alloc(8 + 20 * slices.length);
  header.writeUInt32BE(0xcafebabe, 0);
  header.writeUInt32BE(slices.length, 4);
  const parts: Buffer[] = [header];
  let offset = header.length;
  slices.forEach((slice, i) => {
    const size = 1 << slice.align;
    const start = Math.ceil(offset / size) * size;
    if (start > offset) parts.push(Buffer.alloc(start - offset));
    const at = 8 + 20 * i;
    header.writeInt32BE(slice.cpuType, at);
    header.writeInt32BE(slice.cpuSubtype, at + 4);
    header.writeUInt32BE(start, at + 8);
    header.writeUInt32BE(slice.data.length, at + 12);
    header.writeUInt32BE(slice.align, at + 16);
    parts.push(slice.data);
    offset = start + slice.data.length;
  });
  return Buffer.concat(parts);
}

/** The Mach-O load commands of a one-architecture program (for the tests: for example its code signature). */
export function machOCommands(data: Buffer): number[] {
  const count = data.readUInt32LE(16);
  const commands: number[] = [];
  let at = 32;
  for (let i = 0; i < count; i++) {
    commands.push(data.readUInt32LE(at));
    at += data.readUInt32LE(at + 4);
  }
  return commands;
}
