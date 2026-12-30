# RULE-NOTE — 노트 저장과 수명주기

상위 정책: [`POL-NOTE-001`](../policy/POL-NOTE.md), [`POL-PRIVACY-001`](../policy/POL-PRIVACY.md), [`POL-NOTE-003`](../policy/POL-NOTE.md)(RULE-NOTE-004·008)

노트의 정본은 기기 안의 SQLite 파일 하나다. 저장소 계층은 **어댑터로 추상화**되어 있어, 프로덕션은 `expo-sqlite`로 실행되고 테스트는 Node의 `better-sqlite3`로 실행된다.

---

## RULE-NOTE-001 · 노트는 기기 로컬에만 존재한다

```yaml
id: RULE-NOTE-001
policy: POL-PRIVACY-001
requirement: MUST
statement: 모든 노트는 앱 문서 디렉터리의 ch-life.db 한 파일에 저장되며, 어떤 경로로도 자동 전송·동기화·백업되지 않는다.
implemented_by:
  - apps/ch-life/src/shared/lib/sqlite.ts (파일 DB 열기)
  - apps/ch-life/src/app/_layout.tsx (ch-life.db 이름·마이그레이션 조립)
verified_by:
  - manual: 비행기 모드에서 작성·재시작 후 노트 유지
waiver: POL-PRIVACY-001의 귀결. 전송 코드의 부재를 자동으로 증명할 수단이 없다.
confidence: 기록됨
source:
  - docs/legal/privacy-policy.md 3장
  - DESIGN.md Premises P4
```

iOS는 `UIFileSharingEnabled`, `LSSupportsOpeningDocumentsInPlace`가 켜져 있어 사용자가 파일 앱에서 DB 파일 자체를 꺼내 백업할 수 있다(`app.config.ts`). 앱을 삭제하면 데이터도 함께 사라지며 복구 경로는 없다 — 그래서 [`POL-PORT-001`](../policy/POL-PORTABILITY.md)의 내보내기가 유일한 안전장치다.

## RULE-NOTE-002 · update는 읽고-합치기(read-then-merge)다

```yaml
id: RULE-NOTE-002
policy: POL-NOTE-001
requirement: MUST
statement: 노트 부분 수정 시 null을 넘기면 해당 필드를 비우고, undefined(생략)면 기존 값을 유지한다. 존재하지 않는 id에 대한 수정은 예외를 던진다.
implemented_by:
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (update)
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts#update가 메타 필드를 부분 갱신한다
confidence: 기록됨
source:
  - apps/ch-life/CLAUDE.md 핵심 데이터 모델
  - apps/ch-life/.claude/skills/db-schema-change/SKILL.md 4단계
```

이 앱에서 **가장 조용히 깨지기 쉬운 규칙**이다. 새 컬럼을 추가하면서 이 병합 규칙을 따르지 않으면, 다른 화면이 부분 저장을 할 때마다 방금 입력한 값이 지워진다.

`update`는 먼저 현재 row를 `SELECT` 한 뒤 병합해 전체 컬럼을 `UPDATE` 한다. 두 화면이 동시에 같은 노트를 저장하는 상황은 이 앱에 존재하지 않으므로(단일 사용자·단일 활성 노트) 낙관적 잠금이 없다.

`updated_at`은 매 `update`마다 현재 시각으로 덮어쓴다. 호출자가 지정할 수 없다.

## RULE-NOTE-003 · id 생성 규칙

```yaml
id: RULE-NOTE-003
policy: POL-NOTE-001
requirement: MUST
statement: 노트 id는 36진수 타임스탬프 10자 + 36진수 난수 10자를 대문자로 이어붙인 20자 문자열이다. ULID가 아니다.
implemented_by:
  - apps/ch-life/src/entities/note/lib/make-id.ts
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (create)
  - apps/ch-life/src/entities/note/api/markdown-parse.ts (id 없는 파일)
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts#노트를 만들고 읽는다
confidence: 코드추론
```

시간 접두가 있어 생성 순서대로 사전식 정렬되지만, ULID의 Crockford Base32도 아니고 같은 밀리초 안의 단조 증가 보장도 없다. `DESIGN.md`와 v1 spec의 `id: string // ulid` 주석은 **현재 사실이 아니다**.

