import React from "react";
import { AccessibilityInfo, Text } from "react-native";
import { act, create } from "react-test-renderer";
import { HeaderStatus } from "@/shared/ui";
import { RecordingFrame } from "../RecordingFrame";
import { pauseRecording, stopRecording } from "../../model/recorder";

jest.mock("uniwind", () => ({ Uniwind: { setTheme: jest.fn(), updateCSSVariables: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 20 }), SafeAreaInsetsContext: jest.requireActual<typeof import("react")>("react").createContext(null) }));
jest.mock("../../model/recorder", () => ({
  useRecorderStore: (selector: (state: unknown) => unknown) => selector({ session: { paused: false, elapsedMs: 1000 } }),
  pauseRecording: jest.fn(), resumeRecording: jest.fn(), stopRecording: jest.fn(),
}));

test("녹음 표시에서 조작을 열어 일시정지와 종료를 누른다", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(<RecordingFrame><HeaderStatus /><Text>편집기</Text></RecordingFrame>); });
  const badge = tree.root.findAll((node) => typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.includes("녹음 조작 열기"))[0]!;
  act(() => badge.props.onPress());
  act(() => tree.root.findAllByProps({ accessibilityLabel: "일시정지" })[0]!.props.onPress());
  act(() => tree.root.findAllByProps({ accessibilityLabel: "녹음 종료" })[0]!.props.onPress());
  expect(pauseRecording).toHaveBeenCalled();
  expect(stopRecording).toHaveBeenCalled();
  act(() => tree.unmount());
});
