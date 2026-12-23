import { Platform } from "react-native";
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

const mockExclude = jest.fn(() => true);
const mockLookup = jest.fn((): { exclude: typeof mockExclude } | null => ({ exclude: mockExclude }));
jest.mock("expo-modules-core", () => ({
  requireOptionalNativeModule: (name: string) => {
    expect(name).toBe("RecordingBackup");
    return mockLookup();
  },
}));

test("iOS는 기존 녹음이 있는 앱 시작과 폴더 재생성, 저장 때마다 백업 제외를 확인한다", async () => {
  mockExclude.mockClear();
  mockFs.set("doc/recordings/old/1.aac", adts);
  await recoverRecordings(async () => true, () => false);
  expect(mockExclude).toHaveBeenCalledTimes(1);
  expect(mockFs.get("doc/recordings/old/1.aac")).toBe(adts);
  mockFs.clear();
  interrupted("new", "2");
  expect(mockExclude).toHaveBeenCalledTimes(2);
  await finalizeRecording("new", "2");
  expect(mockExclude).toHaveBeenCalledTimes(3);
});

test("백업 제외 실패 시 새 녹음을 막고 임시 파일과 표시를 보존해 재시작 때 복구한다", async () => {
  mockExclude.mockReturnValueOnce(false);
  expect(() => markPending("n1", "1", TEMP)).toThrow();
  expect(mockFs.size).toBe(0);
  interrupted("n1", "2", new Uint8Array([1]));
  mockExclude.mockImplementationOnce(() => { throw new Error("io"); });
  await expect(finalizeRecording("n1", "2")).rejects.toThrow("io");
  expect(mockFs.has("doc/recordings/n1/2.pending")).toBe(true);
  expect(mockFs.has("cache/ExpoAudio/rec.aac")).toBe(true);
  await recoverRecordings(async () => true, () => false);
  expect([...mockFs.keys()]).toEqual(["doc/recordings/n1/2.aac"]);
});

test("모듈이 없는 기존 설치본과 Android는 기존 저장 경로를 쓴다", async () => {
  mockLookup.mockReturnValueOnce(null).mockReturnValueOnce(null);
  interrupted("n1", "1");
  await finalizeRecording("n1", "1");
  const os = jest.replaceProperty(Platform, "OS", "android");
  try {
    mockLookup.mockClear();
    interrupted("n1", "2");
    await finalizeRecording("n1", "2");
    expect(mockLookup).not.toHaveBeenCalled();
    expect(listRecordings("n1")).toHaveLength(2);
  } finally {
    os.restore();
  }
});