`makeId`는 `entities/note/lib/make-id.ts` 하나이고 저장소의 `create`와 마크다운 가져오기(frontmatter에 id가 없을 때)가 같이 쓴다. 2026-09-20 이전에는 두 파일에 복제되어 있었다([`drift.md`](../drift.md) B3).

## RULE-NOTE-004 · 목록은 작성일 또는 수정일 최신순

```yaml
id: RULE-NOTE-004
policy: POL-NOTE-003
requirement: MUST
statement: 목록과 검색은 작성일 최신순이 기본이고 수정일 최신순으로 바꿀 수 있다. 설교자 한 명을 선택하거나 전체로 해제할 수 있다. 전체 로컬 노트에 조건과 정렬을 적용한 뒤 최대 200건을 표시한다.
implemented_by:
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (listRecent, searchNotes, listPreacherCounts)
  - apps/ch-life/src/features/note/search/model/useNoteSearch.ts
  - apps/ch-life/src/pages/notes/ui/NoteListOptions.tsx
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts#createdAt 내림차순 정렬 (업데이트해도 순서 변하지 않음)
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo-search.test.ts#수정·삭제·복원 뒤 설교자 편수와 필터를 다시 계산한다
  - test: apps/ch-life/src/pages/notes/ui/__tests__/note-search.test.tsx#설교자와 수정일을 검색에 함께 적용하고 전체로 해제한다
confidence: 코드추론
```

검색창 아래 목록 옵션에서 정렬과 설교자를 고른다. 설교자 편수는 검색어와 관계없이 로컬 전체에서 센다. 양끝 공백을 지우고 연속 공백을 한 칸으로 줄여 이름을 묶고 빈 이름은 제외한다. 이름이 없는 노트도 전체 목록에는 나온다. 선택은 화면 상태로만 유지한다([ADR-0031](../decisions/ADR-0031-note-list-options.md)).

## RULE-NOTE-005 · 마이그레이션은 버전 없이 멱등이다

```yaml
id: RULE-NOTE-005
policy: POL-NOTE-001
requirement: MUST
statement: 스키마 변경은 버전 번호나 마이그레이션 이력 테이블 없이, 매 실행마다 PRAGMA table_info로 누락 컬럼만 찾아 ALTER 한다. 몇 번을 실행해도 결과가 같아야 한다.
implemented_by:
  - apps/ch-life/src/entities/note/api/migrate.ts
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/migrate.test.ts#멱등하다 — 두 번 실행해도 오류 없음
confidence: 기록됨
source:
  - docs/plans/2026-05-24-sermon-meta-header.md Task 2
  - apps/ch-life/.claude/skills/db-schema-change/SKILL.md
```

`CREATE TABLE IF NOT EXISTS`는 이미 있는 테이블에 컬럼을 더해주지 않으므로, 기존 설치본을 위해 별도 경로가 필요했다. 버전 추적 대신 **현재 상태를 조회해 차이만 메우는** 방식을 골랐다([`ADR-0005`](../decisions/ADR-0005-idempotent-migration.md)).

이 선택의 대가:

- 추가되는 모든 단계가 스스로 멱등이어야 한다. 비멱등 단계를 하나 넣으면 두 번째 앱 실행에서 `duplicate column`으로 죽는다.
- 컬럼 삭제·타입 변경은 SQLite 특성상 테이블 재생성이 필요하고, 이 틀에서는 안전하게 표현할 수 없다.
- 데이터 backfill은 채울 대상을 상태에서 읽을 수 있을 때만 넣는다. 지금은 본문 색인 하나다([`RULE-SEARCH-008`](search.md)).

## RULE-NOTE-006 · 새 노트는 즉시 만들어지고 정리되지 않는다

