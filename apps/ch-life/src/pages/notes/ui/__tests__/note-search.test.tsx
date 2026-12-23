import React from "react";
import { Alert, Text, TextInput } from "react-native";
import { act, create } from "react-test-renderer";
import { NoteRepoProvider, type Note, type NoteRepo, type NoteSearchHit } from "@/entities/note";
import { useNoteDeleteStore } from "@/features/note/delete";
import { NoteEditor } from "@/widgets/note-editor";
import { NoteListSidebar } from "../NoteListSidebar";
import { NotesPage } from "../NotesPage";

let mockFocused = true;
let mockWidth = 400;
const mockReadBody = jest.fn();
const mockRunImport = jest.fn();
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 800, scale: 1, fontScale: 1 }),
}));
jest.mock("expo-router", () => ({
  useNavigation: () => ({ isFocused: () => mockFocused }),
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("react").useEffect(() => mockFocused ? cb() : undefined, [cb, mockFocused]);
  },
}));
jest.mock("uniwind", () => ({ Uniwind: { setTheme: jest.fn(), updateCSSVariables: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/features/note/import", () => ({ useNoteImport: () => ({ runImport: mockRunImport }) }));
jest.mock("@/features/note/export", () => ({ exportNote: jest.fn() }));
jest.mock("@/widgets/note-editor", () => ({
  ...jest.requireActual("@/widgets/note-editor/model/useNoteDraft"),
  ...jest.requireActual("@/widgets/note-editor/model/save-live"),
  EditorSkeleton: () => null,
  SermonMetaHeader: () => null,
  NoteLabels: () => null,
  NoteEditor: ({ ref }: { ref: React.Ref<unknown> }) => {
    jest.requireActual("react").useImperativeHandle(ref, () => ({ readBody: mockReadBody }));
    return null;
  },
}));
jest.mock("../BiblePanel", () => ({ BiblePanel: () => null }));

// CI의 cold cache에서는 첫 렌더가 기본 5초를 넘고, 끊긴 act()가 뒤 테스트까지 깨뜨린다.
jest.setTimeout(20_000);

const note = (id: string, title: string): Note => ({
  id, title, body: [], createdAt: 1, updatedAt: 1, citedRefs: [],
  sermonDate: null, preacher: null, location: null, scripture: null, notebook: null, tags: [],
});
// 기본 목록(최근 200건)에는 없고 검색·필터로만 찾는 노트.
const recent = note("recent", "최근 노트");
const old = {
  ...note("old", "옛 노트"), preacher: "김 목사",
  updatedAt: Date.parse("2026-05-18T11:32:00+09:00"),
};
const hit: NoteSearchHit = { ...old, excerpt: "그때 은혜를 받았다" };

const searchNotes = jest.fn(async (_q: string) => [hit]);
const update = jest.fn();
const repo = {
  update,
  listRecent: async ({ preacher }: { preacher?: string }) => (preacher ? [old] : [recent]),
  listPreacherCounts: async () => [{ name: "김 목사", count: 1 }],
  listNotebooks: async () => [],
  listTags: async () => [],
  findById: async (id: string) => (id === "old" ? old : recent),
  searchNotes,
} as unknown as NoteRepo;

const settle = (ms = 0) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  mockFocused = true;
  jest.useFakeTimers();
  searchNotes.mockClear();
  mockRunImport.mockReset();
  update.mockReset().mockResolvedValue(undefined);
  mockReadBody.mockReset().mockResolvedValue([]);
  useNoteDeleteStore.setState({ lastRestoredNoteId: null, noteRevision: 0 });
});
afterEach(() => jest.useRealTimers());

describe.each([["폰", 400], ["태블릿", 1200]])("%s 노트 검색", (_name, width) => {
  it("설교자와 수정일을 검색에 함께 적용하고 전체로 해제한다", async () => {
    mockWidth = width;
    let tree!: ReturnType<typeof create>;
    act(() => { tree = create(<NoteRepoProvider value={repo}><NotesPage /></NoteRepoProvider>); });
    await settle();
    const press = (label: string) => act(async () => {
      tree.root.findAllByProps({ accessibilityLabel: label })[0]!.props.onPress();
    });
    const texts = () => tree.root.findAllByType(Text).map((t) => t.props.children);
    const selectedId = () => tree.root.findByType(NoteListSidebar).props.selectedId;
    await press("노트 목록 옵션");
    await settle();
    await press("김 목사 · 1편");
    await press("수정일 최신순");
    await press("닫기");
    await settle();
    expect(texts()).toContain("옛 노트");
    expect(texts()).toContain("11:32");
    if (width > 900) {
      // 필터에서 빠진 현재 노트는 그대로 두고, 다른 노트는 저장한 뒤에만 연다.
      expect(selectedId()).toBe("recent");
      expect(mockReadBody).not.toHaveBeenCalled();
      mockReadBody.mockResolvedValue([{ type: "paragraph", text: "마지막 글자" }]);
      update.mockRejectedValueOnce(new Error("db"));
      await press("옛 노트");
      await settle();
      expect(selectedId()).toBe("recent");
      await press("옛 노트");
      await settle();
      expect(selectedId()).toBe("old");
    }

    const input = tree.root.findByProps({ accessibilityLabel: "노트 검색", autoCorrect: false });
    act(() => input.props.onChangeText("은혜"));
    await settle(250);
    expect(searchNotes).toHaveBeenLastCalledWith("은혜", { preacher: "김 목사", sortBy: "updatedAt" });
    expect(texts()).toContain("그때 은혜를 받았다");
    await press("노트 목록 옵션");
    await press("설교자 전체");
    await press("작성일 최신순");
    await press("닫기");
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
      expect(tree.root.findByType(NoteListSidebar).props.selectedId).toBe("old");
    }

    act(() => input().props.onChangeText(""));
    await settle(250);
    expect(texts()).toContain("최근 노트");
    expect(texts()).not.toContain("그때 은혜를 받았다");
    act(() => tree.unmount());
  });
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

it("태블릿 검색 결과와 복원 노트로 전환하기 전에 WebView 입력을 저장하고 실패하면 남는다", async () => {
  mockWidth = 1200;
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(<NoteRepoProvider value={repo}><NotesPage /></NoteRepoProvider>); });
  const sidebar = () => tree.root.findByType(NoteListSidebar).props;
  const selectOld = () => tree.root.findAllByProps({ accessibilityLabel: "옛 노트, 그때 은혜를 받았다" })[0]!.props.onPress();
  const last = [{ type: "paragraph", text: "마지막 글자" }];
  act(() => tree.root.findByType(TextInput).props.onChangeText("은혜"));
  await settle(210);
  mockReadBody.mockResolvedValueOnce(null).mockResolvedValue(last);
  await act(async () => selectOld());
  expect(sidebar().selectedId).toBe("recent");
  expect(update).not.toHaveBeenCalled();
  update.mockRejectedValueOnce(new Error("db"));
  await act(async () => selectOld());
  expect(update).toHaveBeenCalledWith("recent", expect.objectContaining({ body: last }));
  expect(sidebar().selectedId).toBe("recent");

  await act(async () => selectOld());
  expect(sidebar().selectedId).toBe("old");
  expect(sidebar().revision).toContainEqual(old);
  const edited = [{ type: "paragraph", text: "수정한 옛 노트" }];
  act(() => tree.root.findByType(NoteEditor).props.onChangeBody(edited));
  await act(async () => useNoteDeleteStore.getState().offerDeleteUndo(recent));
  await settle(500);
  expect(update).toHaveBeenLastCalledWith("old", expect.objectContaining({ body: edited }));
  expect(sidebar().selectedId).toBe("old");

  mockReadBody.mockResolvedValue([{ type: "paragraph", text: "복원 직전" }]);
  await act(async () => useNoteDeleteStore.getState().finishDeleteUndo("recent"));
  expect(update).toHaveBeenLastCalledWith("old", expect.objectContaining({ body: [{ type: "paragraph", text: "복원 직전" }] }));
  expect(sidebar().selectedId).toBe("recent");
  act(() => tree.unmount());
});

it("태블릿에서 자동저장 뒤 필터 결과를 갱신하고, 덮어쓴 현재 노트는 다시 읽는다", async () => {
  mockWidth = 1200;
  let rows = [old];
  let stored: Note = old;
  const source = {
    ...repo,
    listRecent: async ({ preacher }: { preacher?: string }) => (preacher ? rows : [old]),
    findById: async () => stored,
  };
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(<NoteRepoProvider value={source}><NotesPage /></NoteRepoProvider>); });
  const press = (label: string) => act(async () => {
    tree.root.findAllByProps({ accessibilityLabel: label })[0]!.props.onPress();
  });
  const texts = () => tree.root.findAllByType(Text).map((t) => t.props.children);
  const editor = () => tree.root.findByType(NoteEditor).props;
  await press("노트 목록 옵션");
  await press("김 목사 · 1편");
  await press("닫기");
  await settle();
  expect(texts()).toContain("옛 노트");

  rows = [];
  const typed = [{ type: "paragraph", text: "고친 글" }];
  mockReadBody.mockResolvedValue(typed);
  act(() => editor().onChangeBody(typed));
  await settle(600);
  expect(texts()).toContain("검색 결과 없음");
  expect(tree.root.findByType(NoteListSidebar).props.selectedId).toBe("old");

  const imported = [{ type: "paragraph" as const, text: "가져온 글" }];
  stored = { ...old, title: "가져온 노트", body: imported };
  rows = [stored as typeof old];
  mockRunImport.mockResolvedValueOnce({ summary: { imported: 1, skipped: 0, overwrittenId: "old" }, message: "" });
  await press("마크다운 노트 가져오기");
  await settle(600);
  expect(editor().body).toEqual(imported);
  expect(texts()).toContain("가져온 노트");
  act(() => tree.unmount());
});

