import type { BridgeState, EditorBridge } from "@10play/tentap-editor";
import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListTodo,
  Redo2,
  TextQuote,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react-native";

export type ToolbarItem = {
  label: string;
  Icon: LucideIcon;
  press: (e: EditorBridge) => void;
  enabled: (s: BridgeState) => boolean;
  active?: (s: BridgeState) => boolean;
};

const heading = (level: 1 | 2 | 3, Icon: LucideIcon): ToolbarItem => ({
  label: `제목 ${level}`,
  Icon,
  press: (e) => e.toggleHeading(level),
  enabled: (s) => s.canToggleHeading,
  active: (s) => s.headingLevel === level,
});

// 저장·재열기로 유지되는 서식만 둔다(RULE-EDIT-015). 여기에 더하면 editor-formats.test.ts가
// 그 서식의 doc → BlockNode[] → doc 왕복을 자동으로 확인한다.
export const TOOLBAR_ITEMS: ToolbarItem[] = [
  { label: "굵게", Icon: Bold, press: (e) => e.toggleBold(), enabled: (s) => s.canToggleBold, active: (s) => s.isBoldActive },
  { label: "기울임", Icon: Italic, press: (e) => e.toggleItalic(), enabled: (s) => s.canToggleItalic, active: (s) => s.isItalicActive },
  { label: "밑줄", Icon: Underline, press: (e) => e.toggleUnderline(), enabled: (s) => s.canToggleUnderline, active: (s) => s.isUnderlineActive },
  // 색은 하나라 인자는 쓰이지 않는다(editor-bridges.ts).
  { label: "형광펜", Icon: Highlighter, press: (e) => e.toggleHighlight(""), enabled: (s) => s.canToggleHighlight, active: (s) => s.isHighlightActive },
  heading(1, Heading1),
  heading(2, Heading2),
  heading(3, Heading3),
  { label: "글머리 목록", Icon: List, press: (e) => e.toggleBulletList(), enabled: (s) => s.canToggleBulletList, active: (s) => s.isBulletListActive },
  { label: "할 일", Icon: ListTodo, press: (e) => e.toggleTaskList(), enabled: (s) => s.canToggleTaskList, active: (s) => s.isTaskListActive },
  { label: "인용문", Icon: TextQuote, press: (e) => e.toggleBlockquote(), enabled: (s) => s.canToggleBlockquote, active: (s) => s.isBlockquoteActive },
  { label: "실행 취소", Icon: Undo2, press: (e) => e.undo(), enabled: (s) => s.canUndo },
  { label: "다시 실행", Icon: Redo2, press: (e) => e.redo(), enabled: (s) => s.canRedo },
];
