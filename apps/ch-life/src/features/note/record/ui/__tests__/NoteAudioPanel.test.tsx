import React from "react";
import { act, create } from "react-test-renderer";
import { NoteAudioPanel } from "../NoteAudioPanel";

const mockPlay = jest.fn();
const mockSeek = jest.fn().mockResolvedValue(undefined);
const mockMode = jest.fn().mockResolvedValue(undefined);
const mockPlayer = { play: mockPlay, pause: jest.fn(), seekTo: mockSeek };
const mockStatus = { isLoaded: true, duration: 60, currentTime: 0, playing: false };

const mockState: { session: object | null } = { session: null };

jest.mock("uniwind", () => ({ Uniwind: { setTheme: jest.fn(), updateCSSVariables: jest.fn() } }));
jest.mock("../../model/native", () => ({ expoAudio: () => ({
  useAudioPlayer: () => mockPlayer,
  useAudioPlayerStatus: () => mockStatus,
  setAudioModeAsync: mockMode,
}) }));
jest.mock("../../model/recorder", () => ({
  useRecorderStore: (selector: (s: typeof mockState) => unknown) => selector(mockState),
  PLAYBACK_MODE: {}, startRecording: jest.fn(), bumpRecordings: jest.fn(),
}));

beforeEach(() => { mockState.session = null; mockPlay.mockClear(); mockSeek.mockClear(); mockMode.mockReset().mockResolvedValue(undefined); });

test("재생 중 패널을 접고 다시 열어도 이전 요청을 자동 재생하지 않는다", async () => {
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(<NoteAudioPanel noteId="note" recordings={[{ id: "100", uri: "file:///test" }]} seek={null} />); });
  const press = async (label: string) => { await act(async () => { tree.root.findAllByProps({ accessibilityLabel: label })[0]!.props.onPress(); }); };
  await press("녹음 조작");
  await press("녹음 1 듣기");
  expect(mockPlay).toHaveBeenCalledTimes(1);
  await press("녹음 조작");
  await press("녹음 조작");
  expect(mockPlay).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByProps({ accessibilityLabel: "재생" })).toHaveLength(0);
  await press("녹음 1 듣기");
  expect(mockPlay).toHaveBeenCalledTimes(2);
  act(() => tree.unmount());
});

test("재생 준비 중 패널을 접으면 준비가 끝나도 재생하지 않는다", async () => {
  let finish!: () => void;
  mockMode.mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(<NoteAudioPanel noteId="note" recordings={[{ id: "100", uri: "file:///test" }]} seek={null} />); });
  await act(async () => { tree.root.findAllByProps({ accessibilityLabel: "녹음 조작" })[0]!.props.onPress(); });
  await act(async () => { tree.root.findAllByProps({ accessibilityLabel: "녹음 1 듣기" })[0]!.props.onPress(); });
  await act(async () => { tree.root.findAllByProps({ accessibilityLabel: "녹음 조작" })[0]!.props.onPress(); });
  await act(async () => { finish(); });
  expect(mockPlay).not.toHaveBeenCalled();
  expect(mockSeek).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

test("녹음 중에 들어온 재생 요청은 녹음이 끝난 뒤에도 재생하지 않는다", async () => {
  const recordings = [{ id: "100", uri: "file:///test" }];
  const panel = (seek: { rec: string; ms: number; n: number } | null) => <NoteAudioPanel noteId="note" recordings={recordings} seek={seek} />;
  let tree!: ReturnType<typeof create>;
  mockState.session = {};
  await act(async () => { tree = create(panel(null)); });
  const seek = { rec: "100", ms: 0, n: 1 };
  await act(async () => { tree.update(panel(seek)); });
  mockState.session = null;
  await act(async () => { tree.update(panel(seek)); });
  expect(mockPlay).not.toHaveBeenCalled();
  act(() => tree.unmount());
});
