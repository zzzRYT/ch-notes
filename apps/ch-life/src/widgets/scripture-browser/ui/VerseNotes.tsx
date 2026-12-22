import React, { useCallback, useRef, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { formatTime, useNoteRepo, type Note } from "@/entities/note";
import { bookDisplayName, type Verse } from "@/entities/scripture";
import { useNoteDeleteStore } from "@/features/note/delete";

export type VerseNoteActions = {
  onOpenNote: (id: string, verse: Verse) => Promise<void> | void;
  /** 저장·가져오기로 목록이 바뀌면 열린 절도 다시 조회한다. */
  notesRevision?: number;
};

export function VerseNotes({
  verse,
  onOpenNote,
  notesRevision,
}: VerseNoteActions & { verse: Verse }) {
  const repo = useNoteRepo();
  const revision = useNoteDeleteStore((s) => s.noteRevision);
  const [notes, setNotes] = useState<Pick<Note, "id" | "title" | "createdAt">[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [openFailed, setOpenFailed] = useState(false);
  const opening = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoadFailed(false);
      repo.listCitingNotes(verse).then(
        (rows) => { if (active) setNotes(rows); },
        () => {
          if (!active) return;
          setNotes(null);
          setLoadFailed(true);
        },
      );
      return () => { active = false; };
    }, [repo, verse, revision, notesRevision, retry]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  const open = async (id: string) => {
    if (opening.current) return;
    opening.current = true;
    setOpenFailed(false);
    try {
      await onOpenNote(id, verse);
    } catch {
      setOpenFailed(true);
    } finally {
      opening.current = false;
    }
  };

  return (
    <FlatList
      data={notes}
      keyExtractor={(note) => note.id}
      ListHeaderComponent={
        <View className="px-4 py-3 gap-2 border-b border-rule">
          <Text accessibilityRole="header" className="text-body font-semibold text-ink">
            {bookDisplayName(verse.book)} {verse.chapter}:{verse.verse}
          </Text>
          <Text className="text-body-large leading-[1.5] text-ink font-body">{verse.text}</Text>
          {openFailed && (
            <Text accessibilityRole="alert" className="text-err-text">
              노트를 열지 못했습니다. 현재 노트의 저장 상태를 확인하고 다시 시도해 주세요.
            </Text>
          )}
          {loadFailed ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="인용 노트 다시 조회"
              onPress={() => setRetry((n) => n + 1)}
              className="min-h-12 justify-center"
            >
              <Text className="text-body text-err-text">인용 노트 조회 실패 · 다시 시도</Text>
            </Pressable>
          ) : (
            <Text accessibilityLiveRegion="polite" className="text-label font-semibold text-ink-2">
              {notes ? `인용 노트 ${notes.length}개` : "인용 노트 불러오는 중"}
            </Text>
          )}
        </View>
      }
      ListEmptyComponent={notes ? (
        <Text className="p-4 text-body text-ink-2">이 절을 인용한 노트가 없습니다.</Text>
      ) : null}
      renderItem={({ item }) => {
        const title = item.title?.trim() || "제목 없는 노트";
        const date = `${new Date(item.createdAt).toLocaleDateString("ko-KR")} ${formatTime(item.createdAt)}`;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${date} 노트 열기`}
            onPress={() => void open(item.id)}
            className="px-4 py-3 min-h-12 border-b border-rule"
          >
            <Text className="text-body text-ink" numberOfLines={2}>{title}</Text>
            <Text className="text-caption text-ink-2">{date}</Text>
          </Pressable>
        );
      }}
    />
  );
}
