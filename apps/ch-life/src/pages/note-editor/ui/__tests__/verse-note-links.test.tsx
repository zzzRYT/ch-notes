import React from "react";
import { act, create } from "react-test-renderer";
import { Alert } from "react-native";
import { TabletWorkspace } from "@/pages/notes/ui/TabletWorkspace";
import { BiblePanel } from "@/pages/notes/ui/BiblePanel";
import { NoteListSidebar } from "@/pages/notes/ui/NoteListSidebar";
import { NoteEditorPage } from "../NoteEditorPage";
import { BibleBrowser } from "@/widgets/scripture-browser";
import { NoteEditor } from "@/widgets/note-editor";

const mockPush = jest.fn();
const mockRepo = { listRecent: jest.fn(), findById: jest.fn(), update: jest.fn() };
const mockReadBody = jest.fn();
const mockRunImport = jest.fn();
let mockFocus: () => void;
jest.mock("expo-router", () => ({
  useFocusEffect: (cb: () => void) => { mockFocus = cb; },
  useLocalSearchParams: () => ({ id: "a" }),
  useRouter: () => ({ push: mockPush }),
  useNavigation: () => ({ addListener: () => () => {} }),
}));
jest.mock("@/entities/note", () => ({
  ...jest.requireActual("@/entities/note"),
  useNoteRepo: () => mockRepo,
}));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock("@/pages/notes/ui/BiblePanel", () => ({ BiblePanel: () => null }));
jest.mock("@/pages/notes/ui/NoteListSidebar", () => ({ NoteListSidebar: () => null }));
jest.mock("@/features/note/import", () => ({
  useNoteImport: () => ({ runImport: mockRunImport }),
}));
jest.mock("@/shared/ui", () => ({ useTheme: () => ({ colors: {} }), AppHeader: () => null, HeaderStatus: () => null, HeaderBack: () => null, HeaderIconButton: () => null }));
jest.mock("@/widgets/scripture-browser", () => ({ BibleBrowser: () => null }));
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

it("마지막 입력 저장 실패 시 머물고, 성공 뒤 이동하며 복귀하면 같은 절과 최신 노트를 연다", async () => {
  const verse = { book: "Gen", chapter: 1, verse: 1, text: "선택한 절" };
  const body = [{ type: "paragraph", text: "마지막 입력" }];
  const updated = [{ type: "paragraph", text: "다른 화면에서 수정" }];
  mockRepo.findById.mockResolvedValueOnce({ body: [] }).mockResolvedValueOnce({ body: updated });
  mockReadBody.mockResolvedValueOnce(null).mockResolvedValue(body);
  mockRepo.update.mockRejectedValueOnce(new Error("db")).mockResolvedValue(undefined);
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(<NoteEditorPage />); });
  const browser = () => tree.root.findByType(BibleBrowser).props;
  const open = () => browser().onOpenNote("b", verse);
  await act(async () => { await expect(open()).rejects.toThrow("Editor is not ready"); });
  expect(mockRepo.update).not.toHaveBeenCalled();
  await act(async () => { await expect(open()).rejects.toThrow("db"); });
  expect(mockRepo.update).toHaveBeenCalledWith("a", expect.objectContaining({ body }));
  expect(mockPush).not.toHaveBeenCalled();

  await act(async () => { await open(); });
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/note/[id]", params: { id: "b", from: "bible" } });
  expect(tree.root.findAllByType(NoteEditor)).toHaveLength(0);
  await act(async () => { mockFocus(); });
  expect(browser()).toMatchObject({ visible: true, initialVerse: verse });
  expect(tree.root.findByType(NoteEditor).props.body).toEqual(updated);
  await act(async () => { await browser().onOpenNote("a", verse); });
  expect(browser().visible).toBe(false);
  expect(mockPush).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

it("태블릿은 저장 후 최근 목록 밖의 노트를 열고 성경 패널과 가져온 변경을 유지한다", async () => {
  jest.clearAllMocks();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const recent = { id: "a", body: [], title: "최근", createdAt: 1 };
  const oldBody = [{ type: "paragraph", text: "이전 노트" }];
  const imported = [{ type: "paragraph", text: "덮어쓴 노트" }];
  mockRepo.listRecent.mockResolvedValue([recent]);
  let old = { ...recent, id: "old", title: "옛 노트", body: oldBody };
  mockRepo.findById.mockImplementation(async (id) => id === "old" ? old : recent);
  mockRunImport.mockImplementation(async () => {
    old = { ...old, body: imported };
    return { summary: { imported: 1, overwrittenId: "old" } };
  });
  mockRepo.update.mockRejectedValueOnce(new Error("db")).mockResolvedValue(undefined);
  const last = [{ type: "paragraph", text: "방금 입력" }];
  mockReadBody.mockResolvedValueOnce(last).mockResolvedValueOnce(last).mockResolvedValue(oldBody);
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(<TabletWorkspace />); });
  const panel = tree.root.findByType(BiblePanel);
  const sidebar = () => tree.root.findByType(NoteListSidebar).props;
  await act(async () => { await expect(panel.props.onOpenNote("old")).rejects.toThrow("db"); });
  expect(sidebar().selectedId).toBe("a");
  await act(async () => { await panel.props.onOpenNote("old"); });
  expect(mockRepo.update).toHaveBeenCalledWith("a", expect.objectContaining({ body: last }));
  expect(mockRepo.findById).toHaveBeenLastCalledWith("old");
  expect(sidebar().revision).toContainEqual(old);
  expect(tree.root.findByType(NoteEditor).props.body).toEqual(oldBody);
  expect(tree.root.findByType(BiblePanel)).toBe(panel);
  const revision = panel.props.notesRevision;
  await act(async () => { await sidebar().onImport(); });
  expect(panel.props.notesRevision).toBeGreaterThan(revision);
  expect(sidebar().selectedId).toBe("old");
  expect(sidebar().revision).toContainEqual(old);
  expect(tree.root.findByType(NoteEditor).props.body).toEqual(imported);
  expect(mockPush).not.toHaveBeenCalled();
  act(() => tree.unmount());
  alert.mockRestore();
});
