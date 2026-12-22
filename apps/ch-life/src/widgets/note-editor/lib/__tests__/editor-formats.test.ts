/** @jest-environment jsdom */
import { Editor } from "@tiptap/core";
import type { BridgeState, EditorBridge } from "@10play/tentap-editor";
import { HardwareFormatKeys, SlashMenu, UnderlineInputRule } from "../../../../../editor-web/extensions";
import { EDITOR_BRIDGES } from "../editor-bridges";
import { blocksToDoc, docToBlocks, VERSE_NODE, type PMDoc, type PMNode } from "../rich-doc";
import { TOOLBAR_ITEMS } from "../toolbar-items";

// WebView 번들이 쓰는 것과 같은 브리지 목록으로 진짜 TipTap 에디터를 띄운다.
// editor-web/vite.config.ts의 별칭과 같은 웹 진입점이다.
jest.mock("@10play/tentap-editor", () =>
  jest.requireActual("../../../../../node_modules/@10play/tentap-editor/lib/commonjs/webEditorUtils"),
);
// @tiptap/react가 끌고 오는 react-dom 18은 이 앱의 React 19와 함께 뜨지 않는다. 에디터 본체는 core다.
jest.mock("@tiptap/react", () => jest.requireActual("@tiptap/core"));
jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));

const p = (text?: string): PMNode =>
  text ? { type: "paragraph", content: [{ type: "text", text }] } : { type: "paragraph" };
const QUOTE = {
  type: "quote" as const,
  ref: "창 1:2",
  verses: [{ book: "GEN", chapter: 1, verse: 2, text: "땅이 혼돈하고" }],
  status: "loaded" as const,
  editionId: "openbible-ko",
};

let editor: Editor;
function open(...content: PMNode[]) {
  editor?.destroy();
  editor = new Editor({
    element: document.body.appendChild(document.createElement("div")),
    extensions: [
      ...EDITOR_BRIDGES.flatMap((b) => b.configureTiptapExtensionsOnRunTime(undefined, undefined)),
      SlashMenu,
      UnderlineInputRule,
      HardwareFormatKeys,
    ].filter((e) => !!e),
    content: { type: "doc", content: content.length ? content : [p()] },
  });
  editor.commands.setTextSelection(1);
  return editor;
}
afterEach(() => editor.destroy());

const json = () => editor.getJSON() as PMDoc;
// 저장하고 다시 연 문서. 스키마를 거쳐 기본 속성까지 채운다.
function reopened() {
  const doc = blocksToDoc(docToBlocks(json()), (r) => r);
  const node = editor.schema.nodeFromJSON(doc);
  node.check();
  return node.toJSON();
}
// 맞붙은 같은 목록 둘은 저장 뒤 하나로 합쳐진다 — 항목과 순서는 같으므로 합쳐 놓고 견준다.
function mergeLists(doc: PMDoc): PMDoc {
  const content: PMNode[] = [];
  for (const node of doc.content ?? []) {
    const last = content.at(-1);
    if (last?.type === node.type && /List$/.test(node.type)) last.content = [...last.content!, ...node.content!];
    else content.push({ ...node });
  }
  return { ...doc, content };
}
function expectSurvivesReopen() {
  expect(reopened()).toEqual(mergeLists(json()));
}

// RN 툴바 → 메시지 → 웹 명령까지 앱과 같은 길로 누른다.
const bridge = () =>
  Object.assign(
    {},
    ...EDITOR_BRIDGES.map((b) =>
      b.extendEditorInstance?.((m: unknown) =>
        EDITOR_BRIDGES.forEach((x) => x.onBridgeMessage?.(editor, m, () => {})),
      ),
    ),
  ) as EditorBridge;
const state = () =>
  Object.assign({}, ...EDITOR_BRIDGES.map((b) => b.extendEditorState?.(editor))) as BridgeState;
const item = (label: string) => TOOLBAR_ITEMS.find((i) => i.label === label)!;

