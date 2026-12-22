import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { NoteRepo, NoteSearchHit } from "@/entities/note";

const DEBOUNCE_MS = 200;

/**
 * 폰 목록과 태블릿 사이드바가 함께 쓰는 FTS 검색(RULE-SEARCH-001). 비어 있으면
 * `null`(검색 중 아님), 검색 중이면 결과 배열. `revision`(화면이 든 노트 목록)의
 * 참조가 바뀌면 — 저장·삭제·복원·가져오기 — 같은 질의를 다시 돈다.
 */
export function useNoteSearch(
  repo: NoteRepo,
  query: string,
  revision: unknown,
): {
  results: NoteSearchHit[] | null;
  /** 목록에서 지운 노트를 검색 결과에서도 빼는 데 쓴다. */
  setResults: Dispatch<SetStateAction<NoteSearchHit[] | null>>;
} {
  const [results, setResults] = useState<NoteSearchHit[] | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults(null);
      return;
    }
    // 늦게 도착한 앞 질의의 결과가 지금 결과를 덮지 않게 한다.
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const hits = await repo.searchNotes(q);
        if (!cancelled) setResults(hits);
      } catch (e) {
        console.warn("search failed", e);
        if (!cancelled) setResults([]);
      }
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [repo, query, revision]);

  return { results, setResults };
}
