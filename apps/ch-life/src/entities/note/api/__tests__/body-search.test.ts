import Database from "better-sqlite3";
import * as fs from "node:fs";
import * as path from "node:path";
import type { DbAdapter } from "@/shared/lib";
import type { BlockNode } from "../../model/types";
import { makeSqliteNoteRepo, runNoteMigrations } from "../sqlite-note-repo";

// 본문 색인이 없던 번들의 DDL. 트리거가 `IF NOT EXISTS`라 이미 있는 것은 바꾸지 않는다.
const OLD_BUNDLE_SQL = `
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY, title TEXT, body_json TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  cited_refs TEXT NOT NULL DEFAULT '[]',
  sermon_date TEXT, preacher TEXT, location TEXT, scripture TEXT
);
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
CREATE TRIGGER IF NOT EXISTS notes_au AFTER UPDATE ON notes BEGIN
  UPDATE notes_fts SET title = COALESCE(new.title,''), cited_refs = new.cited_refs
  WHERE id = new.id;
END;`;

const p = (text: string): BlockNode => ({ type: "paragraph", text });

function open() {
  const db = new Database(":memory:");
  const writes: string[] = [];
  const adapter: DbAdapter = {
    execAsync: async (sql) => {
      db.exec(sql);
    },
    runAsync: async (sql, params = []) => {
      writes.push(sql);
      db.prepare(sql).run(...params);
    },
    getAllAsync: async <T,>(sql: string, params: unknown[] = []) =>
      db.prepare(sql).all(...params) as T[],
    getFirstAsync: async <T,>(sql: string, params: unknown[] = []) =>
      (db.prepare(sql).get(...params) as T | undefined) ?? null,
  };
  // 이전 번들이 노트를 쓰는 방식 — `notes`만 건드린다.
  const oldInsert = (id: string, bodyJson: string) =>
    db
      .prepare(
        `INSERT INTO notes(id,title,body_json,created_at,updated_at) VALUES (?,NULL,?,1,1)`,
      )
      .run(id, bodyJson);
  const repo = makeSqliteNoteRepo(adapter);
  const find = async (q: string) => (await repo.searchNotes(q)).map((n) => n.id);
  return { db, adapter, writes, repo, find, oldInsert };
}

async function fresh() {
  const ctx = open();
  await runNoteMigrations(ctx.adapter);
  return ctx;
}

