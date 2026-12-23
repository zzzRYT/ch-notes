# CONTRACT-DB-NOTES — 노트 데이터베이스 스키마

```yaml
id: CONTRACT-DB-NOTES
policy: POL-NOTE-001
statement: 노트는 ch-life.db의 notes 테이블에 저장되고, 검색은 notes_fts 가상 테이블에 트리거로 동기화된다. 이 DDL은 두 파일에 중복 기록되어 있으며 항상 함께 바뀌어야 한다.
implemented_by:
  - apps/ch-life/src/entities/note/api/schema.sql
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (NOTE_SCHEMA_SQL · runNoteMigrations)
  - apps/ch-life/src/entities/note/api/migrate.ts
  - apps/ch-life/src/shared/lib/sqlite.ts (연결만 — DDL은 모른다)
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/migrations.test.ts
  - test: apps/ch-life/src/entities/note/api/__tests__/migrate.test.ts
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#schema.sql과 NOTE_SCHEMA_SQL의 트리거가 같다
confidence: 기록됨
source:
  - apps/ch-life/.claude/skills/db-schema-change/SKILL.md
```

## 테이블

```sql
notes(
  id TEXT PRIMARY KEY, title TEXT, body_json TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  cited_refs TEXT NOT NULL DEFAULT '[]',
  sermon_date TEXT, preacher TEXT, location TEXT, scripture TEXT,
  notebook TEXT, tags TEXT NOT NULL DEFAULT '[]'
)
idx_notes_created_at (created_at DESC)   -- 목록 정렬
idx_notes_title
notes_fts USING fts5(id UNINDEXED, title, body_text, cited_refs, tokenize='unicode61')
```

- `body_json` = `BlockNode[]`의 JSON 문자열([`CONTRACT-DOMAIN-NOTE`](CONTRACT-DOMAIN-NOTE.md)).
- `cited_refs` = 문자열 배열의 JSON.
- `notebook` = 이름 하나 또는 NULL, `tags` = 이름 배열의 JSON([`RULE-NOTE-009`](../rules/note-persistence.md)). 두 컬럼은 FTS에 색인하지 않는다.
- `sermon_date` = `YYYY-MM-DD` 달력 문자열(타임스탬프 아님).
- FTS는 `content=` 옵션 없는 **독립 테이블**이며 세 트리거(`notes_ai` / `notes_ad` / `notes_au`)로 동기화한다. `body_text`의 평문은 트리거가 아니라 저장소가 채운다. **빈 문자열은 "아직 색인 안 됨"이라는 뜻이다** — INSERT 트리거가 넣고, UPDATE 트리거가 `body_json`이 바뀔 때 되돌린다([`RULE-SEARCH-008`](../rules/search.md)).
- `notes_au`는 매 실행 `DROP` 뒤 `CREATE`한다(기존 설치본의 옛 트리거 교체). 나머지 둘은 `IF NOT EXISTS`다. **세 트리거의 이름을 바꾸지 않는다** — 되돌아간 이전 번들이 옛 이름으로 다시 만들어 색인 행이 두 벌이 된다.

## 계약의 위험 지점

### 1. 스키마가 두 곳에 있고, 이미 어긋나 있다

`sqlite-note-repo.ts`의 `NOTE_SCHEMA_SQL` 인라인 문자열이 프로덕션에서 실행되고, 같은 폴더의 `schema.sql`은 테스트가 읽는다. 두 파일은 같아야 하지만 **지금 동일하지 않다** — 인라인 쪽에만 `DROP INDEX IF EXISTS idx_notes_updated_at`가 있다.

의미: **테스트가 검증하는 DDL은 프로덕션이 실행하는 DDL이 아니다.** 오라클이 실물과 다르다. 지금은 차이가 낡은 인덱스 제거뿐이라 무해하고 트리거는 비교 테스트가 지키지만, 구조적으로는 언제든 갈라질 수 있다([`ADR-0006`](../decisions/ADR-0006-duplicated-schema.md), [`drift.md`](../drift.md) C절).

### 2. 마이그레이션에 버전이 없다

컬럼 추가는 `ADDED_NOTE_COLUMNS` 배열에 `{ name, ddl }`을 더하는 것으로만 표현할 수 있다([`RULE-NOTE-005`](../rules/note-persistence.md)). 컬럼 삭제·타입 변경을 표현할 자리가 없다. 데이터 backfill은 본문 색인 하나뿐이고(`reindexNoteBodies`), 채울 대상을 `body_text = ''`라는 상태에서 읽는다.

### 3. 신규 설치와 기존 설치의 경로가 다르다

신규 설치는 `CREATE TABLE`로 컬럼을 갖고 태어나고, 기존 설치는 `ALTER TABLE`로 뒤늦게 받는다. 둘 중 하나만 고치면 한쪽 사용자에게서만 깨진다.

## 바꾸려면

`apps/ch-life/.claude/skills/db-schema-change/SKILL.md`의 7단계 체크리스트를 그대로 따른다: `schema.sql` → `sqlite-note-repo.ts`의 `NOTE_SCHEMA_SQL` → `migrate.ts` 멱등 단계 → `sqlite-note-repo.ts` 양방향 매핑 + `model/note-repo.ts`의 `NoteInput`/`NotePatch` → `model/types.ts` → (검색 대상이면) FTS 트리거 → `api/__tests__` 멱등성·병합 테스트. 경로는 모두 `apps/ch-life/src/entities/note/` 아래다.
