/** 노트북·태그 이름의 저장 형태 — 앞뒤 공백을 없애고 연속 공백을 한 칸으로. */
export function normalizeLabel(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** 빈 이름과 중복을 뺀 태그 목록. 순서는 처음 나온 대로. */
export function normalizeTags(tags: readonly string[]): string[] {
  return [...new Set(tags.map(normalizeLabel).filter(Boolean))];
}
