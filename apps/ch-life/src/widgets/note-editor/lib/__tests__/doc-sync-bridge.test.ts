import type { EditorBridge } from "@10play/tentap-editor";
import { DocSyncBridge, docListeners } from "../doc-sync-bridge";

jest.mock("@10play/tentap-editor", () =>
  jest.requireActual("../../../../../node_modules/@10play/tentap-editor/lib/commonjs/webEditorUtils"),
);
jest.mock("@tiptap/react", () => jest.requireActual("@tiptap/core"));

it("이전 WebView의 메시지와 정리가 새 편집기의 준비·본문 수신에 영향을 주지 않는다", () => {
  const mount = () => {
    const bridge = { webviewRef: { current: null } } as unknown as EditorBridge;
    const listener = { onReady: jest.fn(), onDoc: jest.fn(), onCaret: jest.fn() };
    docListeners.set(bridge.webviewRef, listener);
    return { bridge, listener };
  };
  const old = mount();
  const next = mount();
  const send = DocSyncBridge.onEditorMessage!;
  send({ type: "doc-changed", payload: "old" }, old.bridge);
  expect(old.listener.onDoc).toHaveBeenCalledWith("old");
  docListeners.delete(old.bridge.webviewRef);
  send({ type: "doc-ready" }, old.bridge);
  expect(next.listener.onReady).not.toHaveBeenCalled();
  send({ type: "doc-ready" }, next.bridge);
  send({ type: "doc-changed", payload: "new" }, next.bridge);
  expect(next.listener.onReady).toHaveBeenCalledTimes(1);
  expect(next.listener.onDoc.mock.calls).toEqual([["new"]]);
});