describe("본문 검색", () => {
  beforeEach(() => jest.spyOn(console, "warn").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it("쓴 글은 블록 종류와 관계없이 찾고 강조 구분자는 단어를 가르지 않는다", async () => {
    const { repo, find } = await fresh();
    const id = await repo.create({
      title: "주일설교",
      body: [
        p(`${"가나다 ".repeat(20)}마흔자뒤`),
        { type: "heading", level: 1, text: "소제목" },
        { type: "bullet", text: "목록글" },
        { type: "todo", checked: false, text: "할일글" },
        { type: "blockquote", text: "일반인용글" },
        p("하나님의 **은**혜와 ++평강++ _기쁨_"),
      ],
      citedRefs: [],
    });
    for (const q of ["마흔자", "소제목", "목록", "할일", "일반인용", "은혜", "평강", "기쁨"]) {
      expect([q, await find(q)]).toEqual([q, [id]]);
    }
  });

  it("성경 인용의 절 본문은 색인하지 않고 참조로만 찾는다", async () => {
    const { repo, find } = await fresh();
    const id = await repo.create({
      title: null,
      body: [
        {
          type: "quote",
          ref: "창세기 1:1",
          verses: [{ book: "Gen", chapter: 1, verse: 1, text: "태초에 하나님이" }],
          status: "loaded",
        },
      ],
      citedRefs: ["창세기 1:1"],
    });
    expect(await find("태초에")).toEqual([]);
    expect(await find("창세기 1:1")).toEqual([id]);
  });

  it("수정·삭제·복원을 따라가고, 본문이 빠진 수정은 색인을 지우지 않는다", async () => {
    const { repo, find } = await fresh();
    const id = await repo.create({ title: null, body: [p("처음글")], citedRefs: [] });
    await repo.update(id, { title: "새 제목" });
    expect(await find("처음글")).toEqual([id]);
    await repo.update(id, { body: [p("바뀐글")] });
    expect(await find("처음글")).toEqual([]);
    expect(await find("바뀐글")).toEqual([id]);
    const deleted = await repo.delete(id);
    expect(await find("바뀐글")).toEqual([]);
    await repo.restore(deleted!);
    expect(await find("바뀐글")).toEqual([id]);
  });

  it("색인 쓰기가 실패해도 노트는 저장되고 다음 실행 때 채워진다", async () => {
    const { adapter, find } = await fresh();
    const failing = makeSqliteNoteRepo({
      ...adapter,
      runAsync: async (sql, params) => {
        if (sql.startsWith("UPDATE notes_fts")) throw new Error("disk");
        return adapter.runAsync(sql, params);
      },
    });
    const id = await failing.create({ title: null, body: [p("남은글")], citedRefs: [] });
    expect((await failing.findById(id))?.body).toEqual([p("남은글")]);
    expect(await find("남은글")).toEqual([]);
    await runNoteMigrations(adapter);
    expect(await find("남은글")).toEqual([id]);
  });

  it("일치한 자리 주변 글을 미리보기로 주고, 제목만 일치하면 null이다", async () => {
    const { repo } = await fresh();
    await repo.create({
      title: "주일설교",
      body: [p("앞말 ".repeat(30)), p("그때 **은혜**를 받았다"), p("뒷말 ".repeat(30))],
      citedRefs: [],
    });
    const [hit] = await repo.searchNotes("은혜");
    expect(hit?.excerpt).toContain("앞말 그때 은혜를 받았다 뒷말");
    expect(hit?.excerpt).toMatch(/^….*…$/);
    expect(hit?.excerpt?.length).toBeLessThan(80);
    expect((await repo.searchNotes("주일"))[0]?.excerpt).toBeNull();
  });

  it("미리보기는 단어 중간이 아니라 검색이 일치시킨 단어를 보여 준다", async () => {
    const { repo } = await fresh();
    await repo.create({
      title: null,
      body: [p(`큰은혜 ${"말 ".repeat(40)}은혜로운`)],
      citedRefs: [],
    });
    const [hit] = await repo.searchNotes("“은혜”");
    expect(hit?.excerpt).toMatch(/은혜로운$/);
    expect(hit?.excerpt).not.toContain("큰은혜");
  });

  it.each([
    ['"은혜"', 1], ["'은혜", 1], ["은혜*", 1], ["(은혜", 1], ["은혜 -", 1], ["-은혜", 1],
    ["은혜:", 1], ["^은혜", 1], ["{은혜}", 1], ["요3:16", 1], ["은혜 AND", 0], ["NOT", 0],
    ["body_text:은혜", 0], ["***", 0], ['"', 0], ["-", 0], ["()", 0],
  ])("질의 문법 글자를 넣어도 깨지지 않는다: %s", async (q, count) => {
    const { repo } = await fresh();
    await repo.create({ title: null, body: [p("은혜 받음")], citedRefs: ["요3:16"] });
    expect(await repo.searchNotes(q)).toHaveLength(count);
  });
});

describe("기존 노트 재색인", () => {
  beforeEach(() => jest.spyOn(console, "warn").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it("업그레이드하면 기존 노트가 검색되고 notes는 그대로이며, 다음 실행은 다시 쓰지 않는다", async () => {
    const { db, adapter, writes, find, oldInsert } = open();
    db.exec(OLD_BUNDLE_SQL);
    oldInsert("a", JSON.stringify([p("옛날글")]));
    oldInsert("blank", JSON.stringify([p("")]));
    oldInsert("broken", "{");
    const before = db.prepare("SELECT * FROM notes ORDER BY id").all();

    await runNoteMigrations(adapter);
    expect(await find("옛날글")).toEqual(["a"]);
    // 새 컬럼이 기본값으로 붙는 것 말고는 그대로다.
    expect(db.prepare("SELECT * FROM notes ORDER BY id").all()).toEqual(
      before.map((row) => ({ ...(row as object), notebook: null, tags: "[]" })),
    );

    writes.length = 0;
    await runNoteMigrations(adapter);
    expect(writes).toEqual([]);
    expect(await find("옛날글")).toEqual(["a"]);
  });

  it("이전 번들로 되돌린 동안 쓰고 고친 노트도 다시 올리면 색인이 맞는다", async () => {
    const { db, adapter, repo, find, oldInsert } = await fresh();
    const id = await repo.create({ title: null, body: [p("처음글")], citedRefs: [] });

    db.exec(OLD_BUNDLE_SQL);
    db.prepare("UPDATE notes SET body_json = ? WHERE id = ?").run(
      JSON.stringify([p("되돌린동안글")]),
      id,
    );
    oldInsert("new", JSON.stringify([p("새로쓴글")]));

    await runNoteMigrations(adapter);
    expect(await find("처음글")).toEqual([]);
    expect(await find("되돌린동안글")).toEqual([id]);
    expect(await find("새로쓴글")).toEqual(["new"]);
  });

  it("재색인이 중간에 실패해도 던지지 않고 되돌린 뒤 다음 실행에 끝낸다", async () => {
    const { db, adapter, find, oldInsert } = open();
    db.exec(OLD_BUNDLE_SQL);
    oldInsert("a", JSON.stringify([p("첫글")]));
    oldInsert("b", JSON.stringify([p("둘글")]));
    let n = 0;
    await runNoteMigrations({
      ...adapter,
      runAsync: async (sql, params) => {
        if (++n === 2) throw new Error("disk");
        return adapter.runAsync(sql, params);
      },
    });
    expect(db.inTransaction).toBe(false);
    expect(await find("첫글")).toEqual([]);
    await runNoteMigrations(adapter);
    expect(await find("첫글")).toEqual(["a"]);
    expect(await find("둘글")).toEqual(["b"]);
  });

  it("schema.sql과 NOTE_SCHEMA_SQL의 트리거가 같다", async () => {
    const triggers = (db: Database.Database) =>
      db.prepare("SELECT name, sql FROM sqlite_master WHERE type='trigger' ORDER BY name").all();
    const file = new Database(":memory:");
    file.exec(fs.readFileSync(path.resolve(__dirname, "../schema.sql"), "utf8"));
    expect(triggers((await fresh()).db)).toEqual(triggers(file));
  });
});