it("태블릿에서 새 노트를 만들기 전에 저장하고 실패하면 만들지 않는다", async () => {
  mockWidth = 1200;
  const createNote = jest.fn(async () => "new");
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(<NoteRepoProvider value={{ ...repo, create: createNote, findById: async (id: string) => note(id, "새 노트") }}><NotesPage /></NoteRepoProvider>);
  });
  const press = () => act(async () => tree.root.findByType(NoteListSidebar).props.onCreate());
  mockReadBody.mockResolvedValue([{ type: "paragraph", text: "마지막 글자" }]);
  update.mockRejectedValueOnce(new Error("db"));
  await press();
  expect(createNote).not.toHaveBeenCalled();
  await press();
  expect(createNote).toHaveBeenCalledTimes(1);
  expect(tree.root.findByType(NoteListSidebar).props.selectedId).toBe("new");
  act(() => tree.unmount());
});

it("뒤에 있는 목록은 회전해도 편집기를 열지 않고 돌아왔을 때만 연다", async () => {
  mockWidth = 820;
  const page = () => <NoteRepoProvider value={repo}><NotesPage /></NoteRepoProvider>;
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(page()); });
  mockFocused = false;
  mockWidth = 1180;
  await act(async () => tree.update(page()));
  expect(tree.root.findAllByType(NoteEditor)).toHaveLength(0);
  mockFocused = true;
  await act(async () => tree.update(page()));
  expect(tree.root.findAllByType(NoteEditor)).toHaveLength(1);
  act(() => tree.unmount());
});

it("좁아질 때 마지막 입력 저장에 실패하면 편집기를 유지하고 재시도 뒤 목록으로 간다", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockWidth = 1180;
  const page = () => <NoteRepoProvider value={repo}><NotesPage /></NoteRepoProvider>;
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(page()); });
  const editor = tree.root.findByType(NoteEditor);
  const body = [{ type: "paragraph", text: "회전 직전" }];
  mockReadBody.mockResolvedValue(body);
  update.mockRejectedValueOnce(new Error("db"));
  mockWidth = 820;
  await act(async () => tree.update(page()));
  expect(tree.root.findByType(NoteEditor)).toBe(editor);
  expect(update).toHaveBeenCalledWith("recent", expect.objectContaining({ body }));
  await act(async () => { alert.mock.calls[0]![2]![1]!.onPress!(); });
  expect(update).toHaveBeenCalledTimes(2);
  expect(tree.root.findAllByType(NoteEditor)).toHaveLength(0);
  alert.mockRestore();
  act(() => tree.unmount());
});
