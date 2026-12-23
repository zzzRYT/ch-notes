import type { DbAdapter } from "@/shared/lib";
import type { BlockNode } from "../model/types";
import { noteBodyText } from "../lib/body-text";

type MigrateDb = {
  execAsync: (sql: string) => Promise<unknown>;
  getAllAsync: <T>(sql: string, params?: unknown[]) => Promise<T[]>;
};

export const ADDED_NOTE_COLUMNS: ReadonlyArray<{ name: string; ddl: string }> = [
  { name: "sermon_date", ddl: "ALTER TABLE notes ADD COLUMN sermon_date TEXT" },
  { name: "preacher", ddl: "ALTER TABLE notes ADD COLUMN preacher TEXT" },
  { name: "location", ddl: "ALTER TABLE notes ADD COLUMN location TEXT" },
  { name: "scripture", ddl: "ALTER TABLE notes ADD COLUMN scripture TEXT" },
  { name: "notebook", ddl: "ALTER TABLE notes ADD COLUMN notebook TEXT" },
  { name: "tags", ddl: "ALTER TABLE notes ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'" },
];

// notes 테이블에 누락된 메타 컬럼만 골라 추가한다. 매 실행 멱등.
export async function addMissingNoteColumns(db: MigrateDb): Promise<void> {
  const cols = await db.getAllAsync<{ name: string }>("PRAGMA table_info(notes)");
  const have = new Set(cols.map((c) => c.name));
  for (const col of ADDED_NOTE_COLUMNS) {
    if (!have.has(col.name)) await db.execAsync(col.ddl);
  }
}

/**
 * 본문 색인이 빈 노트만 골라 채운다(RULE-SEARCH-008). 업그레이드 직후엔 기존 노트
 * 전부, 그 뒤로는 이전 번들이 쓴 노트와 글이 없는 노트만 걸리고, 채울 글이 없으면
 * 쓰지 않는다. 읽고 고치는 것은 `notes_fts`뿐이며 실패해도 앱은 열려야 하므로 던지지 않는다.
 *
 * 트랜잭션을 직접 여닫으므로 다른 질의가 끼어들 수 없는 마이그레이션 안에서만 부른다.
 */
export async function reindexNoteBodies(db: DbAdapter): Promise<void> {
  try {
    const rows = await db.getAllAsync<{ rowid: number; body_json: string }>(
      `SELECT f.rowid AS rowid, n.body_json AS body_json
       FROM notes_fts f JOIN notes n ON n.id = f.id
       WHERE f.body_text = ''`,
    );
    const pending: [string, number][] = [];
    for (const row of rows) {
      try {
        const text = noteBodyText(JSON.parse(row.body_json) as BlockNode[]);
        if (text) pending.push([text, row.rowid]);
      } catch (e) {
        // 읽지 못하는 본문 하나가 나머지 노트의 색인을 막지 않게 한다.
        console.warn("note body unreadable, skipped indexing", e);
      }
    }
    if (pending.length === 0) return;
    await db.execAsync("BEGIN");
    try {
      for (const params of pending) {
        await db.runAsync(
          `UPDATE notes_fts SET body_text = ? WHERE rowid = ?`,
          params,
        );
      }
      await db.execAsync("COMMIT");
    } catch (e) {
      await db.execAsync("ROLLBACK");
      throw e;
    }
  } catch (e) {
    console.warn("note body reindex failed", e);
  }
}
