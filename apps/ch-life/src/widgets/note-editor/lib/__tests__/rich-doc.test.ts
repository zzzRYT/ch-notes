import { stripInlineMarks, type BlockNode } from "@/entities/note";
import { blocksToDoc, docToBlocks, markdownToInline } from "../rich-doc";

const roundTrip = (body: BlockNode[]) => docToBlocks(blocksToDoc(body, (r) => r));

describe("rich-doc", () => {
  test("every block type survives BlockNode[] → doc → BlockNode[]", () => {
    const body: BlockNode[] = [
      { type: "heading", level: 2, text: "설교 **제목**" },
      { type: "paragraph", text: "a **b** _c_ ++d++ **_e_**\n둘째 줄" },
      { type: "bullet", text: "하나" },
      { type: "bullet", text: "++둘++" },
      { type: "todo", checked: true, text: "기도" },
      { type: "blockquote", text: "인용문" },
      {
        type: "quote",
        ref: "요 3:16",
        verses: [{ book: "JHN", chapter: 3, verse: 16, text: "하나님이 세상을" }],
        status: "loaded",
        editionId: "open-bible-ko",
      },
      { type: "paragraph", text: "" },
    ];
    expect(roundTrip(body)).toEqual(body);
  });

  test("형광펜 구분자는 왕복하고, 사용자가 친 ==는 글자로 남는다", () => {
    const body: BlockNode[] = [
      { type: "heading", level: 1, text: "\u2062제목\u2064" },
      { type: "paragraph", text: "a == b ==c== \u2062++**형광**++ 둘\u2064\n\u2062셋\u2064" },
      { type: "todo", checked: false, text: "\u2062기도\u2064" },
      { type: "blockquote", text: "\u2062첫\u2064\n둘" },
    ];
    expect(roundTrip(body)).toEqual([
      body[0],
      // 형광펜 안에서 강조가 갈리면 글자 조각마다 다시 감싼다 — 뜻은 같다.
      { type: "paragraph", text: "a == b ==c== \u2062++**형광**++\u2064\u2062 둘\u2064\n\u2062셋\u2064" },
      body[2],
      body[3],
    ]);
    expect(stripInlineMarks(body[1]!.type === "quote" ? "" : body[1]!.text)).toBe("a == b ==c== 형광 둘\n셋");
    expect(markdownToInline("a == b")).toEqual([{ type: "text", text: "a == b" }]);
  });

  test("붙여넣은 글에 섞인 구분 글자는 저장하지 않는다", () => {
    const doc = { type: "doc" as const, content: [{ type: "paragraph", content: [{ type: "text", text: "x\u2062y" }] }] };
    expect(docToBlocks(doc)).toEqual([{ type: "paragraph", text: "xy" }]);
  });

  test("consecutive bullets become one list", () => {
    const doc = blocksToDoc(
      [
        { type: "bullet", text: "a" },
        { type: "bullet", text: "b" },
      ],
      (r) => r,
    );
    expect(doc.content).toHaveLength(1);
    expect(doc.content![0]!.content).toHaveLength(2);
  });

  test("an unpaired delimiter stays literal text", () => {
    expect(markdownToInline("snake_case 2**3")).toEqual([
      { type: "text", text: "snake_case 2**3" },
    ]);
    expect(roundTrip([{ type: "paragraph", text: "snake_case" }])).toEqual([
      { type: "paragraph", text: "snake_case" },
    ]);
  });
});
