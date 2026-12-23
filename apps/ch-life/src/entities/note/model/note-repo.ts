import { createContext, useContext } from "react";
import type { BlockNode, CitationVerse, Note } from "./types";

export type NoteInput = {
  id?: string;
  title?: string | null;
  body: BlockNode[];
  citedRefs: string[];
  sermonDate?: string | null;
  preacher?: string | null;
  location?: string | null;
  scripture?: string | null;
  notebook?: string | null;
  tags?: string[];
};

/** read-then-merge 패치: `null`은 비움, `undefined`는 유지(RULE-NOTE-005). */
export type NotePatch = {
  title?: string | null;
  body?: BlockNode[];
  citedRefs?: string[];
  sermonDate?: string | null;
  preacher?: string | null;
  location?: string | null;
  scripture?: string | null;
  notebook?: string | null;
  tags?: string[];
};

/** 말씀 지도처럼 본문을 읽지 않는 조회용 투영. 본문(body)은 싣지 않는다. */
export type NoteRefSummary = {
  id: string;
  title: string | null;
  scripture: string | null;
  citedRefs: string[];
  createdAt: number;
};

export type NoteSort = "createdAt" | "updatedAt";
export type NoteListOptions = {
  sortBy?: NoteSort;
  preacher?: string;
  notebook?: string;
  tag?: string;
};
export type PreacherCount = { name: string; count: number };
/** 노트북·태그 이름과 그 이름이 붙은 노트 수. */
export type LabelCount = { name: string; count: number };

/** 검색 결과 한 건. `excerpt`는 본문이 일치했을 때 그 주변 글, 아니면 `null`. */
export type NoteSearchHit = Note & { excerpt: string | null };

/**
 * 노트 저장소 인터페이스(CONTRACT-NOTE-REPO). 구현은 `api/`의 SQLite 어댑터이고,
 * 사용처는 Composition Root(`app/_layout.tsx`)가 `NoteRepoProvider`로 넘긴 것만 쓴다.
 */
export type NoteRepo = {
  create(input: NoteInput): Promise<string>;
  update(id: string, patch: NotePatch): Promise<void>;
  findById(id: string): Promise<Note | null>;
  listRecent(opts: NoteListOptions & { limit: number }): Promise<Note[]>;
  /** 전체 노트에서 공백을 정리한 고유 설교자 이름을 최근 작성순으로 반환한다. */
  listPreacherNames(): Promise<string[]>;
  listCitingNotes(
    target: Pick<CitationVerse, "book" | "chapter" | "verse">,
  ): Promise<Pick<Note, "id" | "title" | "createdAt">[]>;
  delete(id: string): Promise<Note | null>;
  restore(note: Note): Promise<void>;
  listPreacherCounts(): Promise<PreacherCount[]>;
  /** 최근 작성한 노트의 이름부터. */
  listNotebooks(): Promise<LabelCount[]>;
  listTags(): Promise<LabelCount[]>;
  searchNotes(query: string, options?: NoteListOptions): Promise<NoteSearchHit[]>;
  /** 저장된 **모든** 노트의 설교 본문·인용 요약. 200건 상한 없음, 최신순. */
  listRefSummaries(): Promise<NoteRefSummary[]>;
};

const NoteRepoContext = createContext<NoteRepo | null>(null);

export const NoteRepoProvider = NoteRepoContext.Provider;

export function useNoteRepo(): NoteRepo {
  const repo = useContext(NoteRepoContext);
  if (!repo) {
    throw new Error("NoteRepoProvider is missing above this component.");
  }
  return repo;
}
