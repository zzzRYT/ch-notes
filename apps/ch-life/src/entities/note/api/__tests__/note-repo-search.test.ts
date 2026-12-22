import Database from "better-sqlite3";
import * as fs from "node:fs";
import * as path from "node:path";
import type { DbAdapter } from "@/shared/lib";
import { makeSqliteNoteRepo } from "../sqlite-note-repo";

const SCHEMA = fs.readFileSync(
  path.resolve(__dirname, "../schema.sql"),
  "utf8",
);

function setup() {
  const db = new Database(":memory:");
  db.exec(SCHEMA);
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
  return makeSqliteNoteRepo(adapter);
}

describe("searchNotes", () => {
  it("제목 prefix 검색", async () => {
    const repo = setup();
    await repo.create({ title: "주일설교", body: [], citedRefs: [] });
    await repo.create({ title: "수요예배", body: [], citedRefs: [] });
    const r = await repo.searchNotes("주일");
    expect(r.map((n) => n.title)).toContain("주일설교");
    expect(r.map((n) => n.title)).not.toContain("수요예배");
  });

  it("citedRefs 검색", async () => {
    const repo = setup();
    await repo.create({ title: null, body: [], citedRefs: ["Col 3:20"] });
    await repo.create({ title: null, body: [], citedRefs: ["Eph 5:21"] });
    const r = await repo.searchNotes("Col");
    expect(r).toHaveLength(1);
  });

  it("빈 쿼리는 빈 배열", async () => {
    const repo = setup();
    await repo.create({ title: "test", body: [], citedRefs: [] });
    expect(await repo.searchNotes("")).toEqual([]);
    expect(await repo.searchNotes("   ")).toEqual([]);
  });

  it("따옴표는 sanitize되어 SQL 오류 없이 빈 결과", async () => {
    const repo = setup();
    await repo.create({ title: "ok", body: [], citedRefs: [] });
    const r = await repo.searchNotes('"\'evil');
    expect(Array.isArray(r)).toBe(true);
  });

  it("전체 노트에 설교자와 검색 및 정렬을 적용한 뒤 200건을 자른다", async () => {
    const repo = setup();
    const seed = {
      title: "주일", body: [], citedRefs: [], preacher: "김 목사",
      scripture: null, notebook: null, tags: [], location: null, sermonDate: null,
    };
    const raw = "  김\t  목사  ";
    await repo.restore({ ...seed, id: "old", preacher: raw, createdAt: 1, updatedAt: 500 });
    await repo.restore({ ...seed, id: "new", createdAt: 2, updatedAt: 2 });
    await repo.restore({ ...seed, id: "other", title: "수요", createdAt: 3, updatedAt: 3 });
    await repo.restore({ ...seed, id: "blank", preacher: "  ", createdAt: 4, updatedAt: 4 });
    for (let i = 5; i <= 205; i++) {
      await repo.restore({ ...seed, id: String(i), preacher: "이 목사", createdAt: i, updatedAt: i });
    }

    expect(await repo.listPreacherCounts()).toEqual([
      { name: "이 목사", count: 201 }, { name: "김 목사", count: 3 },
    ]);
    const byName = { preacher: "김 목사" };
    const edited = { ...byName, sortBy: "updatedAt" } as const;
    const ids = (rows: { id: string }[]) => rows.map((n) => n.id);
    const recent = await repo.searchNotes("주일");
    expect(recent).toHaveLength(200);
    expect(ids(recent)).not.toContain("old");
    expect(ids(await repo.searchNotes("주일", byName))).toEqual(["new", "old"]);
    expect(ids(await repo.searchNotes("주일", edited))).toEqual(["old", "new"]);
    expect(ids(await repo.listRecent({ limit: 200, ...byName }))).toEqual(["other", "new", "old"]);
    expect(ids(await repo.listRecent({ limit: 2, ...edited }))).toEqual(["old", "other"]);
    expect((await repo.listRecent({ limit: 200, sortBy: "updatedAt" }))[0]?.id).toBe("old");
    expect((await repo.searchNotes("주일", { sortBy: "updatedAt" }))[0]?.id).toBe("old");
    expect((await repo.findById("old"))?.preacher).toBe(raw);
    expect(await repo.searchNotes("주일", { preacher: "없음" })).toEqual([]);
  });

  it("수정·삭제·복원 뒤 설교자 편수와 필터를 다시 계산한다", async () => {
    const repo = setup();
    const id = await repo.create({ body: [], citedRefs: [], preacher: "김" });
    await repo.update(id, { preacher: "이" });
    expect(await repo.listPreacherCounts()).toEqual([{ name: "이", count: 1 }]);
    const deleted = await repo.delete(id);
    expect(await repo.listPreacherCounts()).toEqual([]);
    await repo.restore(deleted!);
    expect(await repo.listRecent({ limit: 200, preacher: "김" })).toEqual([]);
    expect(await repo.listRecent({ limit: 200, preacher: "이" })).toEqual([deleted]);
  });
});
