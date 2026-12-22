import React from "react";
import { act, create } from "react-test-renderer";
import { Text } from "react-native";
import { useNoteDeleteStore } from "@/features/note/delete";
import { BibleReader } from "../BibleReader";

const mockRepo = { listCitingNotes: jest.fn() };
jest.mock("@/entities/note", () => ({
  ...jest.requireActual("@/entities/note"),
  useNoteRepo: () => mockRepo,
}));
jest.mock("expo-router", () => ({
  useFocusEffect: (cb: () => void) => jest.requireActual("react").useEffect(cb, [cb]),
}));

const note = { id: "a", title: "설교", createdAt: 1 };
const onOpenNote = jest.fn();
const onInsertVerse = jest.fn();
const props = { initialRef: "Gen 1", onOpenNote, onInsertVerse };
let tree: ReturnType<typeof create>;
const buttons = () => tree.root.findAll((n) => typeof n.props.onPress === "function");
const button = (label: string) =>
  buttons().find((node) => node.props.accessibilityLabel?.startsWith(label));
const texts = () => tree.root.findAllByType(Text).map((node) => node.props.children);
const press = async (label: string) => {
  await act(async () => { button(label)!.props.onPress(); });
};

afterEach(() => {
  act(() => tree.unmount());
  jest.resetAllMocks();
});

it("읽기 전용에서도 절과 0건을 표시하고 수정·가져오기·삭제 뒤 다시 읽는다", async () => {
  mockRepo.listCitingNotes.mockResolvedValueOnce([]).mockResolvedValueOnce([note])
    .mockResolvedValueOnce([note, { ...note, id: "b", title: null }]).mockResolvedValueOnce([]);
  const reader = (revision: number) =>
    <BibleReader {...props} insertMode="none" notesRevision={revision} />;
  act(() => { tree = create(reader(0)); });
  expect(button("창세기 1:1 노트에 인용")).toBeUndefined();
  await press("창세기 1:1 ");
  const verse = mockRepo.listCitingNotes.mock.calls[0][0];
  expect(verse).toMatchObject({ book: "Gen", chapter: 1, verse: 1 });
  expect(texts()).toEqual(expect.arrayContaining([
    verse.text, "인용 노트 0개", "이 절을 인용한 노트가 없습니다.",
  ]));
  await act(async () => tree.update(reader(1)));
  expect(texts()).toContain("인용 노트 1개");
  await act(async () => tree.update(reader(2)));
  expect(texts()).toContain("인용 노트 2개");
  await press("제목 없는 노트,");
  expect(onOpenNote).toHaveBeenCalledWith("b", verse);
  await act(async () => {
    useNoteDeleteStore.setState((s) => ({ noteRevision: s.noteRevision + 1 }));
  });
  expect(texts()).toContain("인용 노트 0개");
  await press("뒤로");
  expect(button("창세기 1:1 ")).toBeDefined();
});

it("＋는 한 절만 삽입하고 본문을 눌러야 인용 노트가 열린다", async () => {
  mockRepo.listCitingNotes.mockResolvedValue([note]);
  act(() => { tree = create(<BibleReader {...props} />); });
  await press("창세기 1:1 노트에 인용");
  expect(onInsertVerse).toHaveBeenCalledWith("창세기 1:1");
  expect(mockRepo.listCitingNotes).not.toHaveBeenCalled();
  await press("창세기 1:1 ");
  expect(onInsertVerse).toHaveBeenCalledTimes(1);
  expect(texts()).toContain("인용 노트 1개");
});

it("돌아온 절의 조회 실패는 0건과 구별하고 저장 실패 뒤 같은 목록에서 재시도한다", async () => {
  const verse = { book: "Gen" as const, chapter: 1, verse: 2, text: "선택한 절" };
  mockRepo.listCitingNotes.mockRejectedValueOnce(new Error("db")).mockResolvedValue([note]);
  onOpenNote.mockRejectedValueOnce(new Error("save"));
  await act(async () => { tree = create(<BibleReader {...props} initialVerse={verse} />); });
  expect(texts()).toContain(verse.text);
  expect(texts()).not.toContain("인용 노트 0개");
  await press("인용 노트 다시 조회");
  await press("설교,");
  expect(tree.root.findByProps({ accessibilityRole: "alert" })).toBeDefined();
  await press("설교,");
  expect(onOpenNote).toHaveBeenCalledTimes(2);
});
