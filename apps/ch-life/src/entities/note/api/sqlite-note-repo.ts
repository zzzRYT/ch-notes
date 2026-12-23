import type { DbAdapter } from "@/shared/lib";
import type { BlockNode, Note } from "../model/types";
import type {
  NoteInput,
  NoteListOptions,
  NotePatch,
  NoteRefSummary,
  NoteRepo,
  NoteSearchHit,
} from "../model/note-repo";
import { withCitationEdition } from "../model/citation";
import { normalizeLabel, normalizeTags } from "../model/labels";
import { makeId } from "../lib/make-id";
import { bodyExcerpt, noteBodyText } from "../lib/body-text";
import { addMissingNoteColumns, reindexNoteBodies } from "./migrate";

// ⚠️ 같은 DDL이 `schema.sql`(테스트가 읽음)에도 있다. 함께 고친다(ADR-0006).
export const NOTE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS notes (
  id          TEXT PRIMARY KEY,
  title       TEXT,
  body_json   TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  cited_refs  TEXT NOT NULL DEFAULT '[]',
  sermon_date TEXT,
  preacher    TEXT,
  location    TEXT,
  scripture   TEXT,
  notebook    TEXT,
  tags        TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes(created_at DESC);
DROP INDEX IF EXISTS idx_notes_updated_at;
CREATE INDEX IF NOT EXISTS idx_notes_title ON notes(title);
CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
  id UNINDEXED, title, body_text, cited_refs, tokenize='unicode61'
);
CREATE TRIGGER IF NOT EXISTS notes_ai AFTER INSERT ON notes BEGIN
  INSERT INTO notes_fts(id, title, body_text, cited_refs)
  VALUES (new.id, COALESCE(new.title,''), '', new.cited_refs);
END;
CREATE TRIGGER IF NOT EXISTS notes_ad AFTER DELETE ON notes BEGIN
  DELETE FROM notes_fts WHERE id = old.id;
END;
-- body_text = '' 는 "아직 색인 안 됨" 표시다. 평문은 앱이 채우고, 본문이 바뀌면
-- 여기서 비운다. 트리거는 DB에 남으므로 이전 번들이 고친 노트도 다음 실행 때 재색인된다.
DROP TRIGGER IF EXISTS notes_au;
CREATE TRIGGER notes_au AFTER UPDATE ON notes BEGIN
  UPDATE notes_fts SET title = COALESCE(new.title,''), cited_refs = new.cited_refs,
    body_text = CASE WHEN new.body_json = old.body_json THEN body_text ELSE '' END
  WHERE id = new.id;
