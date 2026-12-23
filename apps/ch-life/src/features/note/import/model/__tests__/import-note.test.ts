import Database from "better-sqlite3";
import { makeSqliteNoteRepo, runNoteMigrations } from "@/entities/note";
import type { DbAdapter } from "@/shared/lib";
import { pickAndImport } from "../import-note";

let mockFile = "";
jest.mock("expo-document-picker", () => ({
  getDocumentAsync: async () => ({ canceled: false, assets: [{ uri: "file://n.md" }] }),
}));
jest.mock("expo-file-system/legacy", () => ({
  EncodingType: { UTF8: "utf8" },
  readAsStringAsync: async () => mockFile,
}));

const md = (text: string) => `---\nid: SHARED1\ntitle: 나눔\npreacher: 김   목사\nschemaVersion: 1\n---\n\n${text}\n`;

test("가져온 본문은 신규·덮어쓰기·새 노트 어느 쪽이든 검색된다", async () => {
  const db = new Database(":memory:");
  const adapter: DbAdapter = {
    execAsync: async (sql) => {
      db.exec(sql);
    },
    runAsync: async (sql, params = []) => db.prepare(sql).run(...params),
    getAllAsync: async <T,>(sql: string, params: unknown[] = []) =>
      db.prepare(sql).all(...params) as T[],
    getFirstAsync: async <T,>(sql: string, params: unknown[] = []) =>
      (db.prepare(sql).get(...params) as T | undefined) ?? null,
  };
  await runNoteMigrations(adapter);
  const repo = makeSqliteNoteRepo(adapter);

  mockFile = md("첫째 **은혜**로운 글");
  await pickAndImport(repo, async () => "skip");
  expect(await repo.searchNotes("은혜로운")).toHaveLength(1);

  mockFile = md("둘째 글");
  const summary = await pickAndImport(repo, async () => "overwrite");
  expect(summary.overwrittenId).toBe("SHARED1");
  expect(await repo.searchNotes("은혜로운")).toHaveLength(0);
  expect(await repo.searchNotes("둘째")).toHaveLength(1);

  await pickAndImport(repo, async () => "new-id");
  expect(await repo.searchNotes("둘째", { preacher: "김 목사" })).toHaveLength(2);
  expect(await repo.listPreacherCounts()).toEqual([{ name: "김 목사", count: 2 }]);

  // 분류가 없는 파일로 덮어써도 지금 분류는 남는다.
  await repo.update("SHARED1", { notebook: "주일", tags: ["감사"] });
  await pickAndImport(repo, async () => "overwrite");
  expect(await repo.findById("SHARED1")).toMatchObject({ notebook: "주일", tags: ["감사"] });

  mockFile = "---\nid: SHARED1\nnotebook: 새벽\ntags: [기도]\n---\n\n글\n";
  await pickAndImport(repo, async () => "overwrite");
  expect(await repo.findById("SHARED1")).toMatchObject({ notebook: "새벽", tags: ["기도"] });
});
