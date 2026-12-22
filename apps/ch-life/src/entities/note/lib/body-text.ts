import type { BlockNode } from "../model/types";
import { stripInlineMarks } from "./inline-marks";

/**
 * 본문 검색용 평문(RULE-SEARCH-001) — 사용자가 쓴 텍스트 블록만 모은다.
 * 성경 인용은 참조(`cited_refs`)로만 찾으므로 절 본문을 넣지 않는다.
 * 쓴 글이 없으면 빈 문자열이다.
 */
export function noteBodyText(body: readonly BlockNode[]): string {
  return body
    .flatMap((b) => (b.type === "quote" ? [] : [stripInlineMarks(b.text)]))
    .join("\n")
    .trim();
}

const EXCERPT_BEFORE = 20;
const EXCERPT_AFTER = 50;

/**
 * 검색어 중 하나로 시작하는 단어 주변 글. 본문에 없으면(제목·인용만 일치) `null`.
 * FTS5 `snippet()`은 정렬 전에 일치한 노트 전부에서 계산돼 흔한 단어에서 느리다.
 */
export function bodyExcerpt(
  body: readonly BlockNode[],
  terms: readonly string[],
): string | null {
  const text = noteBodyText(body).replace(/\s+/g, " ");
  for (const term of terms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hit = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}`, "iu").exec(text);
    if (!hit) continue;
    const at = hit.index + hit[1]!.length;
    const start = Math.max(0, at - EXCERPT_BEFORE);
    const end = at + EXCERPT_AFTER;
    return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${
      end < text.length ? "…" : ""
    }`;
  }
  return null;
}
