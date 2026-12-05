import { gunzipSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { machOCommands, tarGzFile, universalMachO, zipFile } from "../scripts/archive";
import { bmpFile, icnsFile, icoFile } from "../scripts/icons";

/** Read a zip back: every entry's name, Unix permissions and contents. */
function readZip(zip: Buffer): { name: string; mode: number; data: Buffer }[] {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const entries = [];
  for (let i = 0; i < count; i++) {
    expect(zip.readUInt32LE(at)).toBe(0x02014b50);
    const method = zip.readUInt16LE(at + 10);
    const packed = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const mode = zip.readUInt32LE(at + 38) >>> 16;
    const local = zip.readUInt32LE(at + 42);
    const name = zip.subarray(at + 46, at + 46 + nameLength).toString("utf8");
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const body = zip.subarray(start, start + packed);
    entries.push({ name, mode, data: method === 8 ? inflateRawSync(body) : Buffer.from(body) });
    at += 46 + nameLength;
  }
  return entries;
}

describe("package writers (npm run installers)", () => {
  it("zip: keeps the files and their Unix permissions (a Mac app must stay executable)", () => {
    const program = Buffer.from("#!/bin/sh\necho hi\n".repeat(50));
    const zip = zipFile([
      { name: "Knowhold.app/" },
      { name: "Knowhold.app/Contents/MacOS/Knowhold", data: program, mode: 0o755 },
      { name: "Knowhold.app/Contents/Info.plist", data: Buffer.from("<plist/>") },
    ]);
    const back = readZip(zip);
    expect(back.map((e) => [e.name, (e.mode & 0o777).toString(8)])).toEqual([
      ["Knowhold.app/", "755"],
      ["Knowhold.app/Contents/MacOS/Knowhold", "755"],
      ["Knowhold.app/Contents/Info.plist", "644"],
    ]);
    expect(back[1]?.data.equals(program)).toBe(true);
    // The same input gives the same file.
    expect(zipFile([{ name: "a", data: program }]).equals(zipFile([{ name: "a", data: program }]))).toBe(true);
  });

  it("tar.gz: a valid ustar archive with permissions and sizes", () => {
    const tar = gunzipSync(tarGzFile([{ name: "k/" }, { name: "k/knowhold", data: Buffer.from("ELF!"), mode: 0o755 }]));
    const header = tar.subarray(512, 1024);
    expect(header.subarray(0, 10).toString()).toBe("k/knowhold");
    expect(header.subarray(100, 107).toString()).toBe("0000755");
    expect(Number.parseInt(header.subarray(124, 135).toString(), 8)).toBe(4);
    expect(header.subarray(257, 262).toString()).toBe("ustar");
    // The checksum is the sum of the header's bytes, with its own field counted as spaces.
    let sum = 0;
    header.forEach((b, i) => (sum += i >= 148 && i < 156 ? 32 : b));
    expect(Number.parseInt(header.subarray(148, 154).toString(), 8)).toBe(sum);
    expect(tar.subarray(1024, 1028).toString()).toBe("ELF!");
    expect(tar.length % 512).toBe(0);
  });

  it("a universal Mac program holds both programs, each at an aligned place", () => {
    const thin = (cpu: number, size: number) => {
      const b = Buffer.alloc(size);
      b.writeUInt32LE(0xfeedfacf, 0);
      b.writeInt32LE(cpu, 4);
      b.writeInt32LE(0, 8);
      b.writeUInt32LE(1, 16); // one load command: a code signature
      b.writeUInt32LE(0x1d, 32);
      b.writeUInt32LE(16, 36);
      return b;
    };
    const arm = thin(0x0100000c, 5000);
    const intel = thin(0x01000007, 7000);
    expect(machOCommands(arm)).toEqual([0x1d]);
    const fat = universalMachO([arm, intel]);
    expect(fat.readUInt32BE(0)).toBe(0xcafebabe);
    expect(fat.readUInt32BE(4)).toBe(2);
    const slice = (i: number) => ({ cpu: fat.readInt32BE(8 + 20 * i), offset: fat.readUInt32BE(16 + 20 * i), size: fat.readUInt32BE(20 + 20 * i), align: fat.readUInt32BE(24 + 20 * i) });
    expect(slice(0)).toMatchObject({ cpu: 0x0100000c, offset: 16384, size: 5000, align: 14 });
    expect(slice(1).offset % 4096).toBe(0);
    expect(fat.subarray(slice(1).offset, slice(1).offset + 7000).equals(intel)).toBe(true);
    expect(() => universalMachO([Buffer.alloc(64)])).toThrow(/Mach-O/);
  });

  it("icons: .ico and .icns list their pictures, and .bmp is a bottom-up 24-bit picture", () => {
    const png = (n: number) => Buffer.from(`PNG${n}`);
    const ico = icoFile([{ size: 16, data: png(16) }, { size: 256, data: png(256) }]);
    expect([ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([1, 2]);
    expect([ico[6], ico[22]]).toEqual([16, 0]); // 256 is written as 0
    expect(ico.subarray(ico.readUInt32LE(6 + 12), ico.readUInt32LE(6 + 12) + 5).toString()).toBe("PNG16");
    const icns = icnsFile(new Map([[16, png(16)], [1024, png(1024)]]));
    expect(icns.subarray(0, 4).toString()).toBe("icns");
    expect(icns.readUInt32BE(4)).toBe(icns.length);
    expect(icns.subarray(8, 12).toString()).toBe("icp4");
    expect(icns.includes(Buffer.from("ic10"))).toBe(true);
    // A 2 x 1 picture: red then blue, each row padded to 4 bytes.
    const bmp = bmpFile(2, 1, [255, 0, 0, 255, 0, 0, 255, 255]);
    expect(bmp.subarray(0, 2).toString()).toBe("BM");
    expect(bmp.readUInt32LE(2)).toBe(bmp.length);
    expect([...bmp.subarray(54, 60)]).toEqual([0, 0, 255, 255, 0, 0]);
    expect(bmp.length).toBe(54 + 8);
  });
});
