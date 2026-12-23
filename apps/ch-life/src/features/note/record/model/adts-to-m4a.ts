// 녹음은 ADTS AAC로 한다 — 앱이 중간에 죽어도 거기까지는 읽힌다(m4a는 끝맺지 못하면 통째로 못 연다).
// 대신 ADTS는 색인이 없어 Android(ExoPlayer)가 탐색하지 못한다. 끝난 녹음은 여기서 m4a로 다시 담는다.
const SAMPLE_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
const SAMPLES_PER_FRAME = 1024;

const u32 = (...values: number[]): number[] =>
  values.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
const u16 = (v: number): number[] => [(v >>> 8) & 255, v & 255];
const chars = (s: string): number[] => Array.from(s, (c) => c.charCodeAt(0));

type Part = number[] | Uint8Array;
function join(parts: Part[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
const box = (type: string, ...parts: Part[]): Uint8Array =>
  join([u32(8 + parts.reduce((n, p) => n + p.length, 0)), chars(type), ...parts]);
// MPEG-4 descriptor. 여기서 쓰는 길이는 전부 128 미만이다.
const descriptor = (tag: number, body: number[]): number[] => [tag, body.length, ...body];

/** 읽을 수 있는 프레임이 하나도 없으면 null. 잘린 마지막 프레임은 버린다. */
export function adtsToM4a(src: Uint8Array): Uint8Array | null {
  const frames: Uint8Array[] = [];
  let config: { objectType: number; rateIndex: number; channels: number } | null = null;
  let i = 0;
  while (i + 7 <= src.length) {
    if (src[i] !== 0xff || (src[i + 1]! & 0xf6) !== 0xf0) {
      i += 1;
      continue;
    }
    const header = src[i + 1]! & 1 ? 7 : 9;
    const length = ((src[i + 3]! & 3) << 11) | (src[i + 4]! << 3) | (src[i + 5]! >> 5);
    if (length <= header) {
      i += 1;
      continue;
    }
    if (i + length > src.length) break;
    config ??= {
      objectType: (src[i + 2]! >> 6) + 1,
      rateIndex: (src[i + 2]! >> 2) & 15,
      channels: ((src[i + 2]! & 1) << 2) | (src[i + 3]! >> 6),
    };
    frames.push(src.subarray(i + header, i + length));
    i += length;
  }
  const rate = config && SAMPLE_RATES[config.rateIndex];
  if (!config || !rate) return null;

  const duration = frames.length * SAMPLES_PER_FRAME;
  const dataSize = frames.reduce((n, f) => n + f.length, 0);
  const bitrate = Math.round((dataSize * 8 * rate) / duration);
  const asc = (config.objectType << 11) | (config.rateIndex << 7) | (config.channels << 3);
  const esds = box(
    "esds",
    u32(0),
    descriptor(3, [
      ...u16(1),
      0,
      ...descriptor(4, [0x40, 0x15, 0, 0, 0, ...u32(bitrate, bitrate), ...descriptor(5, u16(asc))]),
      ...descriptor(6, [2]),
    ]),
  );
  const mp4a = box(
    "mp4a",
    u32(0), u16(0), u16(1), u32(0, 0),
    u16(config.channels), u16(16), u32(0), u16(rate), u16(0),
    esds,
  );
  const matrix = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

  const ftyp = box("ftyp", chars("M4A "), u32(0), chars("M4A mp42isom"));
  const mdat = box("mdat", ...frames);
  const stsz = new Uint8Array(frames.length * 4);
  const view = new DataView(stsz.buffer);
  frames.forEach((f, n) => view.setUint32(n * 4, f.length));
  const stbl = box(
    "stbl",
    box("stsd", u32(0, 1), mp4a),
    box("stts", u32(0, 1, frames.length, SAMPLES_PER_FRAME)),
    box("stsc", u32(0, 1, 1, frames.length, 1)),
    box("stsz", u32(0, 0, frames.length), stsz),
    box("stco", u32(0, 1, ftyp.length + 8)),
  );
  const moov = box(
    "moov",
    box("mvhd", u32(0, 0, 0, rate, duration, 0x10000), u16(0x100), u16(0), u32(0, 0), matrix, u32(0, 0, 0, 0, 0, 0, 2)),
    box(
      "trak",
      box("tkhd", u32(7, 0, 0, 1, 0, duration, 0, 0, 0), u16(0x100), u16(0), matrix, u32(0, 0)),
      box(
        "mdia",
        box("mdhd", u32(0, 0, 0, rate, duration), u16(0x55c4), u16(0)),
        box("hdlr", u32(0, 0), chars("soun"), u32(0, 0, 0), [0]),
        box(
          "minf",
          box("smhd", u32(0, 0)),
          box("dinf", box("dref", u32(0, 1), box("url ", u32(1)))),
          stbl,
        ),
      ),
    ),
  );
  return join([ftyp, mdat, moov]);
}
