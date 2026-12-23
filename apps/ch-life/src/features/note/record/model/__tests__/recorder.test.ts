import { pauseRecording, resumeRecording, startRecording, stopRecording, useRecorderStore } from "../recorder";
import { finalizeRecording, markPending } from "../files";

jest.mock("../files", () => ({
  markPending: jest.fn(),
  finalizeRecording: jest.fn(async () => {}),
  recoverRecordings: jest.fn(),
}));

// expo-audio의 iOS 동작 — getStatus()의 isRecording은 모듈이 기억한 상태라 시스템이 멈춰도 그대로다.
const mockNative = { live: false, state: "idle", position: 0 };
jest.mock("../native", () => ({
  recordingSupported: true,
  expoAudio: () => ({
    AudioQuality: {},
    IOSOutputFormat: {},
    requestRecordingPermissionsAsync: async () => ({ granted: true }),
    setAudioModeAsync: async () => {},
    AudioModule: {
      AudioRecorder: class {
        uri = "file:///cache/ExpoAudio/r.aac";
        get isRecording() { return mockNative.live; }
        get currentTime() { return mockNative.live ? mockNative.position : 0; }
        async prepareToRecordAsync() { mockNative.state = "prepared"; }
        record() {
          if (mockNative.state === "recording") return; // 모듈은 녹음 중이라 믿으면 다시 시작하지 않는다.
          mockNative.state = "recording";
          mockNative.live = true;
        }
        pause() {
          if (mockNative.state !== "recording") return;
          mockNative.state = "paused";
          mockNative.live = false;
        }
        getStatus() { return { canRecord: true, isRecording: mockNative.state === "recording", durationMillis: 0 }; }
        async stop() { mockNative.live = false; }
        release() {}
      },
    },
  }),
}));

const session = () => useRecorderStore.getState().session;
const later = () => jest.advanceTimersByTime(500);

beforeEach(async () => {
  jest.useFakeTimers();
  Object.assign(mockNative, { live: false, state: "idle", position: 0 });
  expect(await startRecording("n1")).toBe("started");
});
afterEach(async () => {
  await stopRecording();
  jest.useRealTimers();
});

test("시작 전에 임시 파일을 적어 두고, 끝내면 저장한다", async () => {
  expect(markPending).toHaveBeenCalledWith("n1", session()!.recId, "file:///cache/ExpoAudio/r.aac");
  const { recId } = session()!;
  await stopRecording();
  expect(finalizeRecording).toHaveBeenCalledWith("n1", recId);
  expect(session()).toBeNull();
});

test("시스템이 멈춘 녹음은 일시정지로 보이고 이어서 녹음할 수 있다", () => {
  mockNative.position = 12;
  later();
  mockNative.live = false; // 전화
  later();
  expect(session()).toMatchObject({ paused: true, elapsedMs: 12_000 });
  resumeRecording();
  expect(mockNative.live).toBe(true);
  expect(session()!.paused).toBe(false);
});

test("사용자가 일시정지한 녹음은 시스템이 다시 돌려도 멈춘다", () => {
  pauseRecording();
  Object.assign(mockNative, { live: true, state: "recording" }); // 전화가 끝나며 자동 재개
  later();
  expect(mockNative.live).toBe(false);
  expect(session()!.paused).toBe(true);
});
