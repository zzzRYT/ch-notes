import {
  BlockquoteBridge,
  BulletListBridge,
  CodeBridge,
  ColorBridge,
  HeadingBridge,
  HighlightBridge,
  ImageBridge,
  LinkBridge,
  ListItemBridge,
  OrderedListBridge,
  StrikeBridge,
  TaskListBridge,
  TenTapStartKit,
  type BridgeExtension,
} from "@10play/tentap-editor";
import type { AnyExtension, Editor, Node } from "@tiptap/core";
import { Highlight } from "@tiptap/extension-highlight";
import { AudioMarkBridge } from "./audio-bridge";
import { DocSyncBridge } from "./doc-sync-bridge";
import { VerseQuoteBridge } from "./verse-bridge";

// 에디터 스키마 = 저장 모델(BlockNode[])이 담을 수 있는 것. 저장 못 하는 서식은 툴바에서
// 숨기는 데 그치지 않고 스키마에서 뺀다 — 입력 단축·단축키·붙여넣기가 한 번에 막히고,
// 붙여넣은 글자는 남으며, 화면과 저장 결과가 갈라질 수 없다(RULE-EDIT-019).
// WebView 번들과 RN이 같은 이 목록을 쓴다.
const UNSUPPORTED: BridgeExtension[] = [
  StrikeBridge,
  CodeBridge,
  LinkBridge,
  OrderedListBridge,
  ImageBridge,
  ColorBridge,
];

function withExtension(
  bridge: BridgeExtension,
  tiptapExtension: AnyExtension,
  tiptapExtensionDeps: AnyExtension[] = [],
): BridgeExtension {
  return Object.assign(bridge.clone(), { tiptapExtension, tiptapExtensionDeps });
}

// 형광펜은 한 색이다. tentap 기본 브리지는 색을 속성으로 싣고 글자색 마크(TextStyle)까지
// 끌고 와서, 색 없는 마크와 켜짐 상태로 바꾼다. `==글==` 입력·붙여넣기 규칙과 단축키는
// 끈다 — 사용자가 친 `==`는 글자로 남아야 한다(RULE-EDIT-019).
const highlight = Object.assign(
  withExtension(
    HighlightBridge,
    Highlight.extend({
      addCommands() {
        return {
          ...this.parent?.(),
          toggleHighlight:
            () =>
            ({ commands }) =>
              commands.toggleMark(this.name),
        };
      },
      addInputRules: () => [],
      addPasteRules: () => [],
      addKeyboardShortcuts: () => ({}),
    }),
  ),
  {
    extendEditorState: (editor: Editor) => ({
      isHighlightActive: editor.isActive("highlight"),
      canToggleHighlight: editor.can().toggleHighlight(),
    }),
  },
);

// 저장 모델에 들여쓰기가 없다 — 항목은 문단 하나만 담고, Tab은 아무 일도 하지 않는다.
const flatItem = (item: Node) =>
  item.extend({
    content: "paragraph",
    addKeyboardShortcuts() {
      return { ...this.parent?.(), Tab: () => this.editor.isActive(this.name) };
    },
  });

const REPLACED: BridgeExtension[] = [
  highlight,
  withExtension(HeadingBridge, HeadingBridge.tiptapExtension!.configure({ levels: [1, 2, 3] })),
  // 목록·제목·인용 카드가 인용문 안에 들어가면 저장 때 버려지거나 종류를 잃는다.
  withExtension(
    BlockquoteBridge,
    (BlockquoteBridge.tiptapExtension as Node).extend({
      content: "paragraph+",
      addCommands() {
        return {
          ...this.parent?.(),
          // 제목·목록에서 누르면 문단으로 푼 뒤 감싼다(다른 블록 전환과 같게).
          toggleBlockquote:
            () =>
            ({ editor, commands, chain }) =>
              editor.isActive(this.name)
                ? commands.lift(this.name)
                : chain().clearNodes().wrapIn(this.name).run(),
        };
      },
    }),
  ),
  withExtension(BulletListBridge, BulletListBridge.tiptapExtension!),
  withExtension(ListItemBridge, flatItem(ListItemBridge.tiptapExtension as Node)),
  withExtension(
    TaskListBridge,
    TaskListBridge.tiptapExtension!,
    TaskListBridge.tiptapExtensionDeps!.map((item) => flatItem((item as Node).configure({ nested: false }))),
  ),
];

declare module "@10play/tentap-editor" {
  interface BridgeState {
    isHighlightActive: boolean;
    canToggleHighlight: boolean;
  }
}

export const EDITOR_BRIDGES: BridgeExtension[] = [
  ...TenTapStartKit.filter((b) => !UNSUPPORTED.includes(b)).map(
    (b) => REPLACED.find((r) => r.name === b.name) ?? b,
  ),
  VerseQuoteBridge,
  AudioMarkBridge,
  DocSyncBridge,
];
