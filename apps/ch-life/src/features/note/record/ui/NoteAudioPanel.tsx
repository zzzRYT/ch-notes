import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
import { Button } from "@/shared/ui";
import { showFeedback } from "@/shared/lib";
import { formatClock, spokenClock } from "../model/clock";
import { deleteRecording, type Recording } from "../model/files";
import { expoAudio } from "../model/native";
import { bumpRecordings, PLAYBACK_MODE, startRecording, useRecorderStore } from "../model/recorder";

/** 문단의 표시를 눌렀을 때의 재생 요청. `n`이 바뀌면 같은 자리라도 다시 튼다. */
export type SeekRequest = { rec: string; ms: number; n: number };

// 설교를 듣고 받아 적기까지의 지연 — 표시보다 조금 앞에서 튼다.
const LEAD_IN_MS = 5000;

async function record(noteId: string) {
  const result = await startRecording(noteId);
  if (result === "denied") {
    Alert.alert("마이크 권한이 필요해요", "설정에서 마이크를 허용하면 설교를 녹음할 수 있어요.", [
      { text: "닫기", style: "cancel" },
      { text: "설정 열기", onPress: () => void Linking.openSettings() },
    ]);
  } else if (result === "failed") {
    showFeedback({ message: "녹음을 시작하지 못했어요", tone: "error", durationMs: 4000 });
  }
}

const startedAt = (recId: string) =>
  new Date(Number(recId)).toLocaleString("ko-KR", {
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export function NoteAudioPanel({
  noteId,
  recordings,
  seek,
}: {
  noteId: string;
  recordings: Recording[];
  seek: SeekRequest | null;
}) {
  const recording = useRecorderStore((s) => s.session !== null);
  const [open, setOpen] = useState<SeekRequest | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (seek) {
      setExpanded(true);
      setOpen({ ...seek, ms: Math.max(0, seek.ms - LEAD_IN_MS) });
    }
  }, [seek]);

  // 녹음 전·중의 재생 요청이 녹음이 끝난 뒤 저절로 나오지 않게 닫는다. 위의 seek 효과보다 뒤여야 한다.
  useEffect(() => {
    if (recording) setOpen(null);
  }, [recording, seek]);

  // 녹음 중에는 위의 막대(RecordingFrame)만 조작한다. 재생하면 녹음이 끊긴다.
  if (recording) return null;
  const current = recordings.find((r) => r.id === open?.rec);
  return (
    <View className="bg-bg px-4 py-1 gap-2 border-b-hairline border-rule">
      <Pressable accessibilityRole="button" accessibilityLabel="녹음 조작" accessibilityState={{ expanded }} onPress={() => { if (expanded) setOpen(null); setExpanded(!expanded); }} className="min-h-touch justify-center self-start">
        <Text className="text-label text-ink-2">{expanded ? "녹음 접기" : "● 녹음"}</Text>
      </Pressable>
      {expanded && <>
      <View className="flex-row flex-wrap gap-2">
        <Button label="● 설교 녹음" onPress={() => void record(noteId)} />
        {recordings.map((r, i) => (
          <Button
            key={r.id}
            label={`녹음 ${i + 1} 듣기`}
            selected={r.id === current?.id}
            onPress={() => setOpen(r.id === current?.id ? null : { rec: r.id, ms: 0, n: -1 })}
          />
        ))}
      </View>
      {current && open && (
        <Player
          key={current.id}
          noteId={noteId}
          recording={current}
          request={open}
          onDeleted={() => setOpen(null)}
        />
      )}
      </>}
    </View>
  );
}

function Player({
  noteId,
  recording,
  request,
  onDeleted,
}: {
  noteId: string;
  recording: Recording;
  request: SeekRequest;
  onDeleted: () => void;
}) {
  const { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } = expoAudio();
  const source = useMemo(() => ({ uri: recording.uri }), [recording.uri]);
  const player = useAudioPlayer(source, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [barWidth, setBarWidth] = useState(0);

  // 파일이 열리기 전의 seek는 버려진다.
  const handled = useRef<SeekRequest | null>(null);
  useEffect(() => {
    if (!status.isLoaded || handled.current === request) return;
    handled.current = request;
    let cancelled = false;
    void (async () => {
      try {
        await setAudioModeAsync(PLAYBACK_MODE);
        if (cancelled) return;
        await player.seekTo(request.ms / 1000);
        if (!cancelled) player.play();
      } catch (e) {
        console.warn("playback failed", e);
      }
    })();
    return () => { cancelled = true; };
  }, [status.isLoaded, request, player, setAudioModeAsync]);

  const duration = status.duration || 0;
  const seekTo = (seconds: number) =>
    void player.seekTo(Math.min(Math.max(0, seconds), duration)).catch(console.warn);
  const toggle = () => {
    if (status.playing) return player.pause();
    if (duration && status.currentTime >= duration - 0.5) seekTo(0);
    player.play();
  };
  const confirmDelete = () =>
    Alert.alert("녹음 삭제", "이 녹음을 지울까요? 되돌릴 수 없어요.", [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: () => {
          try {
            player.pause();
            deleteRecording(noteId, recording.id);
            onDeleted();
            bumpRecordings();
          } catch (e) {
            console.warn("delete recording failed", e);
            showFeedback({ message: "녹음을 지우지 못했어요", tone: "error", durationMs: 4000 });
          }
        },
      },
    ]);

  return (
    <View className="gap-2">
      <Text
        className="text-label text-ink-2"
        accessibilityLabel={`${startedAt(recording.id)} 녹음, 전체 ${spokenClock(duration * 1000)} 중 ${spokenClock(status.currentTime * 1000)}`}
      >
        {startedAt(recording.id)} · {formatClock(status.currentTime * 1000)} / {formatClock(duration * 1000)}
      </Text>
      {/* 눌러서 옮기기. 화면 낭독기는 아래 10초 버튼을 쓴다. */}
      <Pressable
        accessible={false}
        className="min-h-touch justify-center"
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        onPress={(e) => barWidth && seekTo((e.nativeEvent.locationX / barWidth) * duration)}
      >
        <View className="h-2 rounded-full bg-chip-bg overflow-hidden" pointerEvents="none">
          <View
            className="h-2 bg-accent"
            style={{ width: `${duration ? Math.min(100, (status.currentTime / duration) * 100) : 0}%` }}
          />
        </View>
      </Pressable>
      <View className="flex-row flex-wrap gap-2">
        <Button label="10초 뒤로" onPress={() => seekTo(status.currentTime - 10)} />
        <Button label={status.playing ? "일시정지" : "재생"} selected onPress={toggle} />
        <Button label="10초 앞으로" onPress={() => seekTo(status.currentTime + 10)} />
        <Button label="녹음 삭제" onPress={confirmDelete} />
      </View>
    </View>
  );
}
