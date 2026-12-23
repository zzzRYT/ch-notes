import { requireOptionalNativeModule } from "expo-modules-core";

// expo-audio는 import만 해도 네이티브 모듈을 요구한다. 녹음이 없던 바이너리에 OTA로
// 나가도 앱이 죽지 않게, 모듈이 있을 때만 불러온다.
export const recordingSupported = requireOptionalNativeModule("ExpoAudio") != null;

export function expoAudio(): typeof import("expo-audio") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("expo-audio");
}