function type(text: string) {
  const { view } = editor;
  for (const ch of text) {
    const { from, to } = view.state.selection;
    const handled = view.someProp("handleTextInput", (f) =>
      f(view, from, to, ch, () => view.state.tr.insertText(ch, from, to)),
    );
    if (!handled) view.dispatch(view.state.tr.insertText(ch, from, to));
  }
}
function key(k: string, mods: KeyboardEventInit = {}) {
  const ev = new KeyboardEvent("keydown", { key: k, cancelable: true, ...mods });
  return !!editor.view.someProp("handleKeyDown", (f) => f(editor.view, ev));
}
const paste = (html: string) => editor.view.pasteHTML(html, new Event("paste") as ClipboardEvent);
const lines = () => docToBlocks(json()).map((b) => (b.type === "quote" ? b.ref : b.text));

test("스키마에는 저장할 수 있는 서식만 있다", () => {
  open();
  expect(Object.keys(editor.schema.marks).sort()).toEqual(["bold", "highlight", "italic", "underline"]);
  expect(Object.keys(editor.schema.nodes).sort()).toEqual(
    ["blockquote", "bulletList", "doc", "hardBreak", "heading", "listItem", "paragraph", "taskItem", "taskList", "text", VERSE_NODE].sort(),
  );
});

describe("툴바", () => {
  test("노출하는 버튼", () => {
    expect(TOOLBAR_ITEMS.map((i) => i.label)).toEqual([
      "굵게", "기울임", "밑줄", "형광펜", "제목 1", "제목 2", "제목 3", "글머리 목록", "할 일", "인용문", "실행 취소", "다시 실행",
    ]);
  });

  test.each(TOOLBAR_ITEMS.filter((i) => i.active).map((i) => [i.label, i] as const))(
    "%s: 적용한 뒤 저장하고 다시 열어도 같다",
    (_label, it) => {
      open(p("주님의 은혜"), p("둘째"));
      editor.commands.setTextSelection({ from: 1, to: 4 });
      const before = json();
      expect(it.enabled(state())).toBe(true);
      expect(it.active!(state())).toBe(false);
      it.press(bridge());
      expect(it.active!(state())).toBe(true);
      expect(json()).not.toEqual(before);
      expectSurvivesReopen();
    },
  );

  test("강조 세 개를 겹쳐도 유지된다", () => {
    open(p("주님의 은혜"));
    editor.commands.setTextSelection({ from: 1, to: 4 });
    for (const l of ["굵게", "기울임", "밑줄"]) item(l).press(bridge());
    expect(docToBlocks(json())).toEqual([{ type: "paragraph", text: "++**_주님의_**++ 은혜" }]);
    const [first] = (reopened() as PMDoc).content![0]!.content!;
    expect(first!.marks!.map((m) => m.type).sort()).toEqual(["bold", "italic", "underline"]);
  });

  test("형광펜은 다른 강조와 겹쳐 저장하고, 다시 누르면 꺼진다", () => {
    open(p("주님의 은혜"));
    editor.commands.setTextSelection({ from: 1, to: 4 });
    for (const l of ["굵게", "형광펜"]) item(l).press(bridge());
    expect(docToBlocks(json())).toEqual([{ type: "paragraph", text: "\u2062**주님의**\u2064 은혜" }]);
    expectSurvivesReopen();
    item("형광펜").press(bridge());
    expect(state().isHighlightActive).toBe(false);
    expect(docToBlocks(json())).toEqual([{ type: "paragraph", text: "**주님의** 은혜" }]);
  });

  test("체크한 할 일이 유지된다", () => {
    open({ type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p("기도")] }] });
    expectSurvivesReopen();
  });

  test("인용문에서 Enter로 나눈 줄이 유지된다", () => {
    open(p("첫 줄"));
    item("인용문").press(bridge());
    editor.commands.setTextSelection(5);
    key("Enter");
    type("둘째 줄");
    expect(docToBlocks(json())).toEqual([{ type: "blockquote", text: "첫 줄\n둘째 줄" }]);
    expectSurvivesReopen();
  });

  test.each(["제목 1", "글머리 목록", "할 일"])("%s에서 인용문으로 바꿔도 글자가 남는다", (from) => {
    open(p("은혜"));
    item(from).press(bridge());
    item("인용문").press(bridge());
    expect(docToBlocks(json())).toEqual([{ type: "blockquote", text: "은혜" }]);
  });

  test.each(["제목 1", "글머리 목록", "할 일"])("인용문에서 %s로 바꿔도 글자가 남는다", (to) => {
    open({ type: "blockquote", content: [p("은혜"), p("평강")] });
    item(to).press(bridge());
    expect(lines().join("|")).toBe("은혜|평강");
    expectSurvivesReopen();
  });

  test("인용 카드가 낀 선택은 인용문·목록으로 감싸 카드를 잃지 않는다", () => {
    for (const label of ["인용문", "글머리 목록", "할 일"]) {
      open(p("앞"), { type: VERSE_NODE, attrs: { block: JSON.stringify(QUOTE), label: "창 1:2" } }, p("뒤"));
      editor.commands.selectAll();
      item(label).press(bridge());
      expect(lines()).toEqual(["앞", "창 1:2", "뒤"]);
      expectSurvivesReopen();
    }
  });
});

