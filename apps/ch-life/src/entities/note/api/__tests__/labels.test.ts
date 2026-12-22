import Database from "better-sqlite3";
import type { DbAdapter } from "@/shared/lib";
import { parseRef } from "@/entities/scripture";
import { markdownToNote } from "../markdown-parse";
import { noteToMarkdown } from "../markdown-serialize";
import { makeSqliteNoteRepo, runNoteMigrations } from "../sqlite-note-repo";

function open() {
  const db = new Database(":memory:");
  const adapter: DbAdapter = {
    execAsync: async (sql) => {
      db.exec(sql);
    },
    runAsync: async (sql, params = []) => {
      db.prepare(sql).run(...params);
    },
    getAllAsync: async <T,>(sql: string, params: unknown[] = []) =>
      db.prepare(sql).all(...params) as T[],
    getFirstAsync: async <T,>(sql: string, params: unknown[] = []) =>
      (db.prepare(sql).get(...params) as T | undefined) ?? null,
  };
  return { db, adapter, repo: makeSqliteNoteRepo(adapter) };
}

async function setup() {
  const ctx = open();
  await runNoteMigrations(ctx.adapter);
  return ctx;
}

const input = (title: string) => ({
  title,
  body: [{ type: "paragraph" as const, text: "은혜" }],
  citedRefs: [],
});

describe("노트북·태그", () => {
  it("컬럼이 없던 DB를 두 번 마이그레이션해도 기존 노트가 그대로다", async () => {
    const { db, adapter, repo } = open();
    db.exec(`CREATE TABLE notes (id TEXT PRIMARY KEY, title TEXT, body_json TEXT NOT NULL,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
      cited_refs TEXT NOT NULL DEFAULT '[]')`);
    db.prepare("INSERT INTO notes VALUES ('old','옛 노트','[]',1,2,'[]')").run();
    await runNoteMigrations(adapter);
    await runNoteMigrations(adapter);
    expect(await repo.findById("old")).toMatchObject({
      title: "옛 노트",
      updatedAt: 2,
      notebook: null,
      tags: [],
    });
  });

  it("이름을 정리해 저장하고, 생략하면 유지하며 null·[]로 비운다", async () => {
    const { repo } = await setup();
    const id = await repo.create({
      ...input("a"),
      notebook: "  주일   설교 ",
      tags: ["감사", " 감사 ", "", "기도"],
    });
    await repo.update(id, { title: "b" });
    expect(await repo.findById(id)).toMatchObject({
      notebook: "주일 설교",
      tags: ["감사", "기도"],
    });
    await repo.update(id, { notebook: null, tags: [] });
    expect(await repo.findById(id)).toMatchObject({ notebook: null, tags: [] });
  });

  it("삭제를 되돌리면 분류도 돌아온다", async () => {
    const { repo } = await setup();
    const id = await repo.create({ ...input("a"), notebook: "새벽", tags: ["감사"] });
    const deleted = await repo.delete(id);
    await repo.restore(deleted!);
    expect(await repo.findById(id)).toEqual(deleted);
  });

  it("목록·검색을 노트북·태그·설교자로 함께 거르고 정렬한다", async () => {
    const { db, repo } = await setup();
    const a = await repo.create({ ...input("a"), preacher: "김", notebook: "주일", tags: ["감사"] });
    const b = await repo.create({ ...input("b"), preacher: "이", notebook: "주일", tags: ["감사절"] });
    const c = await repo.create({ ...input("c"), preacher: "김", tags: ["감사", "기도"] });
    const at = db.prepare("UPDATE notes SET created_at = ?, updated_at = ? WHERE id = ?");
    at.run(1, 30, a);
    at.run(2, 20, b);
    at.run(3, 10, c);
    const ids = (rows: { id: string }[]) => rows.map((n) => n.id);

    expect(ids(await repo.listRecent({ limit: 10, notebook: "주일" }))).toEqual([b, a]);
    expect(ids(await repo.listRecent({ limit: 10, tag: "감사", sortBy: "updatedAt" }))).toEqual([a, c]);
    expect(ids(await repo.searchNotes("은혜", { tag: "감사", preacher: "김", notebook: "주일" }))).toEqual([a]);
    expect(await repo.listNotebooks()).toEqual([{ name: "주일", count: 2 }]);
    expect(await repo.listTags()).toEqual([
      { name: "감사", count: 2 },
      { name: "기도", count: 1 },
      { name: "감사절", count: 1 },
    ]);
  });

  it("이전 번들의 저장은 분류를 지우지 않고, 그 번들이 만든 노트도 읽힌다", async () => {
    const { db, adapter, repo } = await setup();
    const id = await repo.create({ ...input("a"), notebook: "주일", tags: ["감사"] });
    // 이전 번들이 실행하는 SQL 그대로 — 새 컬럼을 모른다.
    db.prepare(
      `UPDATE notes SET title=?, body_json=?, cited_refs=?, sermon_date=?, preacher=?, location=?, scripture=?, updated_at=?
       WHERE id=?`,
    ).run("옛 번들", "[]", "[]", null, null, null, null, 5, id);
    db.prepare(
      `INSERT INTO notes(id, title, body_json, created_at, updated_at, cited_refs, sermon_date, preacher, location, scripture)
       VALUES ('old', NULL, '[]', 1, 1, '[]', NULL, NULL, NULL, NULL)`,
    ).run();
    await runNoteMigrations(adapter);
    expect(await repo.findById(id)).toMatchObject({ notebook: "주일", tags: ["감사"] });
    expect(await repo.findById("old")).toMatchObject({ notebook: null, tags: [] });
  });

  it("마크다운에 실어 왕복하고, 분류가 없거나 손으로 쓴 파일도 읽는다", async () => {
    const { repo } = await setup();
    const id = await repo.create({ ...input("a"), notebook: "주일: 오전", tags: ["감사", "2026"] });
    const md = noteToMarkdown((await repo.findById(id))!);
    const parse = (text: string) => markdownToNote(text, { resolveRef: parseRef })!;
    expect(parse(md)).toMatchObject({ notebook: "주일: 오전", tags: ["감사", "2026"] });
    expect(parse("---\ntitle: 옛 파일\n---\n\n본문")).toMatchObject({ notebook: null, tags: [] });
    expect(parse("---\nnotebook: 2026\ntags: 감사\n---\n\n본문")).toMatchObject({
      notebook: "2026",
      tags: ["감사"],
    });
  });
});
