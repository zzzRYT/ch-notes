import { adtsToM4a } from "../adts-to-m4a";

// AAC-LC, 22050Hz(index 7), 모노. 페이로드는 아무 바이트나.
function frame(payload: number[]): number[] {
  const length = 7 + payload.length;
  return [0xff, 0xf1, 0x5c, 0x40 | (length >> 11), (length >> 3) & 255, ((length & 7) << 5) | 0x1f, 0xfc, ...payload];
}
const text = (bytes: Uint8Array) => String.fromCharCode(...bytes);
const u32At = (bytes: Uint8Array, at: number) => new DataView(bytes.buffer).getUint32(at);

test("프레임 수·크기·길이를 색인에 적고 음성 데이터를 그대로 담는다", () => {
  const out = adtsToM4a(new Uint8Array([...frame([1, 2, 3]), ...frame([4, 5])]))!;
  const all = text(out);
  expect(all.slice(4, 8)).toBe("ftyp");
  const mdat = all.indexOf("mdat");
  expect([...out.subarray(mdat + 4, mdat + 9)]).toEqual([1, 2, 3, 4, 5]);
  const stsz = all.indexOf("stsz");
  expect([u32At(out, stsz + 12), u32At(out, stsz + 16), u32At(out, stsz + 20)]).toEqual([2, 3, 2]);
  expect(u32At(out, all.indexOf("stco") + 12)).toBe(mdat + 4);
  const mvhd = all.indexOf("mvhd");
  expect([u32At(out, mvhd + 16), u32At(out, mvhd + 20)]).toEqual([22050, 2048]);
});

test("중간에 끊긴 녹음은 온전한 프레임까지만 담는다", () => {
  const cut = [...frame([1, 2, 3]), ...frame([4, 5, 6]).slice(0, 8)];
  const out = adtsToM4a(new Uint8Array(cut))!;
  expect(u32At(out, text(out).indexOf("stsz") + 12)).toBe(1);
});

test("ADTS가 아니면 null — 호출자가 원본을 남긴다", () => {
  expect(adtsToM4a(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8]))).toBeNull();
  expect(adtsToM4a(new Uint8Array())).toBeNull();
});
