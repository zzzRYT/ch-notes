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
import type { AnyExtension, Node } from "@tiptap/core";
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
  HighlightBridge,
];

function withExtension(
  bridge: BridgeExtension,
  tiptapExtension: AnyExtension,
  tiptapExtensionDeps: AnyExtension[] = [],
): BridgeExtension {
  return Object.assign(bridge.clone(), { tiptapExtension, tiptapExtensionDeps });
}

// 저장 모델에 들여쓰기가 없다 — 항목은 문단 하나만 담고, Tab은 아무 일도 하지 않는다.
const flatItem = (item: Node) =>
  item.extend({
    content: "paragraph",
    addKeyboardShortcuts() {
      return { ...this.parent?.(), Tab: () => this.editor.isActive(this.name) };
    },
  });

const REPLACED: BridgeExtension[] = [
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

export const EDITOR_BRIDGES: BridgeExtension[] = [
  ...TenTapStartKit.filter((b) => !UNSUPPORTED.includes(b)).map(
    (b) => REPLACED.find((r) => r.name === b.name) ?? b,
  ),
  VerseQuoteBridge,
  AudioMarkBridge,
  DocSyncBridge,
];