```yaml
id: RULE-NOTE-006
policy: POL-NOTE-001
requirement: MAY
statement: 새 노트 버튼을 누르면 빈 문단 하나를 가진 노트가 즉시 DB에 생성된다. 사용자가 아무것도 쓰지 않고 나가도 그 빈 노트는 남는다.
implemented_by:
  - apps/ch-life/src/features/note/create/model/create-note.ts (createBlankNote)
  - apps/ch-life/src/pages/notes/ui/NotesPage.tsx (createNote)
  - apps/ch-life/src/pages/notes/ui/TabletWorkspace.tsx (createNote)
verified_by:
  - manual: 새 노트 → 뒤로가기 → 목록에 "(빈 노트)" 항목이 남는다
confidence: 기록됨
source:
  - docs/plans/2026-06-07-bible-reader-default-design.md "엣지 케이스" (빈 노트 방치는 기존 동작과 동일, 별도 정리 없음)
```

즉시 생성해야 에디터가 저장 대상 id를 갖고 시작할 수 있다. 빈 노트 청소를 넣지 않은 것은 **명시적으로 기록된 선택**이다. 목록에서는 `(빈 노트)`로 표시된다.

## RULE-NOTE-007 · 노트 삭제는 되돌릴 수 있어야 한다

```yaml
id: RULE-NOTE-007
requirement: MUST
policy: POL-NOTE-001
statement: 노트는 목록 스와이프·에디터·태블릿 세 경로에서 삭제할 수 있다. 에디터 삭제는 확인 후 실행하고 기존 목록 화면으로 돌아간다. delete는 지우기 전에 노트 전체를 스냅샷으로 반환하고, 그 스냅샷으로 되돌리는 undo 경로가 제공된다. "실행 취소" 배너는 10초 유지된다. 되돌리기는 id와 created_at까지 원본 그대로 복원한다.
implemented_by:
  - apps/ch-life/src/features/note/delete/model/note-actions.ts
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts
  - apps/ch-life/src/shared/ui/SwipeToDelete.tsx
  - apps/ch-life/src/pages/note-editor/ui/NoteEditorPage.tsx
  - apps/ch-life/src/pages/notes/ui/TabletWorkspace.tsx
verified_by:
  - test: apps/ch-life/src/features/note/delete/model/__tests__/note-actions.test.ts#deleteNoteWithUndo는 삭제 스냅샷과 revision을 등록한다
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts#delete가 완전한 스냅샷을 반환하고 restore가 그대로 복원한다
  - manual: 폰·태블릿 에디터 휴지통 → 같은 확인창(confirmNoteDelete), 취소 시 유지, 확인 시 폰은 새 스택 없이 목록 복귀
confidence: 기록됨
source:
  - docs/superpowers/specs/2026-08-09-note-delete-and-insert-feedback-design.md
```

