import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Trash2 } from "lucide-react-native";
import {
  extractCitedRefs,
  noteTitleOrFallback,
  useNoteRepo,
  type Note,
} from "@/entities/note";
import { createBlankNote } from "@/features/note/create";
import {
  confirmNoteDelete,
  deleteNoteWithUndo,
  useNoteDeleteStore,
} from "@/features/note/delete";
import { exportNote } from "@/features/note/export";
import { useNoteImport } from "@/features/note/import";
import { useNoteSearch } from "@/features/note/search";
import { showFeedback } from "@/shared/lib";
import { useTheme } from "@/shared/ui";
import {
  EditorSkeleton,
  NoteEditor,
  saveBeforeSwitch,
  NoteLabels,
  SermonMetaHeader,
  useNoteDraft,
  type NoteEditorHandle,
  type NoteDraftPatch,
} from "@/widgets/note-editor";
import { NoteListSidebar } from "./NoteListSidebar";
import { BiblePanel } from "./BiblePanel";
import { PanelRail } from "./PanelRail";

function monthLabel(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월`;
}

function dayLabel(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()}일`;
}

export function TabletWorkspace({ onCompact }: { onCompact?: () => void }) {
  // lucide 아이콘 색만 prop으로.
  const { colors } = useTheme();
  const router = useRouter();
  const repo = useNoteRepo();
  const { runImport } = useNoteImport(repo);
  const [notes, setNotes] = useState<Note[]>([]);
  const search = useNoteSearch(repo, notes);
  const { setResults } = search;
  const editorRef = useRef<NoteEditorHandle>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const deletingRef = useRef(false);
  const [importRevision, setImportRevision] = useState(0);
  const noteRevision = useNoteDeleteStore((state) => state.noteRevision);
  const switchingRef = useRef(false);

  // 검색과 성경 패널은 최근 200건 밖의 노트도 연다. 열어 둔 노트가 목록에서 빠지면 선택이
  // 풀려 대기 중인 자동저장이 취소되므로 함께 싣는다.
  const loadNotes = useCallback(
    async (keepId: string | null) => {
      const list = await repo.listRecent({ limit: 200 });
      if (!keepId || list.some((note) => note.id === keepId)) return list;
      const kept = await repo.findById(keepId);
      return kept ? [...list, kept] : list;
    },
    [repo],
  );

  // 기본 목록은 캐시를 갱신하고, 검색·필터·수정일 목록은 이 변경을 보고 다시 조회한다.
  const handleSaved = useCallback((id: string, patch: NoteDraftPatch) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n,
      ),
    );
  }, []);

  const draft = useNoteDraft({
    repo,
    noteId: selectedId,
    enabled: deletingId !== selectedId,
    onSaved: handleSaved,
    saveErrorMessage: "저장 실패",
  });
  const {
    title,
    body,
    sermonDate,
    preacher,
    location,
    scripture,
    notebook,
    tags,
    saveErr,
    setSaveErr,
    flush: flushAutoSave,
    insertRef,
    snapshot,
  } = draft;

  // 선택을 바꾸는 모든 경로가 거친다 — 마지막 입력을 저장한 뒤에만 `change`를 실행한다.
  async function switchNote(change: () => Promise<void>) {
    if (deletingRef.current || switchingRef.current) throw new Error("Note is busy");
    switchingRef.current = true;
    try {
      await saveBeforeSwitch(draft, editorRef);
      await change();
    } finally {
      switchingRef.current = false;
    }
  }

  // 좁아져도 웹뷰의 마지막 입력을 저장하기 전에는 작업공간을 내리지 않는다.
  const latestSwitch = useRef(switchNote);
  latestSwitch.current = switchNote;
  useEffect(() => {
    if (!onCompact) return;
    let cancelled = false;
    const leave = () => {
      if (cancelled) return;
      latestSwitch.current(async () => {
        if (!cancelled) onCompact();
      }).catch(() => {
        if (!cancelled) Alert.alert("목록으로 돌아갈 수 없습니다", "저장 상태를 확인해 주세요.", [
          { text: "취소", style: "cancel" },
          { text: "다시 시도", onPress: leave },
        ]);
      });
    };
    leave();
    return () => { cancelled = true; };
  }, [onCompact]);

  async function openNote(id: string) {
    if (id === selectedId) return;
    await switchNote(async () => {
      setSelectedId(id);
      if (!notes.some((note) => note.id === id)) {
        setNotes(await loadNotes(id));
      }
    });
  }

  function handleSelect(id: string) {
    return openNote(id).catch(() => {
      setSaveErr("노트를 열지 못했습니다. 저장 상태를 확인하고 다시 시도해 주세요.");
    });
  }

  // 편집할 때마다 목록을 다시 읽지 않고, 복원 시점의 편집기에서 저장한다.
  const latest = useRef({ selectedId, handleSelect });
  latest.current = { selectedId, handleSelect };
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const current = latest.current.selectedId;
      const list = await loadNotes(current);
      if (cancelled) return;
      setNotes(list);
      if (current !== latest.current.selectedId) return;
      const restoredId = useNoteDeleteStore.getState().lastRestoredNoteId;
      if (restoredId) {
        await latest.current.handleSelect(restoredId);
      } else if (!current || !list.some((note) => note.id === current)) {
        setSelectedId(list[0]?.id ?? null);
      }
    })().catch((e) => console.warn("workspace load failed", e));
    return () => {
      cancelled = true;
    };
  }, [loadNotes, noteRevision]);

  const handleDelete = useCallback(
    async (id: string) => {
      if (deletingRef.current || switchingRef.current) return;
      deletingRef.current = true;
      setDeletingId(id);
      try {
        if (id === selectedId) {
          await flushAutoSave();
        }

        const deleted = await deleteNoteWithUndo(repo, id);
        if (deleted) {
          const remaining = notes.filter((note) => note.id !== id);
          setNotes(remaining);
          setResults((prev) => prev?.filter((n) => n.id !== id) ?? null);
          if (selectedId === id) setSelectedId(remaining[0]?.id ?? null);
        }
      } catch (error) {
        if (id === selectedId) {
          console.warn("save before delete failed", error);
          showFeedback({
            message: "저장 중 오류가 발생해 노트를 삭제하지 못했습니다",
            tone: "error",
            durationMs: 3000,
          });
        }
      } finally {
        deletingRef.current = false;
        setDeletingId(null);
      }
    },
    [repo, selectedId, flushAutoSave, notes, setResults],
  );

  function createNote() {
    void switchNote(async () => {
      const id = await createBlankNote(repo);
      setSelectedId(id);
      setNotes(await loadNotes(id));
    }).catch(() => {
      setSaveErr("새 노트를 만들지 못했습니다. 저장 상태를 확인하고 다시 시도해 주세요.");
    });
  }

  async function handleImport() {
    // 가져오기가 현재 노트를 덮어쓸 수 있어, 먼저 저장하고 덮어썼으면 DB에서 다시 읽는다.
    try {
      await switchNote(async () => {});
    } catch {
      setSaveErr("저장하지 못해 가져오기를 중단했습니다. 다시 시도해 주세요.");
      return;
    }
    const { summary, message } = await runImport();
    if (summary && summary.imported > 0) {
      const openId = latest.current.selectedId;
      if (summary.overwrittenId && summary.overwrittenId === openId) draft.reload();
      setNotes(await loadNotes(openId));
      setImportRevision((r) => r + 1);
    }
    const acted = summary
      ? summary.imported > 0 || summary.skipped > 0
      : Boolean(message);
    if (acted) Alert.alert("가져오기", message);
  }

  const handleExport = useCallback(async () => {
    if (!selectedId) return;
    try {
      const fresh = await repo.findById(selectedId);
      if (!fresh) return;
      await exportNote({ ...fresh, ...snapshot() });
    } catch (e) {
      console.warn("export failed", e);
      setSaveErr("공유 실패");
    }
  }, [repo, selectedId, snapshot, setSaveErr]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId],
  );

  const breadcrumbMonth = activeNote ? monthLabel(activeNote.createdAt) : "";
  const breadcrumbDay = activeNote ? dayLabel(activeNote.createdAt) : "";
  const breadcrumbTitle = activeNote
    ? noteTitleOrFallback(activeNote)
    : selectedId ? title?.trim() || "제목 없는 노트" : "노트 선택";

  const citedRefs = useMemo(() => extractCitedRefs(body), [body]);

  return (
    // 세 pane이 각자 헤더를 그리므로 상태바·홈 인디케이터 여백은 여기서 한 번만 준다.
    // 폰은 AppHeader가 insets.top을 처리한다.
    <View
      className="flex-1 flex-row bg-bg"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      {leftOpen ? (
        <View className="w-pane-left">
          <NoteListSidebar
            list={search}
            revision={notes}
            selectedId={selectedId}
            onSelect={handleSelect}
            onDelete={(id) => void handleDelete(id)}
            onCreate={createNote}
            onImport={handleImport}
            onSettings={() => router.push("/settings")}
            onCollapse={() => setLeftOpen(false)}
          />
        </View>
      ) : (
        <PanelRail
          side="left"
          label="노트"
          glyph="≡"
          onExpand={() => setLeftOpen(true)}
        />
      )}

      <View className="flex-1">
        <View className="flex-row items-center justify-between px-5 py-3 border-b-hairline border-rule gap-3">
          <View className="flex-row items-center gap-1.5 flex-1">
            {!leftOpen && (
              <Pressable
                onPress={() => setLeftOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="노트 목록 펼치기"
                hitSlop={8}
                className={CRUMB_BTN}
              >
                <Text className={`${CRUMB_GLYPH} text-ink-2`}>≡</Text>
              </Pressable>
            )}
            {breadcrumbMonth ? (
              <>
                <Text className={CRUMB}>{breadcrumbMonth}</Text>
                <Text className={CRUMB_CHEV}>›</Text>
                <Text className={CRUMB}>{breadcrumbDay}</Text>
                <Text className={CRUMB_CHEV}>›</Text>
              </>
            ) : null}
            <Text
              className="text-label font-semibold flex-1 text-ink"
              numberOfLines={1}
            >
              {breadcrumbTitle}
            </Text>
          </View>
          <View className="flex-row gap-1">
            {selectedId && (
              <Pressable
                onPress={() =>
                  confirmNoteDelete(() => void handleDelete(selectedId))
                }
                disabled={deletingId !== null}
                accessibilityRole="button"
                accessibilityLabel="현재 노트 삭제"
                className="size-10 items-center justify-center rounded-8"
              >
                <Trash2 size={17} color={colors.errText} strokeWidth={1.8} />
              </Pressable>
            )}
            <Pressable
              onPress={handleExport}
              accessibilityRole="button"
              accessibilityLabel="노트 공유"
              hitSlop={8}
              className={CRUMB_BTN}
            >
              <Text className={`${CRUMB_GLYPH} text-ink-2`}>↑</Text>
            </Pressable>
            {!rightOpen && (
              <Pressable
                onPress={() => setRightOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="성경 보기 펼치기"
                hitSlop={8}
                className={CRUMB_BTN}
              >
                <Text className={`${CRUMB_GLYPH} text-accent`}>◧</Text>
              </Pressable>
            )}
          </View>
        </View>
        {saveErr && (
          <View className="px-5 py-2 bg-err-bg">
            <Text className="text-err-text">{saveErr}</Text>
          </View>
        )}
        {selectedId && draft.status === "missing" ? (
          <Text accessibilityRole="alert" className="p-4 text-err-text">노트를 불러오지 못했습니다.</Text>
        ) : selectedId && draft.status === "loading" ? (
          <EditorSkeleton withMeta />
        ) : selectedId ? (
          <NoteEditor
            key={selectedId}
            ref={editorRef}
            noteId={selectedId}
            body={body}
            onChangeBody={draft.setBody}
            header={
              <>
                <SermonMetaHeader
                  key={selectedId}
                  listPreacherNames={repo.listPreacherNames}
                  title={title}
                  sermonDate={sermonDate}
                  preacher={preacher}
                  location={location}
                  scripture={scripture}
                  onChangeTitle={draft.setTitle}
                  onChangeSermonDate={draft.setSermonDate}
                  onChangePreacher={draft.setPreacher}
                  onChangeLocation={draft.setLocation}
                  onChangeScripture={draft.setScripture}
                />
                <NoteLabels
                  key={`labels-${selectedId}`}
                  notebook={notebook}
                  tags={tags}
                  listNotebooks={repo.listNotebooks}
                  listTags={repo.listTags}
                  onChangeNotebook={draft.setNotebook}
                  onChangeTags={draft.setTags}
                />
              </>
            }
          />
        ) : (
          <View className="flex-1 items-center justify-center gap-4">
            <Text className="text-label text-ink-3">
              왼쪽에서 노트를 선택하거나 새 노트를 만드세요
            </Text>
            <Pressable
              onPress={createNote}
              accessibilityRole="button"
              accessibilityLabel="새 노트 만들기"
              className="px-5 py-3 rounded-full bg-ink"
            >
              <Text className="font-semibold text-label text-paper">새 노트</Text>
            </Pressable>
          </View>
        )}
      </View>

      {rightOpen ? (
        <View className="w-pane-right border-l-hairline border-rule">
          <BiblePanel
            citedRefs={citedRefs}
            onInsert={insertRef}
            notesRevision={draft.saveRevision + importRevision}
            onOpenNote={openNote}
            onCollapse={() => setRightOpen(false)}
          />
        </View>
      ) : (
        <PanelRail
          side="right"
          label="성경"
          glyph="✦"
          onExpand={() => setRightOpen(true)}
        />
      )}
    </View>
  );
}

// 브레드크럼 글리프(≡ ↑ ◧)는 아이콘 — 고정 크기. ⚠️ 28px 버튼은 44px 기준 미달(drift B22).
const CRUMB = "text-caption font-medium text-ink-3";
const CRUMB_CHEV = "text-[12px] text-ink-4";
const CRUMB_BTN = "size-7 items-center justify-center rounded-6";
const CRUMB_GLYPH = "text-[15px]";
