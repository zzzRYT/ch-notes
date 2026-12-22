import React from "react";
import { Text, TextInput } from "react-native";
import { act, create } from "react-test-renderer";
import { NoteRepoProvider, type Note, type NoteRepo, type NoteSearchHit } from "@/entities/note";
import { useNoteDeleteStore } from "@/features/note/delete";
import { NoteEditor } from "@/widgets/note-editor";
import { NoteListSidebar } from "../NoteListSidebar";
import { NotesPage } from "../NotesPage";

let mockWidth = 400;
const mockReadBody = jest.fn();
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
jest.mock("@/features/note/import", () => ({ useNoteImport: () => ({ runImport: jest.fn() }) }));
jest.mock("@/features/note/export", () => ({ exportNote: jest.fn() }));
jest.mock("@/widgets/note-editor", () => ({
  ...jest.requireActual("@/widgets/note-editor/model/useNoteDraft"),
  ...jest.requireActual("@/widgets/note-editor/model/save-live"),
  EditorSkeleton: () => null,
  SermonMetaHeader: () => null,
  NoteEditor: ({ ref }: { ref: React.Ref<unknown> }) => {
    jest.requireActual("react").useImperativeHandle(ref, () => ({ readBody: mockReadBody }));
    return null;
  },
}));
jest.mock("../BiblePanel", () => ({ BiblePanel: () => null }));

const note = (id: string, title: string): Note => ({
  id, title, body: [], createdAt: 1, updatedAt: 1, citedRefs: [],
  sermonDate: null, preacher: null, location: null, scripture: null,
});
// 목록(최근 200건)에는 없고 검색으로만 나오는 노트.
const recent = note("recent", "최근 노트");
const old = note("old", "옛 노트");
const hit: NoteSearchHit = { ...old, excerpt: "그때 은혜를 받았다" };

const searchNotes = jest.fn(async (_q: string) => [hit]);
const update = jest.fn();
const repo = {
  update,
  listRecent: async () => [recent],
  findById: async (id: string) => (id === "old" ? old : recent),
  searchNotes,
} as unknown as NoteRepo;

const settle = (ms = 0) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  jest.useFakeTimers();
  searchNotes.mockClear();
  update.mockReset().mockResolvedValue(undefined);
  mockReadBody.mockReset().mockResolvedValue([]);
  useNoteDeleteStore.setState({ lastRestoredNoteId: null, noteRevision: 0 });
});
afterEach(() => jest.useRealTimers());

describe.each([["폰", 400], ["태블릿", 1200]])("%s 노트 검색", (_name, width) => {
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
    expect(searchNotes).toHaveBeenCalledWith("은혜");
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
  expect(sidebar().notes).toContainEqual(old);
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
