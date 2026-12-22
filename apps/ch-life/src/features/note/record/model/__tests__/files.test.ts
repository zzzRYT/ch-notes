import { deleteRecording, finalizeRecording, listRecordings, markPending, recoverRecordings } from "../files";

// 메모리 파일시스템 — expo-file-system의 쓰는 부분만.
const mockFs = new Map<string, Uint8Array | string>();
jest.mock("expo-file-system", () => {
  const join = (parts: (string | { path: string })[]) =>
    parts.map((p) => (typeof p === "string" ? p : p.path)).join("/");
  class File {
    path: string;
    constructor(...parts: (string | { path: string })[]) { this.path = join(parts); }
    get name() { return this.path.split("/").pop()!; }
    get uri() { return `file:///${this.path}`; }
    get exists() { return mockFs.has(this.path); }
    create() { mockFs.set(this.path, ""); }
    write(c: Uint8Array | string) { mockFs.set(this.path, c); }
    async text() { return mockFs.get(this.path) as string; }
    async bytes() { return mockFs.get(this.path) as Uint8Array; }
    delete() { mockFs.delete(this.path); }
    move(to: File) { mockFs.set(to.path, mockFs.get(this.path)!); mockFs.delete(this.path); this.path = to.path; }
  }
  class Directory {
    path: string;
    constructor(...parts: (string | { path: string })[]) { this.path = join(parts); }
    get name() { return this.path.split("/").pop()!; }
    get exists() { return [...mockFs.keys()].some((k) => k.startsWith(`${this.path}/`)); }
    create() {}
    list() {
      const names = new Set(
        [...mockFs.keys()].filter((k) => k.startsWith(`${this.path}/`)).map((k) => k.slice(this.path.length + 1)),
      );
      return [...new Set([...names].map((n) => n.split("/")[0]!))].map((n) =>
        names.has(n) ? new File(this.path, n) : new Directory(this.path, n),
      );
    }
    delete() { for (const k of [...mockFs.keys()]) if (k.startsWith(`${this.path}/`)) mockFs.delete(k); }
  }
  return { File, Directory, Paths: { document: { path: "doc" }, cache: { path: "cache" } } };
});

const adts = new Uint8Array([0xff, 0xf1, 0x5c, 0x40, 0x01, 0x3f, 0xfc, 1, 2]);
const TEMP = "file:///var/ABC/Library/Caches/ExpoAudio/rec.aac";
function interrupted(noteId: string, recId: string, bytes = adts) {
  mockFs.set("cache/ExpoAudio/rec.aac", bytes);
  markPending(noteId, recId, TEMP);
}

beforeEach(() => mockFs.clear());

test("끝난 녹음은 문서 디렉터리의 m4a가 되고 임시 파일은 남지 않는다", async () => {
  interrupted("n1", "100");
  expect(listRecordings("n1")).toEqual([]);
  await finalizeRecording("n1", "100");
  expect(listRecordings("n1")).toEqual([{ id: "100", uri: "file:///doc/recordings/n1/100.m4a" }]);
  expect([...mockFs.keys()]).toEqual(["doc/recordings/n1/100.m4a"]);
});

test("변환할 수 없으면 원본을 남긴다", async () => {
  interrupted("n1", "100", new Uint8Array([1, 2, 3]));
  await finalizeRecording("n1", "100");
  expect([...mockFs.keys()]).toEqual(["doc/recordings/n1/100.aac"]);
});

test("앱을 켜면 중단된 녹음을 거두고, 노트가 없는 녹음만 지운다", async () => {
  interrupted("kept", "100");
  mockFs.set("doc/recordings/gone/200.m4a", adts);
  await recoverRecordings(async (id) => id === "kept", () => false);
  expect([...mockFs.keys()]).toEqual(["doc/recordings/kept/100.m4a"]);
});

test("노트 조회가 실패하면 지우지 않고, 녹음 중인 것은 건드리지 않는다", async () => {
  mockFs.set("doc/recordings/n1/200.m4a", adts);
  interrupted("n2", "300");
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  await recoverRecordings(
    async () => { throw new Error("db"); },
    (rec) => rec === "300",
  );
  expect(mockFs.has("doc/recordings/n1/200.m4a")).toBe(true);
  expect(mockFs.has("doc/recordings/n2/300.pending")).toBe(true);
  warn.mockRestore();
});

test("녹음 삭제는 그 녹음만 지운다", () => {
  mockFs.set("doc/recordings/n1/100.m4a", adts);
  mockFs.set("doc/recordings/n1/200.m4a", adts);
  deleteRecording("n1", "100");
  expect(listRecordings("n1").map((r) => r.id)).toEqual(["200"]);
});
