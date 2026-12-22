import mockReact from "react";
import { Text as mockText, View as mockView } from "react-native";
import { act, create } from "react-test-renderer";
import { BibleReader } from "@/widgets/scripture-browser";
import { BibleReaderPage } from "../BibleReaderPage";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn(), push: mockPush }) }));
jest.mock("react-native", () => ({ Text: "Text", View: "View" }));

jest.mock("@/shared/ui", () => {
  return {
    AppHeader: ({ title }: { title: string }) =>
      mockReact.createElement(mockText, null, title),
    HeaderBack: () => null,
  };
});

jest.mock("@/widgets/scripture-browser", () => {
  return {
    BibleReader: ({ initialRef }: { initialRef?: string | null }) =>
      mockReact.createElement(
        mockView,
        null,
        mockReact.createElement(mockText, null, initialRef ?? "책 선택"),
      ),
    useBiblePosition: () => ({
      initialRef: "Ezk 1",
      onPositionChange: jest.fn(),
    }),
  };
});

test("홈 성경은 저장된 위치가 있어도 책 목록에서 시작한다", () => {
  let tree: ReturnType<typeof create>;
  act(() => {
    tree = create(mockReact.createElement(BibleReaderPage));
  });

  const text = tree!.root.findAllByType(mockText).map((node) => node.props.children);
  expect(text).toContain("책 선택");
});

test("홈 성경에서 인용 노트를 선택하면 성경으로 돌아올 수 있는 편집 화면을 연다", () => {
  let tree!: ReturnType<typeof create>;
  act(() => { tree = create(mockReact.createElement(BibleReaderPage)); });
  const reader = tree.root.findByType(BibleReader);
  expect(reader.props.insertMode).toBe("none");
  reader.props.onOpenNote("a");
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/note/[id]",
    params: { id: "a", from: "bible" },
  });
  act(() => tree.unmount());
});
