import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Modal, Pressable, Text, View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/shared/ui";
import { formatClock, spokenClock } from "../model/clock";
import { pauseRecording, resumeRecording, stopRecording, useRecorderStore } from "../model/recorder";

export function RecordingFrame({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const session = useRecorderStore((s) => s.session);
  const active = session !== null;
  const paused = session?.paused ?? false;
  const [open, setOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const opacity = useRef(new Animated.Value(1)).current;
  const childInsets = useMemo(() => active ? { ...insets, top: 0 } : insets, [active, insets]);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReducedMotion);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!active || paused || reducedMotion) {
      opacity.setValue(1);
      return;
    }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.35, duration: 800, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [active, paused, reducedMotion, opacity]);

  useEffect(() => { if (!session) setOpen(false); }, [session]);

  return (
    <View className="flex-1">
      {session && (
        <View className="items-end" style={{ paddingTop: insets.top }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${session.paused ? "녹음 일시정지" : "녹음 중"}, ${spokenClock(session.elapsedMs)}, 녹음 조작 열기`}
          onPress={() => setOpen(true)}
          className="mr-2 bg-err-bg rounded-full px-3 min-h-touch flex-row items-center gap-2"
        >
          <Animated.Text style={{ opacity }} className="text-err-text">●</Animated.Text>
          <Text className="text-err-text text-label">{formatClock(session.elapsedMs)}</Text>
        </Pressable>
        </View>
      )}
      <SafeAreaInsetsContext.Provider value={childInsets}>{children}</SafeAreaInsetsContext.Provider>
      <Modal visible={open && !!session} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 bg-black/35 items-center justify-center p-6" accessibilityViewIsModal>
          {session && <View className="w-full max-w-[420px] rounded-16 p-4 gap-3 bg-paper">
            <Text accessibilityRole="header" className="text-title font-bold text-ink">
              {session.paused ? "녹음 일시정지" : "녹음 중"} {formatClock(session.elapsedMs)}
            </Text>
            <Button label={session.paused ? "계속 녹음" : "일시정지"} onPress={session.paused ? resumeRecording : pauseRecording} />
            <Button label="녹음 종료" selected onPress={() => void stopRecording()} />
            <Button label="닫기" onPress={() => setOpen(false)} />
          </View>}
        </View>
      </Modal>
    </View>
  );
}
