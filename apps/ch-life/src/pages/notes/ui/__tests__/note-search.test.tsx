import React from "react";
import { Text, TextInput } from "react-native";
import { act, create } from "react-test-renderer";
import { NoteRepoProvider, type Note, type NoteRepo, type NoteSearchHit } from "@/entities/note";
import { NotesPage } from "../NotesPage";

const mockSaveLive = jest.fn();
const mockRunImport = jest.fn();
const mockReload = jest.fn();
let mockSaved: (id: string, patch: Partial<Note>) => void;
let mockWidth = 400;
let mockDraftNoteId: string | null = null;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 800, scale: 1, fontScale: 1 }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("react").useEffect(cb, [cb]);
  },
}));
jest.mock("uniwind", () => ({ Uniwind: { setTheme: jest.fn(), updateCSSVariables: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/features/note/import", () => ({ useNoteImport: () => ({ runImport: mockRunImport }) }));
jest.mock("@/features/note/export", () => ({ exportNote: jest.fn() }));
jest.mock("@/widgets/note-editor", () => ({
  saveLive: (...args: unknown[]) => mockSaveLive(...args),
  NoteEditor: () => null,
  SermonMetaHeader: () => null,
  useNoteDraft: ({ noteId, onSaved }: { noteId: string | null; onSaved: typeof mockSaved }) => {
    mockSaved = onSaved;
    mockDraftNoteId = noteId;
    return { body: [], reload: mockReload, flush: jest.fn(), snapshot: jest.fn(), setSaveErr: jest.fn() };
  },
}));
jest.mock("../BiblePanel", () => ({ BiblePanel: () => null }));

const note = (id: string, title: string): Note => ({
  id, title, body: [], createdAt: 1, updatedAt: 1, citedRefs: [],
  sermonDate: null, preacher: null, location: null, scripture: null,
});
// 기본 목록(최근 200건)에는 없고 검색·필터로 찾는 노트.
const old = {
  ...note("old", "옛 노트"), preacher: "김 목사",
  updatedAt: Date.parse("2026-05-18T11:32:00+09:00"),
};
const hit: NoteSearchHit = { ...old, excerpt: "그때 은혜를 받았다" };

const searchNotes = jest.fn(async (_q: string) => [hit]);
const repo = {
  listRecent: async ({ preacher }: { preacher?: string }) =>
    preacher ? [old] : [note("recent", "최근 노트")],
  listPreacherCounts: async () => [{ name: "김 목사", count: 1 }],
  findById: async (id: string) => (id === "old" ? old : null),
  searchNotes,
} as unknown as NoteRepo;

const settle = (ms = 0) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  jest.useFakeTimers();
  mockSaveLive.mockReset();
  mockReload.mockClear();
  searchNotes.mockClear();
});
afterEach(() => jest.useRealTimers());

describe.each([["폰", 400], ["태블릿", 1200]])("%s 노트 검색", (_name, width) => {
  it("설교자와 수정일을 검색에 함께 적용하고 전체로 해제한다", async () => {
    mockWidth = width;
    let tree!: ReturnType<typeof create>;
    act(() => { tree = create(<NoteRepoProvider value={repo}><NotesPage /></NoteRepoProvider>); });
    await settle();
    const press = (label: string) => act(() => {
      tree.root.findAllByProps({ accessibilityLabel: label })[0]!.props.onPress();
    });
    const texts = () => tree.root.findAllByType(Text).map((t) => t.props.children);
    press("노트 목록 옵션");
    await settle();
    press("김 목사 · 1편");
    press("수정일 최신순");
    press("닫기");
    await settle();
    expect(texts()).toContain("옛 노트");
    expect(texts()).toContain("11:32");
    if (width > 900) {
      expect(mockDraftNoteId).toBe("recent");
      expect(mockSaveLive).not.toHaveBeenCalled();
      mockSaveLive.mockRejectedValueOnce(new Error("저장 실패"));
      press("옛 노트");
      await settle();
      expect(mockSaveLive).toHaveBeenCalledTimes(1);
      expect(mockDraftNoteId).toBe("recent");
    }

    const input = tree.root.findByProps({ accessibilityLabel: "노트 검색", autoCorrect: false });
    act(() => input.props.onChangeText("은혜"));
    await settle(250);
    expect(searchNotes).toHaveBeenLastCalledWith("은혜", { preacher: "김 목사", sortBy: "updatedAt" });
    expect(texts()).toContain("그때 은혜를 받았다");
    press("노트 목록 옵션");
    press("설교자 전체");
    press("작성일 최신순");
    press("닫기");
    await settle(250);
    expect(searchNotes).toHaveBeenLastCalledWith("은혜", { sortBy: "createdAt" });
    act(() => input.props.onChangeText(""));
    await settle();
    expect(texts()).toContain("최근 노트");
    act(() => tree.unmount());
  });

  it("저장소 검색을 쓰고 일치한 본문을 보여 주며, 지우면 목록으로 돌아간다", async () => {
    mockWidth = width;
    let tree!: ReturnType<typeof create>;
    act(() => { tree = create(<NoteRepoProvider value={repo}><NotesPage /></NoteRepoProvider>); });
    await settle();
    const input = () => tree.root.findByProps({ accessibilityLabel: "노트 검색", autoCorrect: false });
    const texts = () => tree.root.findAllByType(Text).map((t) => t.props.children);

    expect(tree.root.findAllByType(TextInput)[0]?.props.placeholder).toBe("검색 — 제목, 본문, 인용");
    act(() => input().props.onChangeText("은혜"));
    await settle(250);
    expect(searchNotes).toHaveBeenCalledWith("은혜", {});
    expect(texts()).toContain("옛 노트");
    expect(texts()).toContain("그때 은혜를 받았다");

    if (width > 900) {
      const row = tree.root.findAllByProps({ accessibilityLabel: "옛 노트, 그때 은혜를 받았다" })[0]!;
      act(() => row.props.onPress());
      await settle(250);
      expect(mockDraftNoteId).toBe("old");
    }

    act(() => input().props.onChangeText(""));
    await settle(250);
    expect(texts()).toContain("최근 노트");
    expect(texts()).not.toContain("그때 은혜를 받았다");
    act(() => tree.unmount());
  });
});

it("태블릿에서 자동저장과 현재 노트 덮어쓰기 뒤 필터 결과와 초안을 갱신한다", async () => {
  mockWidth = 1200;
  let tree!: ReturnType<typeof create>;
  let rows = [old];
  const source = {
    ...repo,
    listRecent: async ({ preacher }: { preacher?: string }) =>
      preacher ? rows : [old],
  };
  act(() => { tree = create(<NoteRepoProvider value={source}><NotesPage /></NoteRepoProvider>); });
  await settle();
  const press = (label: string) => act(() => {
    tree.root.findAllByProps({ accessibilityLabel: label })[0]!.props.onPress();
  });
  press("노트 목록 옵션");
  await settle();
  press("김 목사 · 1편");
  press("닫기");
  await settle();
  const texts = () => tree.root.findAllByType(Text).map((t) => t.props.children);
  expect(texts()).toContain("옛 노트");
  rows = [];
  act(() => mockSaved("old", { preacher: "이 목사" }));
  await settle();
  expect(texts()).toContain("검색 결과 없음");
  expect(mockDraftNoteId).toBe("old");
  rows = [{ ...old, title: "가져온 노트" }];
  mockRunImport.mockResolvedValueOnce({ summary: { imported: 1, overwrittenId: "old" } });
  press("마크다운 노트 가져오기");
  await settle();
  expect(mockReload).toHaveBeenCalledTimes(1);
  expect(texts()).toContain("가져온 노트");
  act(() => tree.unmount());
});

it("늦게 끝난 앞 질의가 지운 검색창에 결과를 되살리지 않는다", async () => {
  mockWidth = 400;
  let finish!: (hits: NoteSearchHit[]) => void;
  searchNotes.mockImplementationOnce(() => new Promise((r) => { finish = r; }));
  let tree!: ReturnType<typeof create>;
  act(() => { tree = create(<NoteRepoProvider value={repo}><NotesPage /></NoteRepoProvider>); });
  await settle();
  const input = () => tree.root.findByProps({ accessibilityLabel: "노트 검색", autoCorrect: false });
  act(() => input().props.onChangeText("은혜"));
  await settle(250);
  act(() => input().props.onChangeText(""));
  await act(async () => finish([hit]));
  expect(tree.root.findAllByType(Text).map((t) => t.props.children)).toContain("최근 노트");
  act(() => tree.unmount());
});
