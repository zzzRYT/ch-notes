import { PermissionsAndroid, Platform } from "react-native";
import { create } from "zustand";
import { showFeedback } from "@/shared/lib";
import { finalizeRecording, markPending, recoverRecordings } from "./files";
import { expoAudio, recordingSupported } from "./native";

export type RecordingSession = {
  noteId: string;
  recId: string;
  paused: boolean;
  elapsedMs: number;
};

type RecorderState = {
  /** null이면 녹음 중이 아니다. */
  session: RecordingSession | null;
  /** 녹음이 저장·삭제될 때마다 +1 — 목록이 다시 읽는다. */
  revision: number;
};

export const useRecorderStore = create<RecorderState>(() => ({ session: null, revision: 0 }));

export const bumpRecordings = () => useRecorderStore.setState((s) => ({ revision: s.revision + 1 }));

type Recorder = InstanceType<ReturnType<typeof expoAudio>["AudioModule"]["AudioRecorder"]>;

// 녹음기는 화면보다 오래 산다 — 성경이나 다른 노트를 봐도 녹음이 끊기지 않아야 한다.
let recorder: Recorder | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;
let userPaused = false;
let busy = false;

// 음성용: 모노 32kbps면 한 시간에 약 14MB.
const OPTIONS = { extension: ".aac", sampleRate: 22050, numberOfChannels: 1, bitRate: 32000 };

export const PLAYBACK_MODE = {
  allowsRecording: false,
  playsInSilentMode: true,
  shouldPlayInBackground: false,
  interruptionMode: "doNotMix",
} as const;

export type StartResult = "started" | "denied" | "failed";

export async function startRecording(noteId: string): Promise<StartResult> {
  if (!recordingSupported || busy || recorder) return "failed";
  busy = true;
  try {
    const { AudioModule, AudioQuality, IOSOutputFormat, requestRecordingPermissionsAsync, setAudioModeAsync } =
      expoAudio();
    if (!(await requestRecordingPermissionsAsync()).granted) return "denied";
    // Android 13+: 거절해도 녹음은 된다. 허용하면 "녹음 중" 알림이 보인다.
    if (Platform.OS === "android" && Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS");
    }
    const next = new AudioModule.AudioRecorder({
      ...OPTIONS,
      ...(Platform.OS === "ios"
        ? { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM }
        : { outputFormat: "aac_adts", audioEncoder: "aac" }),
    } as never);
    recorder = next;
    // 녹음기를 만든 뒤에 모드를 바꿔야 iOS가 이 녹음기를 허용한다.
    // Android는 shouldPlayInBackground가 false면 화면을 끌 때 녹음을 멈춘다.
    await setAudioModeAsync({
      ...PLAYBACK_MODE,
      allowsRecording: true,
      allowsBackgroundRecording: true,
      shouldPlayInBackground: true,
    });
    await next.prepareToRecordAsync();
    const recId = String(Date.now());
    markPending(noteId, recId, next.uri!);
    next.record();
    userPaused = false;
    useRecorderStore.setState({ session: { noteId, recId, paused: false, elapsedMs: 0 } });
    ticker = setInterval(tick, 500);
    return "started";
  } catch (e) {
    console.warn("start recording failed", e);
    await release();
    return "failed";
  } finally {
    busy = false;
  }
}

function tick() {
  const session = useRecorderStore.getState().session;
  if (!recorder || !session || busy) return;
  const status = recorder.getStatus();
  // 알림의 "중지"나 저장 공간 부족으로 네이티브가 스스로 끝냈다.
  if (!status.canRecord) return void stopRecording();
  // `recorder.isRecording`이 네이티브의 실제 상태다. iOS는 전화가 오면 녹음이 멈췄는데도
  // getStatus()가 녹음 중이라고 한다 — pause()로 맞춰 둬야 전화 뒤에 다시 이어진다.
  // 거꾸로, 전화가 끝나면 사용자가 일시정지해 둔 녹음까지 다시 돌리므로 그것도 멈춘다.
  const live = recorder.isRecording;
  if (status.isRecording && (userPaused || !live)) recorder.pause();
  const paused = userPaused || !live;
  // iOS의 currentTime(초)은 파일 안의 위치라 중간에 끊겨도 어긋나지 않는다. 녹음 중이 아니면 0.
  const position = Platform.OS === "ios" ? recorder.currentTime * 1000 : status.durationMillis;
  const elapsedMs = Math.max(session.elapsedMs, Math.round(position));
  if (paused !== session.paused || elapsedMs !== session.elapsedMs) {
    useRecorderStore.setState({ session: { ...session, paused, elapsedMs } });
  }
}

export function pauseRecording(): void {
  if (!recorder || busy) return;
  userPaused = true;
  recorder.pause();
  tick();
}

export function resumeRecording(): void {
  if (!recorder || busy) return;
  userPaused = false;
  try {
    // 시스템이 멈춘 녹음기는 pause()를 거쳐야 record()가 먹는다.
    recorder.pause();
    recorder.record();
  } catch (e) {
    console.warn("resume recording failed", e);
    showFeedback({ message: "녹음을 이어가지 못했어요", tone: "error", durationMs: 4000 });
  }
  tick();
}

async function release() {
  if (ticker) clearInterval(ticker);
  ticker = null;
  const current = recorder;
  recorder = null;
  useRecorderStore.setState({ session: null });
  if (!current) return;
  try {
    current.release();
    await expoAudio().setAudioModeAsync(PLAYBACK_MODE);
  } catch (e) {
    console.warn("release recorder failed", e);
  }
}

export async function stopRecording(): Promise<void> {
  const session = useRecorderStore.getState().session;
  if (!recorder || !session || busy) return;
  busy = true;
  try {
    try {
      await recorder.stop();
    } catch (e) {
      console.warn("stop recording failed", e);
    }
    await release();
    await finalizeRecording(session.noteId, session.recId);
    bumpRecordings();
  } catch (e) {
    console.warn("save recording failed", e);
    showFeedback({
      message: "녹음을 저장하지 못했어요. 앱을 다시 열면 다시 시도합니다",
      tone: "error",
      durationMs: 6000,
    });
  } finally {
    busy = false;
  }
}

/** 앱 시작 때 한 번(Composition Root). */
export async function recoverAndSweepRecordings(
  noteExists: (noteId: string) => Promise<boolean>,
): Promise<void> {
  try {
    await recoverRecordings(noteExists, (recId) => useRecorderStore.getState().session?.recId === recId);
    bumpRecordings();
  } catch (e) {
    console.warn("recover recordings failed", e);
  }
}