describe("입력 단축", () => {
  test.each(["1. 번호", "~~취소~~ ", "`코드` ", "==형광== ", "#### 제목", "https://example.com ", "![그림](a.png) "])(
    "비지원 %s 은 친 글자 그대로 남는다",
    (text) => {
      open();
      type(text);
      expect(docToBlocks(json())).toEqual([{ type: "paragraph", text }]);
      expectSurvivesReopen();
    },
  );

  test.each<[string, object]>([
    ["### 제목", { type: "heading", level: 3, text: "제목" }],
    ["- 하나", { type: "bullet", text: "하나" }],
    ["[ ] 기도", { type: "todo", checked: false, text: "기도" }],
    ["> 인용", { type: "blockquote", text: "인용" }],
    ["**굵게**", { type: "paragraph", text: "**굵게**" }],
    ["++밑줄++", { type: "paragraph", text: "++밑줄++" }],
  ])("지원 %s", (text, block) => {
    open();
    type(text);
    expect(docToBlocks(json())).toEqual([block]);
    expectSurvivesReopen();
  });
});

describe("하드웨어 단축키", () => {
  test.each<[string, string, KeyboardEventInit]>([
    ["취소선", "s", { ctrlKey: true, shiftKey: true }],
    ["코드", "e", { ctrlKey: true }],
    ["형광", "h", { ctrlKey: true, shiftKey: true }],
    ["번호 목록", "7", { ctrlKey: true, shiftKey: true }],
    ["제목 4", "4", { ctrlKey: true, altKey: true }],
  ])("%s 단축키는 아무 일도 하지 않는다", (_n, k, mods) => {
    open(p("은혜"));
    editor.commands.selectAll();
    const before = json();
    expect(key(k, mods)).toBe(false);
    expect(json()).toEqual(before);
  });

  test("굵게·제목 3 단축키는 유지된다", () => {
    open(p("은혜"));
    editor.commands.selectAll();
    expect(key("b", { ctrlKey: true })).toBe(true);
    expect(key("3", { ctrlKey: true, altKey: true })).toBe(true);
    expect(docToBlocks(json())).toEqual([{ type: "heading", level: 3, text: "**은혜**" }]);
  });

  test.each(["bulletList", "taskList"])("%s에서 Tab은 들여쓰지 않는다", (list) => {
    const li = list === "bulletList" ? "listItem" : "taskItem";
    open({ type: list, content: [{ type: li, content: [p("하나")] }, { type: li, content: [p("둘")] }] });
    editor.commands.setTextSelection(9);
    const before = json();
    expect(key("Tab")).toBe(true);
    expect(json()).toEqual(before);
  });

  test("iPad 서식 명령: 굵게는 적용하고 취소선은 막는다", () => {
    open(p("은혜"));
    editor.commands.selectAll();
    const send = (inputType: string) => {
      const ev = new InputEvent("beforeinput", { inputType, cancelable: true, bubbles: true });
      editor.view.dom.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    expect(send("formatStrikeThrough")).toBe(true);
    expect(docToBlocks(json())).toEqual([{ type: "paragraph", text: "은혜" }]);
    expect(send("formatBold")).toBe(true);
    expect(docToBlocks(json())).toEqual([{ type: "paragraph", text: "**은혜**" }]);
  });
});

describe("목록 편집", () => {
  const two = (list: string, li: string) =>
    open({ type: list, content: [{ type: li, content: [p("하나")] }, { type: li, content: [p("둘")] }] });

  test.each([["bulletList", "listItem"], ["taskList", "taskItem"]])("%s: Enter는 새 항목, 빈 항목 Enter는 목록 끝", (list, li) => {
    two(list, li);
    editor.commands.setTextSelection(editor.state.doc.content.size - 3);
    key("Enter");
    expect(lines()).toEqual(["하나", "둘", ""]);
    key("Enter");
    expect(docToBlocks(json()).map((b) => b.type).at(-1)).toBe("paragraph");
    expectSurvivesReopen();
  });

  test.each([["bulletList", "listItem"], ["taskList", "taskItem"]])("%s: 항목 맨 앞 backspace는 앞 항목과 합치고, 첫 항목이면 문단이 된다", (list, li) => {
    two(list, li);
    editor.commands.setTextSelection(9);
    expect(editor.state.selection.$head.parent.textContent).toBe("둘");
    key("Backspace");
    expect(lines()).toEqual(["하나둘"]);
    expect(json().content![0]!.type).toBe(list);
    editor.commands.setTextSelection(3);
    key("Backspace");
    expect(docToBlocks(json())).toEqual([{ type: "paragraph", text: "하나둘" }]);
  });
});

describe("붙여넣기", () => {
  test.each<[string, string, object[]]>([
    ["취소선·링크·코드·글자색", '<p><s>가</s><a href="https://x.y">나</a><code>다</code><span style="color:red">마</span></p>', [{ type: "paragraph", text: "가나다마" }]],
    ["형광은 유지", '<p><mark style="background-color:red">라</mark></p>', [{ type: "paragraph", text: "\u2062라\u2064" }]],
    ["지원 강조는 유지", "<p><b>가</b><i>나</i><u>다</u></p>", [{ type: "paragraph", text: "**가**_나_++다++" }]],
    ["번호 목록 → 글머리", '<ol start="3"><li>가</li><li>나</li></ol>', [{ type: "bullet", text: "가" }, { type: "bullet", text: "나" }]],
    ["H4–H6 → 문단", "<h4>가</h4><h5>나</h5><h6>다</h6>", ["가", "나", "다"].map((text) => ({ type: "paragraph", text }))],
    ["중첩 목록 → 평탄", "<ul><li>가<ul><li>나</li></ul></li><li>다</li></ul>", ["가", "나", "다"].map((text) => ({ type: "bullet", text }))],
    ["코드 블록", "<pre><code>가\n나</code></pre>", [{ type: "paragraph", text: "가\n나" }]],
    ["인용문 속 목록·제목", "<blockquote><h2>가</h2><ul><li>나</li></ul><p>다</p></blockquote>", [{ type: "blockquote", text: "" }, { type: "heading", level: 2, text: "가" }, { type: "bullet", text: "나" }, { type: "paragraph", text: "다" }]],
    ["목록 속 인용문·여러 문단", "<ul><li><p>가</p><p>나</p><blockquote><p>다</p></blockquote></li></ul>", [{ type: "bullet", text: "가" }, { type: "bullet", text: "나" }, { type: "blockquote", text: "다" }]],
    ["표", "<table><tr><td>가</td><td>나</td></tr></table>", [{ type: "paragraph", text: "가나" }]],
  ])("%s", (_n, html, blocks) => {
    open();
    paste(html);
    expect(docToBlocks(json())).toEqual(blocks);
    expectSurvivesReopen();
  });
});

test('"/" 메뉴로 제목에서 인용문을 골라도 글자가 남는다', () => {
  open(p("은혜"));
  // jsdom에는 글자 좌표가 없다 — 메뉴 위치 계산만 비운다.
  editor.view.coordsAtPos = () => ({ left: 0, right: 0, top: 0, bottom: 0 });
  item("제목 1").press(bridge());
  editor.commands.setTextSelection(3);
  type(" /인용");
  expect(key("Enter")).toBe(true);
  expect(docToBlocks(json())).toEqual([{ type: "blockquote", text: "은혜 " }]);
});
