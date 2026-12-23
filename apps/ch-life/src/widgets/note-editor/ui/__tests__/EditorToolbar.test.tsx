import type { EditorBridge } from "@10play/tentap-editor";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { TOOLBAR_ITEMS } from "../../lib/toolbar-items";
import { EditorToolbar } from "../EditorToolbar";

let mockState = {};
let mockKeyboardUp = true;
jest.mock("@10play/tentap-editor", () => ({
  useBridgeState: () => mockState,
  useKeyboard: () => ({ isKeyboardUp: mockKeyboardUp }),
}));
jest.mock("@/shared/ui", () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));

function mount(editor: Partial<EditorBridge> = {}) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<EditorToolbar editor={editor as EditorBridge} />);
  });
  const buttons = tree.root.findAll((n) => typeof n.type !== "string" && !!n.props.onPress && !!n.props.accessibilityLabel);
  return new Map(buttons.map((b) => [b.props.accessibilityLabel as string, b.props]));
}

test("버튼마다 한국어 라벨이 있고, 켜짐·못 씀 상태를 알린다", () => {
  mockState = { isFocused: true, canToggleBold: true, isBoldActive: true };
  const buttons = mount();
  expect([...buttons.keys()]).toEqual([...TOOLBAR_ITEMS.map((i) => i.label), "키보드 닫기"]);
  for (const props of buttons.values()) expect(props.accessibilityRole).toBe("button");
  expect(buttons.get("굵게")!.accessibilityState).toEqual({ selected: true, disabled: false });
  expect(buttons.get("인용문")!.accessibilityState).toMatchObject({ disabled: true });
});

test("키보드 닫기는 에디터 포커스를 뺀다", () => {
  mockState = { isFocused: true };
  const blur = jest.fn();
  mount({ blur }).get("키보드 닫기")!.onPress();
  expect(blur).toHaveBeenCalledTimes(1);
});

test("키보드가 없거나 본문에 포커스가 없으면 숨는다", () => {
  mockState = { isFocused: false };
  expect(mount().size).toBe(0);
  mockState = { isFocused: true };
  mockKeyboardUp = false;
  expect(mount().size).toBe(0);
});
