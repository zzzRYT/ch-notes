/** @jest-environment jsdom */
import { Editor } from "@tiptap/core";
import { noteToMarkdown, type BlockNode, type Note } from "@/entities/note";
import { AudioMarkBridge, type AudioState } from "../audio-bridge";
import { EDITOR_BRIDGES } from "../editor-bridges";
import { blocksToDoc, docToBlocks, type PMDoc } from "../rich-doc";

jest.mock("@10play/tentap-editor", () =>
  jest.requireActual("../../../../../node_modules/@10play/tentap-editor/lib/commonjs/webEditorUtils"),
);
jest.mock("@tiptap/react", () => jest.requireActual("@tiptap/core"));
jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));

let editor: Editor;
function open(blocks: BlockNode[] = [{ type: "paragraph", text: "" }]) {
  editor = new Editor({
    element: document.body.appendChild(document.createElement("div")),
    extensions: EDITOR_BRIDGES.flatMap((b) => b.configureTiptapExtensionsOnRunTime(undefined, undefined)).filter(
      (e) => !!e,
    ),
    content: blocksToDoc(blocks, (r) => r),
  });
  editor.commands.focus("end");
}
const send = (payload: AudioState) =>
  AudioMarkBridge.onBridgeMessage!(editor as never, { type: "audio-state", payload }, {} as never);
const recording = { recording: { rec: "100", ms: 3000, running: true }, recs: [] };
const type = (text: string) => editor.view.dispatch(editor.state.tr.insertText(text));
const blocks = () => docToBlocks(editor.getJSON() as PMDoc);
const chips = () => [...editor.view.dom.querySelectorAll("button.audio-mark")].map((b) => b.textContent);

beforeEach(() => jest.useFakeTimers({ now: 0 }));
afterEach(() => {
  send({ recording: null, recs: [] });
  editor.destroy();
  jest.useRealTimers();
});

test("녹음 중 새로 쓴 문단에만 그때의 위치를 남긴다", () => {
  open([{ type: "paragraph", text: "전에 쓴 글" }]);
  send(recording);
  type(" 덧붙임");
  editor.commands.splitBlock();
  jest.advanceTimersByTime(2000);
  type("새");
  type("글");
  expect(blocks()).toEqual([
    { type: "paragraph", text: "전에 쓴 글 덧붙임" },
    { type: "paragraph", text: "새글", at: { rec: "100", ms: 5000 } },
  ]);
});

test("글머리 목록의 다음 항목은 앞 항목의 위치를 물려받지 않는다", () => {
  open([{ type: "bullet", text: "" }]);
  send(recording);
  type("하나");
  editor.commands.splitListItem("listItem");
  jest.advanceTimersByTime(1000);
  type("둘");
  expect(blocks().map((b) => (b as { at?: { ms: number } }).at?.ms)).toEqual([3000, 4000]);
});

test("일시정지 중이거나 녹음이 아니면 남기지 않는다", () => {
  open();
  send({ recording: { rec: "100", ms: 3000, running: false }, recs: [] });
  type("가");
  send({ recording: null, recs: [] });
  editor.commands.splitBlock();
  type("나");
  expect(blocks()).toEqual([
    { type: "paragraph", text: "가" },
    { type: "paragraph", text: "나" },
  ]);
});

test("본문을 통째로 넣는 것은 새로 쓴 것이 아니다", () => {
  open();
  send(recording);
  editor.commands.setContent(blocksToDoc([{ type: "paragraph", text: "불러온 글" }], (r) => r));
  expect(blocks()).toEqual([{ type: "paragraph", text: "불러온 글" }]);
});

test("저장했다 열어도 위치가 남고, 남아 있는 녹음에만 듣기 버튼이 뜬다", () => {
  const at = { rec: "100", ms: 65_000 };
  const saved: BlockNode[] = [
    { type: "heading", level: 1, text: "제목", at },
    { type: "paragraph", text: "본문", at: { rec: "지움", ms: 0 } },
    { type: "todo", checked: true, text: "할 일", at },
    { type: "blockquote", text: "인용", at },
  ];
  open(saved);
  expect(blocks()).toEqual(saved);
  send({ recording: null, recs: ["100"] });
  expect(chips()).toEqual(["▶ 1:05 듣기", "▶ 1:05 듣기", "▶ 1:05 듣기"]);
  send({ ...recording, recs: ["100"] });
  expect(chips()).toEqual([]);
});

test("마크다운 내보내기에는 녹음 위치가 들어가지 않는다", () => {
  const note = (body: BlockNode[]): Note => ({
    id: "n", title: "t", body, createdAt: 0, updatedAt: 0, citedRefs: [],
    sermonDate: null, preacher: null, location: null, scripture: null, notebook: null, tags: [],
  });
  expect(noteToMarkdown(note([{ type: "paragraph", text: "가", at: { rec: "100", ms: 1 } }]))).toBe(
    noteToMarkdown(note([{ type: "paragraph", text: "가" }])),
  );
});
