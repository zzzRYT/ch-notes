import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { BridgeExtension, type EditorBridge } from "@10play/tentap-editor";
import type { AudioAt } from "@/entities/note";

// 설교 녹음과 문단의 연결(WebView 번들과 RN이 함께 쓴다).
// - 녹음 중에 빈 문단에 첫 글자를 쓰면 그 문단에 녹음 위치(`at`)를 남긴다.
// - 녹음 중이 아닐 때 `at`이 있는 문단 위에 "듣기" 버튼을 띄운다.
//   녹음 중에는 띄우지 않는다 — 받아 적는 동안 글이 밀리지 않게.
const STATE = "audio-state";
const SEEK = "audio-seek";

export type AudioState = {
  /** 이 노트를 녹음 중일 때만. */
  recording: { rec: string; ms: number; running: boolean } | null;
  /** 파일이 남아 있는 녹음. 지운 녹음의 버튼은 띄우지 않는다. */
  recs: string[];
};

type Msg = { type: string; payload?: unknown };

// 웹뷰 안에는 에디터가 하나다.
let state: AudioState & { receivedAt: number } = { recording: null, recs: [], receivedAt: 0 };
const key = new PluginKey("audioMark");

function currentStamp(): AudioAt | null {
  const r = state.recording;
  if (!r?.running) return null;
  return { rec: r.rec, ms: Math.round(r.ms + Date.now() - state.receivedAt) };
}

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function chip(at: AudioAt): HTMLElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "audio-mark";
  button.contentEditable = "false";
  button.textContent = `▶ ${clock(at.ms)} 듣기`;
  button.setAttribute("aria-label", `${Math.floor(at.ms / 60000)}분 ${Math.floor(at.ms / 1000) % 60}초부터 다시 듣기`);
  // 캐럿을 옮기거나 키보드를 띄우지 않는다.
  button.addEventListener("mousedown", (ev) => ev.preventDefault());
  button.addEventListener("click", () => {
    (window as unknown as { ReactNativeWebView?: { postMessage(s: string): void } })
      .ReactNativeWebView?.postMessage(JSON.stringify({ type: SEEK, payload: at }));
  });
  return button;
}

function marks(editorState: EditorState): DecorationSet {
  if (state.recording) return DecorationSet.empty;
  const found: Decoration[] = [];
  editorState.doc.descendants((node, pos) => {
    const at = node.attrs.at as AudioAt | null | undefined;
    if (at && node.content.size && state.recs.includes(at.rec)) {
      found.push(Decoration.widget(pos, () => chip(at), { side: -1, key: `${at.rec}:${at.ms}` }));
    }
  });
  return DecorationSet.create(editorState.doc, found);
}

// 빈 블록에 글이 처음 들어왔을 때만 표시를 새로 정한다. 그냥 편집·본문 불러오기는 건드리지 않는다.
export function stampTransaction(
  transactions: readonly Transaction[],
  before: EditorState,
  after: EditorState,
): Transaction | null {
  if (!transactions.some((t) => t.docChanged)) return null;
  const was = before.selection.$head;
  const now = after.selection.$head;
  const block = now.parent;
  if (!was.depth || !now.depth || was.parent.content.size || !block.content.size) return null;
  if (!("at" in block.attrs)) return null;
  // 같은 블록이어야 한다 — setContent처럼 통째로 바뀐 경우는 제외.
  let at = was.before();
  for (const t of transactions) {
    const mapped = t.mapping.mapResult(at, 1);
    if (mapped.deleted) return null;
    at = mapped.pos;
  }
  if (at !== now.before()) return null;
  const next = currentStamp();
  // 녹음 중이 아닌데 빈 문단에 복사돼 온 옛 표시는 지운다.
  if (!next && !block.attrs.at) return null;
  return after.tr.setNodeMarkup(at, undefined, { ...block.attrs, at: next }).setMeta("addToHistory", false);
}

// 속성만 바뀔 때 DOM을 다시 만들지 않는다 — iOS 한글 조합이 끊긴다.
function inPlace(node: PMNode) {
  const tag = node.type.name === "heading" ? `h${node.attrs.level}` : "p";
  const dom = document.createElement(tag);
  return {
    dom,
    contentDOM: dom,
    update: (next: PMNode) =>
      next.type === node.type && next.attrs.level === node.attrs.level,
    ignoreMutation: (m: { type: string; target: unknown }) => m.type === "attributes" && m.target === dom,
  };
}

const AudioMark = Extension.create({
  name: "audioMark",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          at: {
            default: null,
            keepOnSplit: false,
            parseHTML: (el) => {
              const raw = el.getAttribute("data-at");
              if (!raw) return null;
              const [rec, ms] = raw.split(":");
              return { rec, ms: Number(ms) };
            },
            renderHTML: ({ at }) => (at ? { "data-at": `${at.rec}:${at.ms}` } : {}),
          },
        },
      },
    ];
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        appendTransaction: stampTransaction,
        props: {
          decorations: marks,
          nodeViews: { paragraph: inPlace, heading: inPlace },
        },
      }),
    ];
  },
});

function apply(view: EditorView, next: AudioState) {
  state = { ...next, receivedAt: Date.now() };
  view.dispatch(view.state.tr.setMeta(key, true));
}

export const audioSeekHandlers = new WeakMap<EditorBridge["webviewRef"], (at: AudioAt) => void>();

export const AudioMarkBridge = new BridgeExtension<object, object, Msg>({
  tiptapExtension: AudioMark,
  onBridgeMessage: (editor, message) => {
    if (message?.type === STATE) apply(editor.view, message.payload as AudioState);
    return false;
  },
  onEditorMessage: (message, bridge) => {
    if (message?.type !== SEEK) return false;
    audioSeekHandlers.get(bridge.webviewRef)?.(message.payload as AudioAt);
    return true;
  },
  extendEditorInstance: (send) => ({
    setAudioState: (payload: AudioState) => send({ type: STATE, payload }),
  }),
  extendEditorState: () => ({}),
});

declare module "@10play/tentap-editor" {
  interface EditorBridge {
    setAudioState: (payload: AudioState) => void;
  }
}