END;
`;

/** notes 스키마 생성 + 누락 컬럼 보강 + 빈 본문 색인 채우기. 매 실행 멱등(ADR-0005). */
export async function runNoteMigrations(db: DbAdapter): Promise<void> {
  await db.execAsync(NOTE_SCHEMA_SQL);
  await addMissingNoteColumns(db);
  await reindexNoteBodies(db);
}

type Row = {
  id: string;
  title: string | null;
  body_json: string;
  created_at: number;
  updated_at: number;
  cited_refs: string;
  sermon_date: string | null;
  preacher: string | null;
  location: string | null;
  scripture: string | null;
  notebook: string | null;
  tags: string;
};

function rowToNote(r: Row): Note {
  return {
    id: r.id,
    title: r.title,
    // editionId가 없던 시절의 인용을 현재 규칙으로 읽는다(ADR-0024 전환 규칙).
    body: withCitationEdition(JSON.parse(r.body_json) as BlockNode[]),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    citedRefs: JSON.parse(r.cited_refs) as string[],
    sermonDate: r.sermon_date,
    preacher: r.preacher,
    location: r.location,
    scripture: r.scripture,
    notebook: r.notebook,
    tags: JSON.parse(r.tags) as string[],
  };
}

const toNotebook = (name: string | null | undefined): string | null =>
  normalizeLabel(name ?? "") || null;
const toTagsJson = (tags: readonly string[]): string =>
  JSON.stringify(normalizeTags(tags));

/** 검색어를 띄어쓰기로 나누고 앞뒤 문장부호를 뗀다. 부호뿐인 조각은 버린다. */
function searchTerms(query: string): string[] {
  return query
    .replace(/"/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter(Boolean);
}

/**
 * FTS5 질의. 단어마다 따옴표로 감싸 `:` `-` `(` `AND` 같은 질의 문법을 글자로만
 * 읽게 하고(RULE-SEARCH-003), `*`는 마지막 단어에만 붙인다(RULE-SEARCH-002).
 */
function toFtsQuery(terms: readonly string[]): string {
  return `${terms.map((t) => `"${t}"`).join(" ")}*`;
}

export function makeSqliteNoteRepo(db: DbAdapter): NoteRepo {
  const findById = async (id: string): Promise<Note | null> => {
    const row = await db.getFirstAsync<Row>(
      `SELECT * FROM notes WHERE id = ?`,
      [id],
    );
    return row ? rowToNote(row) : null;
  };

  // 노트는 이미 저장됐으므로 색인 실패로 저장을 실패시키지 않는다 — body_text가
  // ''로 남아 다음 실행 때 채워진다. 그새 본문이 또 바뀌었으면 낡은 글을 쓰지 않는다.
  const indexBody = async (id: string, body: BlockNode[]): Promise<void> => {
    try {
      await db.runAsync(
        `UPDATE notes_fts SET body_text = ?
         WHERE id = ? AND EXISTS (SELECT 1 FROM notes WHERE id = ? AND body_json = ?)`,
        [noteBodyText(body), id, id, JSON.stringify(body)],
      );
    } catch (e) {
      console.warn("note body index failed", e);
    }
  };

  // 저장된 이름은 그대로 두고, 같은 이름의 원문 표기를 묶어 SQL에서 비교한다.
  const preacherGroups = async () => {
    const rows = await db.getAllAsync<{ preacher: string; count: number }>(
      `SELECT preacher, COUNT(*) AS count FROM notes WHERE preacher IS NOT NULL
       GROUP BY preacher ORDER BY MAX(created_at) DESC, preacher`,
    );
    const groups = new Map<string, { count: number; variants: string[] }>();
    for (const { preacher, count } of rows) {
      const name = preacher.trim().replace(/\s+/g, " ");
      if (!name) continue;
      const group = groups.get(name) ?? { count: 0, variants: [] };
      group.count += count;
      group.variants.push(preacher);
      groups.set(name, group);
    }
    return groups;
  };

  const listRows = async (
    { sortBy, preacher, notebook, tag }: NoteListOptions,
    limit: number,
    terms?: string[],
  ): Promise<Row[]> => {
    const conditions: string[] = [];
    const params: string[] = [];
    if (terms) {
      conditions.push("notes_fts MATCH ?");
      params.push(toFtsQuery(terms));
    }
    if (preacher) {
      const group = (await preacherGroups()).get(preacher);
      if (!group) return [];
      conditions.push(`n.preacher IN (${group.variants.map(() => "?").join(",")})`);
      params.push(...group.variants);
    }
    if (notebook) {
      conditions.push("n.notebook = ?");
      params.push(notebook);
    }
    if (tag) {
      conditions.push("EXISTS (SELECT 1 FROM json_each(n.tags) WHERE value = ?)");
      params.push(tag);
    }
    const order = sortBy === "updatedAt" ? "n.updated_at" : "n.created_at";
    return db.getAllAsync<Row>(
      `SELECT n.* FROM notes n
       ${terms ? "JOIN notes_fts f ON f.id = n.id" : ""}
       ${conditions.length ? "WHERE " + conditions.join(" AND ") : ""}
       ORDER BY ${order} DESC, n.rowid DESC LIMIT ?`,
      [...params, limit],
    );
  };

  return {
    async create(input: NoteInput): Promise<string> {
      const id = input.id ?? makeId();
      const now = Date.now();
      await db.runAsync(
        `INSERT INTO notes(id, title, body_json, created_at, updated_at, cited_refs, sermon_date, preacher, location, scripture, notebook, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.title ?? null,
          JSON.stringify(input.body),
          now,
          now,
          JSON.stringify(input.citedRefs),
          input.sermonDate ?? null,
          input.preacher ?? null,
          input.location ?? null,
          input.scripture ?? null,
          toNotebook(input.notebook),
          toTagsJson(input.tags ?? []),
        ],
      );
      await indexBody(id, input.body);
      return id;
    },

    async update(id: string, patch: NotePatch): Promise<void> {
      const current = await db.getFirstAsync<Row>(
        `SELECT * FROM notes WHERE id = ?`,
        [id],
      );
      if (!current) throw new Error(`note not found: ${id}`);
      const next: Row = {
        ...current,
        title: patch.title !== undefined ? patch.title : current.title,
        body_json: patch.body
          ? JSON.stringify(patch.body)
          : current.body_json,
        cited_refs: patch.citedRefs
          ? JSON.stringify(patch.citedRefs)
          : current.cited_refs,
        sermon_date: patch.sermonDate !== undefined ? patch.sermonDate : current.sermon_date,
        preacher: patch.preacher !== undefined ? patch.preacher : current.preacher,
        location: patch.location !== undefined ? patch.location : current.location,
        scripture: patch.scripture !== undefined ? patch.scripture : current.scripture,
        notebook: patch.notebook !== undefined ? toNotebook(patch.notebook) : current.notebook,
        tags: patch.tags ? toTagsJson(patch.tags) : current.tags,
        updated_at: Date.now(),
      };
      await db.runAsync(
        `UPDATE notes SET title=?, body_json=?, cited_refs=?, sermon_date=?, preacher=?, location=?, scripture=?, notebook=?, tags=?, updated_at=?
         WHERE id=?`,
        [next.title, next.body_json, next.cited_refs, next.sermon_date, next.preacher, next.location, next.scripture, next.notebook, next.tags, next.updated_at, id],
      );
      if (patch.body) await indexBody(id, patch.body);
    },

    findById,

    async listRecent(opts): Promise<Note[]> {
      const rows = await listRows(opts, opts.limit);
      return rows.map(rowToNote);
    },

    async listPreacherNames(): Promise<string[]> {
      return [...(await preacherGroups()).keys()];
    },

    async listCitingNotes({ book, chapter, verse }) {
      // EXISTS는 같은 절을 여러 번 인용해도 노트 한 행만 돌려준다.
      return db.getAllAsync<Pick<Note, "id" | "title" | "createdAt">>(
        `SELECT id, title, created_at AS createdAt FROM notes
         WHERE EXISTS (
           SELECT 1 FROM json_each(notes.body_json) AS block,
                         json_each(block.value, '$.verses') AS v
           WHERE json_extract(block.value, '$.type') = 'quote'
             AND json_extract(v.value, '$.book') = ?
             AND json_extract(v.value, '$.chapter') = ?
             AND json_extract(v.value, '$.verse') = ?
         )
         ORDER BY created_at DESC, id`,
        [book, chapter, verse],
      );
    },

    async delete(id: string): Promise<Note | null> {
      const note = await findById(id);
      if (!note) return null;
      await db.runAsync(`DELETE FROM notes WHERE id = ?`, [id]);
      return note;
    },

    async restore(note: Note): Promise<void> {
      await db.runAsync(
        `INSERT INTO notes(id, title, body_json, created_at, updated_at, cited_refs, sermon_date, preacher, location, scripture, notebook, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          note.id,
          note.title,
          JSON.stringify(note.body),
          note.createdAt,
          note.updatedAt,
          JSON.stringify(note.citedRefs),
          note.sermonDate,
          note.preacher,
          note.location,
          note.scripture,
          note.notebook,
          JSON.stringify(note.tags),
        ],
      );
      await indexBody(note.id, note.body);
    },

    async listRefSummaries(): Promise<NoteRefSummary[]> {
      const rows = await db.getAllAsync<
        Pick<Row, "id" | "title" | "scripture" | "cited_refs" | "created_at">
      >(
        `SELECT id, title, scripture, cited_refs, created_at FROM notes ORDER BY created_at DESC`,
      );
      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        scripture: r.scripture,
        citedRefs: JSON.parse(r.cited_refs) as string[],
        createdAt: r.created_at,
      }));
    },

    async listPreacherCounts() {
      return Array.from(await preacherGroups(), ([name, { count }]) => ({ name, count }));
    },

    async listNotebooks() {
      return db.getAllAsync<{ name: string; count: number }>(
        `SELECT notebook AS name, COUNT(*) AS count FROM notes WHERE notebook IS NOT NULL
         GROUP BY notebook ORDER BY MAX(created_at) DESC, notebook`,
      );
    },

    async listTags() {
      return db.getAllAsync<{ name: string; count: number }>(
        `SELECT t.value AS name, COUNT(*) AS count FROM notes, json_each(notes.tags) AS t
         GROUP BY t.value ORDER BY MAX(notes.created_at) DESC, t.value`,
      );
    },

    async searchNotes(query, options = {}): Promise<NoteSearchHit[]> {
      const terms = searchTerms(query);
      if (terms.length === 0) return [];
      const rows = await listRows(options, 200, terms);
      return rows.map((r) => {
        const note = rowToNote(r);
        return { ...note, excerpt: bodyExcerpt(note.body, terms) };
      });
    },
  };
}
