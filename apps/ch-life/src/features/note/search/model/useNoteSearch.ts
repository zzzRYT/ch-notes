import { useEffect, useMemo, useState } from "react";
import {
  groupNotesByDay,
  type Note,
  type NoteListOptions,
  type NoteRepo,
  type NoteSearchHit,
} from "@/entities/note";

const DEBOUNCE_MS = 200;
type ListItem = Note & Partial<Pick<NoteSearchHit, "excerpt">>;

export function useNoteSearch(repo: NoteRepo, notes: readonly Note[]) {
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<NoteListOptions>({});
  const [results, setResults] = useState<ListItem[] | null>(null);
  const { sortBy = "createdAt", preacher, notebook, tag } = options;
  const q = query.trim();

  // notes가 바뀌면 저장·삭제·복원·가져오기 뒤의 전체 DB에서 다시 찾는다.
  useEffect(() => {
    if (!q && !preacher && !notebook && !tag && sortBy === "createdAt") {
      setResults(null);
      return;
    }
    let cancelled = false;
    async function load() {
      try {
        const rows = q
          ? await repo.searchNotes(q, options)
          : await repo.listRecent({ ...options, limit: 200 });
        if (!cancelled) setResults(rows);
      } catch (e) {
        console.warn("search failed", e);
        if (!cancelled) setResults([]);
      }
    }
    const timer = q ? setTimeout(load, DEBOUNCE_MS) : undefined;
    if (!q) void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [repo, q, notes, options, preacher, notebook, tag, sortBy]);

  // 태블릿의 편집용 캐시에는 200건 밖의 현재 노트가 하나 더 있을 수 있다.
  const data = useMemo(() => results ?? notes.slice(0, 200), [results, notes]);
  return {
    query, setQuery, options, setOptions, sortBy, setResults,
    isFiltered: Boolean(q || preacher || notebook || tag),
    count: data.length,
    groups: useMemo(() => groupNotesByDay<ListItem>(data, sortBy), [data, sortBy]),
  };
}
