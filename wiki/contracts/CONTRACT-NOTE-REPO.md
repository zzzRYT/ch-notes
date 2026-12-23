# CONTRACT-NOTE-REPO — 저장소 계층 API

```yaml
id: CONTRACT-NOTE-REPO
policy: POL-NOTE-001
statement: 화면은 SQL을 직접 쓰지 않고 NoteRepo 인터페이스만 사용한다. 인터페이스는 entities/note/model에, SQLite 구현은 entities/note/api에 있고, 구현 인스턴스는 app/_layout.tsx(Composition Root)가 만들어 NoteRepoProvider로 넘긴다. 구현은 DbAdapter에만 의존해 프로덕션(expo-sqlite)과 테스트(better-sqlite3)에서 같은 코드로 동작한다.
implemented_by:
  - apps/ch-life/src/entities/note/model/note-repo.ts (NoteRepo · NoteRepoProvider · useNoteRepo)
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (makeSqliteNoteRepo)
  - apps/ch-life/src/shared/lib/sqlite.ts (DbAdapter · openSqliteDatabase)
  - apps/ch-life/src/app/_layout.tsx
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo-search.test.ts
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts#note-repo listPreacherNames
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts#note-repo listRefSummaries
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts#note-repo listCitingNotes
confidence: 코드추론
```

## API

| 함수 | 계약 |
|---|---|
| `create(input)` | id 생략 시 발급. `created_at`·`updated_at` 모두 현재 시각. 반환은 id. |
| `update(id, patch)` | read-then-merge. `null`=비움 / 생략=유지. 없는 id면 `throw`. `updated_at` 자동 갱신 ([`RULE-NOTE-002`](../rules/note-persistence.md)) |
| `findById(id)` | 없으면 `null` |
| `listRecent({limit, sortBy?, preacher?})` | 설교자 필터와 정렬을 적용한 뒤 limit건 반환. 목록은 200건을 요청한다 ([`RULE-NOTE-004`](../rules/note-persistence.md)) |
| `listPreacherNames()` | 모든 노트에서 `preacher`만 읽는다. 이름별 가장 최근 노트의 `created_at` 내림차순으로 앞뒤 공백을 없애고 연속 공백을 한 칸으로 줄인 뒤 빈 값과 중복을 제외한다. 200건 제한이 없고 저장된 값은 그대로 둔다([RULE-EDIT-011](../rules/editor-insert.md)). |
| `delete(id)` | 지우기 전 노트를 읽어 **스냅샷을 반환**한다. 없으면 `null` ([`RULE-NOTE-007`](../rules/note-persistence.md)) |
| `restore(note)` | 스냅샷을 통째로 INSERT. **id·`created_at`을 보존**하므로 `create`와 다르다 ([`RULE-NOTE-007`](../rules/note-persistence.md)) |
| `listNotebooks()` · `listTags()` | 전체 노트의 노트북·태그별 `{name, count}`를 최근 작성순으로 반환한다([`RULE-NOTE-009`](../rules/note-persistence.md)) |
| `listPreacherCounts()` | 전체 로컬 노트에서 공백을 정리한 설교자별 `{name, count}`를 최근 작성순으로 반환. 빈 이름 제외, 본문 조회와 200건 제한 없음 |
| `searchNotes(q, options?)` | FTS 접두 매칭과 목록 옵션을 함께 적용한 뒤 최대 200건. 결과는 `NoteSearchHit` = `Note` + `excerpt`(본문이 일치한 자리 주변 글, 아니면 `null`) ([`RULE-SEARCH-*`](../rules/search.md)) |
| `listCitingNotes({book, chapter, verse})` | 전체 로컬 노트 중 본문 `quote.verses`의 한 원소가 세 값 모두 일치하는 노트의 `{id, title, createdAt}`을 각각 한 번, 작성일 내림차순으로 반환한다. 200건 제한 없이 SQLite `json_each`와 `EXISTS`로 조회한다. [RULE-BIBLE-008](../rules/bible-reader.md) |
| `listRefSummaries()` | 저장된 **모든** 노트의 `{id, title, scripture, citedRefs, createdAt}`만, `created_at DESC`. **200건 상한 없음**, 본문(`body_json`)은 읽지 않고 스키마·데이터를 바꾸지 않는다. 말씀 지도(`useScriptureMap`)가 쓴다 |

`NoteListOptions`는 `sortBy`(기본 `createdAt` 또는 `updatedAt`, 내림차순)와 `preacher`(목록에서 선택한 이름, 생략 시 전체), `notebook`, `tag`를 받는다. 주어진 조건은 모두 만족해야 하고 노트북·태그는 저장된 이름과 정확히 같아야 한다. 설교자 이름은 양끝 공백을 지우고 연속 공백을 한 칸으로 줄여 비교한다. 저장된 문자열은 유지한다.

`create`·`update`·`restore`는 노트를 쓴 뒤 본문 색인을 채운다. 색인만 실패하면 던지지 않는다([`RULE-SEARCH-008`](../rules/search.md)).

## 주입 경로

```text
app/_layout.tsx
  openSqliteDatabase("ch-life.db", [runNoteMigrations])  → DbAdapter (첫 질의 때 열림)
  makeSqliteNoteRepo(db)                                  → NoteRepo
  <NoteRepoProvider value={noteRepo}>                     → 화면은 useNoteRepo()
```

유스케이스(`features/note/*`)는 `repo`를 **인자로** 받는다 — `deleteNoteWithUndo(repo, id)`, `pickAndImport(repo, …)`, `useNoteImport(repo)`, `useNoteDraft({ repo, … })`. 기본 인자로 어댑터를 숨기지 않는다([`ADR-0024`](../decisions/ADR-0024-fsd-ddd-architecture.md)). 테스트는 Provider 없이 가짜 `repo`를 넘기면 된다.

`findById`·`listRecent`·`searchNotes`가 돌려주는 본문의 인용 블록에는 항상 `editionId`가 있다 — 없이 저장된 옛 인용은 어댑터가 `LEGACY_CITATION_EDITION_ID`로 채운다([`CONTRACT-DOMAIN-NOTE`](CONTRACT-DOMAIN-NOTE.md)).

## 어댑터 이원화

```ts
type DbAdapter = { execAsync, runAsync, getAllAsync, getFirstAsync };  // shared/lib/sqlite.ts
```

이 네 함수만 있으면 어떤 SQLite 바인딩이든 붙는다. 그래서 DB 로직 전체가 Node에서 실기기 없이 테스트된다 — 이 프로젝트에서 **가장 신뢰도 높은 자동 증거가 이 계층에 몰려 있는 이유**다.

한계: 두 구현의 차이(트랜잭션 동작, 동시성, WAL, 타입 강제)는 검증되지 않는다. `expo-sqlite`에서만 나타나는 문제는 테스트가 잡지 못한다.

## 바꾸려면

새 조회를 추가할 때 화면에서 SQL을 직접 쓰지 않는다. `model/note-repo.ts`의 `NoteRepo` 타입에 함수를 더하고, `api/sqlite-note-repo.ts`에 구현하고, `note-repo.test.ts`에 테스트를 함께 추가한다.
