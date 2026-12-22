import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/shared/ui";
import { formatClock, spokenClock } from "../model/clock";
import {
  pauseRecording,
  resumeRecording,
  stopRecording,
  useRecorderStore,
} from "../model/recorder";

/**
 * 녹음 중에는 어느 화면에서든 위에 표시와 조작 버튼이 남는다.
 * 막대가 상단 안전 영역을 차지하므로 아래 화면의 top inset은 0으로 넘긴다.
 */
export function RecordingFrame({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const session = useRecorderStore((s) => s.session);
  const recording = session !== null;
  // 경과 시간이 바뀔 때마다 화면 전체가 다시 그려지지 않게 값을 고정한다.
  const childInsets = useMemo(() => (recording ? { ...insets, top: 0 } : insets), [recording, insets]);
  return (
    <View className="flex-1">
      {session && (
        <View className="bg-err-bg px-4 pb-2" style={{ paddingTop: insets.top + 8 }}>
          <View className="flex-row flex-wrap items-center gap-2">
            <Text
              className="flex-1 text-body-large font-bold text-err-text"
              accessibilityLiveRegion="polite"
              accessibilityLabel={`${session.paused ? "녹음 일시정지" : "녹음 중"} ${spokenClock(session.elapsedMs)}`}
            >
              {session.paused ? "❚❚ 녹음 일시정지" : "● 녹음 중"} {formatClock(session.elapsedMs)}
            </Text>
            <Button
              label={session.paused ? "계속 녹음" : "일시정지"}
              onPress={session.paused ? resumeRecording : pauseRecording}
            />
            <Button label="녹음 종료" selected onPress={() => void stopRecording()} />
          </View>
        </View>
      )}
      <SafeAreaInsetsContext.Provider value={childInsets}>
        {children}
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}