배너 유지 시간은 1.0.1의 5초에서 10초로 늘렸다(#25). 에디터에서 지우면 곧바로 목록으로 화면이 바뀌므로, 전환이 끝난 뒤에도 어르신 사용자가 배너를 읽고 "실행 취소"를 찾아 누를 시간이 남아야 한다([`POL-A11Y-001`](../policy/POL-ACCESSIBILITY.md)). 스와이프 삭제 버튼 폭(기본 84px)도 `fontScale`에 비례해 늘어난다 — 글자를 키워도 "삭제"가 잘리지 않는다.

`restore`는 `create`와 달리 id를 새로 발급하지 않고 작성·수정 시각도 보존한다 — 되돌린 노트가 목록에서 원래 자리로 돌아가야 하기 때문이다([`RULE-NOTE-004`](#rule-note-004)의 정렬과 묶여 있다). 그래서 `restore`는 **같은 id의 기존 노트를 덮어쓰지 않는다.**

undo 경로의 상태는 두 스토어에 나뉜다(2026-09-20, [`ADR-0024`](../decisions/ADR-0024-fsd-ddd-architecture.md)). 삭제 스냅샷·`noteRevision`·`lastRestoredNoteId`는 `features/note/delete`의 `useNoteDeleteStore`가, 배너 자체는 `shared/lib`의 피드백 스토어가 든다. 배너의 "실행 취소"는 문자열 태그가 아니라 **삭제 시점에 저장소를 닫아 넣은 콜백**이다 — 배너가 사라지면 콜백도 사라지므로, 배너 만료나 다른 안내로의 교체가 스냅샷을 따로 비우지 않아도 되돌릴 길은 없다. 이전 구현은 그 두 경우에 스냅샷을 명시적으로 비웠고 그 테스트 둘은 이 분리에서 제거했다.

이 규칙은 2026-09-05 이전 정본에서 정반대로 서술되어 있었다("앱 안에서 노트를 지울 수 없다"). 삭제 UI가 실제로 들어온 것은 1.0.1 릴리스다.

이것은 서술이지 승인된 설계가 아니다. `docs/legal/privacy-policy.md` 8장은 "사용자는 언제든지 앱 내에서 노트를 직접 수정·**삭제**하거나"라고 공개적으로 약속하고 있으나, **구현에는 그 경로가 없다.** 공개 문서와 구현이 어긋난 상태다([`drift.md`](../drift.md) D절).

## RULE-NOTE-008 · 목록 그룹과 시각은 선택한 정렬 기준을 따른다

```yaml
id: RULE-NOTE-008
policy: POL-NOTE-003
requirement: MUST
statement: 목록은 선택한 작성일 또는 수정일의 로컬 날짜로 묶는다. 그룹과 그룹 안의 노트 모두 최신순이며 카드의 시각도 같은 필드를 쓴다.
implemented_by:
  - apps/ch-life/src/entities/note/lib/group-notes.ts
  - apps/ch-life/src/pages/notes/lib/format-card.ts
verified_by:
  - test: apps/ch-life/src/entities/note/lib/__tests__/group-notes.test.ts
  - test: apps/ch-life/src/pages/notes/lib/__tests__/format-card.test.ts
confidence: 코드추론
```

그룹 머리글은 `5월 17일` + 요일이고, 일요일은 `주일`로 표기한다. 카드는 제목이 없으면 본문 앞부분(강조 기호를 벗긴 40자)으로, 그것도 없으면 `(빈 노트)`로 대체한다. 카드에는 선택한 기준의 시각(`HH:mm`), 설교자, 생명양식이 함께 표시된다.

날짜 계산은 기기 로컬 타임존을 쓴다. 테스트는 `TZ=Asia/Seoul`로 고정해 실행한다(`pnpm test`).

## RULE-NOTE-009 · 노트북·태그는 노트 행에 이름으로 저장한다

```yaml
id: RULE-NOTE-009
policy: POL-NOTE-004
requirement: MUST
statement: 노트북은 notes.notebook의 이름 하나(없으면 NULL), 태그는 notes.tags의 JSON 문자열 배열이다. 이름은 앞뒤 공백을 없애고 연속 공백을 한 칸으로 줄여 저장하며 빈 값과 중복 태그는 버린다. update에서 생략하면 유지하고, 삭제 되돌리기는 분류까지 복원한다. 목록·검색은 설교자·노트북·태그 조건을 모두 만족하는 노트만 돌려준다.
implemented_by:
  - apps/ch-life/src/entities/note/model/labels.ts
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts
  - apps/ch-life/src/widgets/note-editor/ui/NoteLabels.tsx
  - apps/ch-life/src/pages/notes/ui/NoteListOptions.tsx
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/labels.test.ts
  - test: apps/ch-life/src/widgets/note-editor/ui/__tests__/NoteLabels.test.tsx
  - manual: 폰·태블릿에서 태그를 고르고 목록 옵션에서 걸러 본다. 기존 노트북 값이 편집과 내보내기 후 보존되는지 확인한다
confidence: 기록됨
source:
  - 2026-12-22 노트 태그·노트북 작업 지시
```

노트북은 기존 데이터와 마크다운 호환을 위해 보존하지만 입력·목록·필터에는 표시하지 않는다. 태그는 계속 편집하고 필터링한다.

별도 테이블 대신 컬럼을 고른 이유는 두 가지다. 이름을 관리하는 화면이 없어 이름 자체가 식별자면 충분하고, 컬럼 추가는 이전 JS 번들로 되돌려도 안전하다 — 이전 번들의 `UPDATE`는 모르는 컬럼을 건드리지 않고 `INSERT`는 기본값을 받는다.

남는 한계: 이전 번들에서 노트를 **삭제한 뒤 되돌리면** 그 번들의 `INSERT`에 새 컬럼이 없어 그 노트의 분류가 비워진다. 이름 바꾸기·일괄 삭제는 없다.
