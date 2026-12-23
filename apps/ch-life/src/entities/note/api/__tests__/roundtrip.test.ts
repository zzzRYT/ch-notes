import { parseRef } from "@/entities/scripture";
import { noteToMarkdown } from "../markdown-serialize";
import { markdownToNote } from "../markdown-parse";
import type { Note } from "../../model/types";
import { noteBodyText } from "../../lib/body-text";
import { notePreview } from "../../lib/group-notes";
import { LEGACY_CITATION_EDITION_ID } from "../../model/citation";

const note: Note = {
  id: "01HABC",
  title: "주일설교",
  body: [
    { type: "paragraph", text: "오늘 본문은 골 3:20" },
    {
      type: "quote",
      ref: "Col 3:20",
      verses: [
        {
          book: "Col",
          chapter: 3,
          verse: 20,
          text: "자녀들아 모든 일에 부모에게 순종하라",
        },
      ],
      status: "loaded",
    },
    { type: "paragraph", text: "이어지는 메모" },
  ],
  createdAt: 1747000000000,
  updatedAt: 1747001000000,
  citedRefs: ["Col 3:20"],
  sermonDate: "2026-05-24",
  preacher: "홍길동 목사",
  location: "본당",
  scripture: "Col 3:20", notebook: null, tags: [],
};

describe("markdown roundtrip", () => {
  it("DB → MD → DB가 본질 데이터를 보존한다", () => {
    const md = noteToMarkdown(note);
    const back = markdownToNote(md, { resolveRef: parseRef });
    expect(back).not.toBeNull();
    expect(back?.id).toBe(note.id);
    expect(back?.title).toBe(note.title);
    expect(back?.citedRefs).toEqual(note.citedRefs);
    expect(back?.sermonDate).toBe("2026-05-24");
    expect(back?.preacher).toBe("홍길동 목사");
    expect(back?.location).toBe("본당");
    expect(back?.scripture).toBe("Col 3:20");
    expect(back?.body[0]).toEqual({
      type: "paragraph",
      text: "오늘 본문은 골 3:20",
    });
    expect(back?.body[1]?.type).toBe("quote");
    const quote = back?.body[1];
    if (quote && quote.type === "quote") {
      expect(quote.ref).toBe("Col 3:20");
      expect(quote.verses[0]?.text).toContain("자녀들아");
    }
    expect(back?.body[2]).toEqual({
      type: "paragraph",
      text: "이어지는 메모",
    });
  });

  it("frontmatter 없는 외부 MD도 새 노트로 받음", () => {
    const md = `자유 메모\n\n> **Col 3:20** (KRV)\n> 자녀들아\n`;
    const back = markdownToNote(md, { resolveRef: parseRef });
    expect(back).not.toBeNull();
    expect(back?.id).toBeTruthy(); // 새 id
    expect(back?.title).toBeNull();
    expect(back?.sermonDate).toBeNull();
    expect(back?.preacher).toBeNull();
    expect(back?.location).toBeNull();
    expect(back?.scripture).toBeNull();
    expect(back?.body[0]).toEqual({ type: "paragraph", text: "자유 메모" });
    expect(back?.body[1]?.type).toBe("quote");
    if (back?.body[1]?.type === "quote") {
      expect(back.body[1].ref).toBe("Col 3:20");
    }
  });

  it("따옴표 없는 날짜(외부 파일)도 sermonDate 문자열로 받음", () => {
    // YAML은 인용부호 없는 2026-05-30을 Date 객체로 파싱한다.
    const md =
      `---\nid: X\nschemaVersion: 1\n` +
      `sermonDate: 2026-05-30\npreacher: 홍길동 목사\n` +
      `location: 본당\nscripture: 요한복음 3:16\n---\n\n본문\n`;
    const back = markdownToNote(md, { resolveRef: parseRef });
    expect(back?.sermonDate).toBe("2026-05-30");
    expect(back?.preacher).toBe("홍길동 목사");
    expect(back?.location).toBe("본당");
    expect(back?.scripture).toBe("요한복음 3:16");
  });

  it("citedRefs 누락 시 인용블록에서 자동 추출", () => {
    const md =
      `---\nid: X\nschemaVersion: 1\n---\n\n` +
      `> **Col 3:20** (KRV)\n> 자녀\n\n> **Eph 5:21** (KRV)\n> 서로\n`;
    const back = markdownToNote(md, { resolveRef: parseRef });
    expect(back?.citedRefs).toEqual(["Col 3:20", "Eph 5:21"]);
  });

  it("마크다운의 (KRV) 인용은 번들 판본 editionId로 읽힌다", () => {
    const md = "> **창 1:1** (KRV)\n> 태초에 하나님이 천지를 창조하시니라\n";
    const back = markdownToNote(md, { resolveRef: parseRef });
    expect(back?.body[0]).toMatchObject({
      type: "quote",
      ref: "창 1:1",
      editionId: LEGACY_CITATION_EDITION_ID,
    });
  });
});

describe("형광펜 마크다운 왕복", () => {
  const H = (s: string) => `\u2062${s}\u2064`;

  it("내보내고 가져와도 구분자가 남고, 평문·미리보기에는 보이지 않는다", () => {
    const body: Note["body"] = [
      { type: "heading", level: 2, text: H("제목") },
      { type: "paragraph", text: `${H("# 은혜")} == 평강` },
      { type: "bullet", text: H("하나") },
      { type: "todo", checked: true, text: H("기도") },
      { type: "blockquote", text: `${H("첫")}\n둘` },
    ];
    const back = markdownToNote(noteToMarkdown({ ...note, body }), { resolveRef: parseRef });
    expect(back!.body).toEqual(body);
    expect(noteBodyText(body)).toBe("제목\n# 은혜 == 평강\n하나\n기도\n첫\n둘");
    expect(notePreview({ ...note, body: [body[1]!] })).toBe("# 은혜 == 평강");
  });
});
