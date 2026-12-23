# RULE-SEARCH — 노트 검색

상위 정책: [`POL-NOTE-003`](../policy/POL-NOTE.md)

검색은 SQLite FTS5 가상 테이블 `notes_fts`에 대한 접두 매칭이다. 폰과 태블릿이 같은 저장소 함수(`searchNotes`)를 쓴다. 찾는 범위(제목·본문·인용)와 매칭 방식(접두)은 별개다 — 본문도 단어 중간으로는 찾지 못한다.

---

## RULE-SEARCH-001 · 검색 대상은 제목·쓴 본문·인용 참조

```yaml
id: RULE-SEARCH-001
policy: POL-NOTE-003
requirement: MUST
statement: 노트 검색은 title, 사용자가 쓴 본문의 평문(body_text), cited_refs를 대상으로 하며 폰과 태블릿이 같다. 강조 구분자는 색인하지 않고, 성경 인용 블록의 절 본문도 색인하지 않는다.
implemented_by:
  - apps/ch-life/src/entities/note/lib/body-text.ts (noteBodyText)
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (searchNotes · indexBody)
  - apps/ch-life/src/features/note/search/model/useNoteSearch.ts
  - apps/ch-life/src/pages/notes/ui/NotesPage.tsx
  - apps/ch-life/src/pages/notes/ui/NoteListSidebar.tsx
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#쓴 글은 블록 종류와 관계없이 찾고 강조 구분자는 단어를 가르지 않는다
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#성경 인용의 절 본문은 색인하지 않고 참조로만 찾는다
  - test: apps/ch-life/src/pages/notes/ui/__tests__/note-search.test.tsx#저장소 검색을 쓰고 일치한 본문을 보여 주며, 지우면 목록으로 돌아간다
confidence: 기록됨
source:
  - wiki/decisions/ADR-0030-note-body-index.md
```

본문은 문단·제목·목록·할 일·일반 인용의 글이다. `하나님의 **은**혜`는 `은혜`로 색인된다. 설교자·장소·설교 본문(`scripture`)은 검색 대상이 아니다.

성경 인용은 [`RULE-SEARCH-005`](#rule-search-005--인용-참조-문자열은-정규화되지-않는다)의 참조 문자열로만 찾는다. 절 본문까지 넣으면 사용자가 쓴 글이 아니라 성경에 있는 단어로 노트가 걸린다.

검색창 placeholder는 폰·태블릿 모두 `검색 — 제목, 본문, 인용`이다. 범위를 바꾸면 문구도 함께 바꾼다. 2026-12-22 이전에는 본문을 색인하지 않았고 태블릿은 별도 메모리 필터를 썼다([`ADR-0007`](../decisions/ADR-0007-fts-scope.md), [`drift.md`](../drift.md) B8).

## RULE-SEARCH-002 · 접두 매칭만 지원한다

```yaml
id: RULE-SEARCH-002
policy: POL-NOTE-003
requirement: MUST
statement: 검색어는 FTS 접두 질의(query*)로 변환된다. 토큰의 앞부분과만 일치하며, 단어 중간 일치는 되지 않는다.
implemented_by:
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (searchNotes)
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo-search.test.ts#제목 prefix 검색
confidence: 코드추론
```

`주일`로 `주일설교`를 찾을 수 있지만, `설교`로는 찾을 수 없다. `unicode61` 토크나이저는 공백·문장부호로만 자르므로, 띄어쓰기가 없는 한국어 어절은 통째로 하나의 토큰이 된다.

띄어쓴 검색어는 토큰별 AND로 동작한다(`주일 설교` → 두 토큰을 모두 가진 노트). 다만 **`*`는 문자열 끝에 한 번만 붙으므로 접두 매칭되는 것은 마지막 토큰뿐이다.** `주일 설교`는 `"주일" "설교"*`로 나가서 `주일`은 정확히 일치해야 하고 `설교`만 접두로 열린다.

## RULE-SEARCH-003 · 질의 문법 글자는 글자로만 읽는다

```yaml
id: RULE-SEARCH-003
policy: POL-NOTE-003
requirement: MUST
statement: 검색어는 띄어쓰기로 나눈 단어마다 앞뒤 문장부호를 떼고 큰따옴표로 감싸 질의한다. 콜론·하이픈·괄호·별표나 AND 같은 FTS5 질의 문법이 들어 있어도 오류가 나지 않는다. 남는 단어가 없으면 빈 결과를 반환한다.
implemented_by:
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (searchTerms · toFtsQuery)
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#질의 문법 글자를 넣어도 깨지지 않는다: %s
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo-search.test.ts#따옴표는 sanitize되어 SQL 오류 없이 빈 결과
confidence: 코드추론
```

파라미터 바인딩을 쓰고 있어 SQL 인젝션 위험은 없고, 이 처리는 **질의 문법 오류 방지**가 목적이다. 전에는 따옴표만 지웠기 때문에 `창1:1`처럼 콜론이 든 검색어는 오류가 나 언제나 "검색 결과 없음"이었다. 사용자는 따옴표로 정확히 일치 검색을 할 수 없다.

## RULE-SEARCH-004 · 검색은 입력 후 200ms에 실행한다

```yaml
id: RULE-SEARCH-004
policy: POL-NOTE-003
requirement: SHOULD
statement: 검색창 입력이 멈춘 뒤 200ms에 질의하고, 입력이 비면 설교자와 정렬을 유지한 목록으로 되돌아간다. 결과가 없으면 "검색 결과 없음"을 보여준다.
implemented_by:
  - apps/ch-life/src/features/note/search/model/useNoteSearch.ts
  - apps/ch-life/src/pages/notes/ui/NotesPage.tsx
  - apps/ch-life/src/pages/notes/ui/NoteListSidebar.tsx
verified_by:
  - test: apps/ch-life/src/pages/notes/ui/__tests__/note-search.test.tsx#늦게 끝난 앞 질의가 지운 검색창에 결과를 되살리지 않는다
  - manual: 검색어 입력 시 결과 갱신, 지우면 선택한 목록 복귀
confidence: 코드추론
```

질의 실패는 삼키고 빈 결과로 처리한다(콘솔 경고만). 화면이 든 노트 목록이 바뀌면(저장·삭제·복원·가져오기, 폰은 화면 복귀) 같은 질의를 다시 돌린다. 앞 질의가 늦게 끝나도 지금 결과를 덮지 않는다.

태블릿은 200건 밖의 현재 노트도 편집용으로 따로 보관한다. 검색·필터·정렬로 화면에서 사라져도 편집 대상과 대기 중인 자동저장은 유지된다. 다른 노트를 선택하기 전에는 [마지막 입력을 저장한다](editor-insert.md#rule-edit-018--화면을-떠나기-전에-마지막-입력까지-저장하고-실패하면-남는다).

## RULE-SEARCH-005 · 인용 참조 문자열은 정규화되지 않는다

```yaml
id: RULE-SEARCH-005
policy: POL-NOTE-003
statement: cited_refs에는 인용을 만든 경로에 따라 서로 다른 표기가 저장된다. 따라서 같은 절이라도 검색어 형태에 따라 찾히기도 하고 찾히지 않기도 한다.
implemented_by:
  - apps/ch-life/src/entities/note/model/cited-refs.ts
  - apps/ch-life/src/widgets/scripture-browser/ui/VerseList.tsx
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo-search.test.ts#citedRefs 검색
confidence: 코드추론
```

| 인용을 넣은 경로 | 저장되는 문자열 |
|---|---|
| 본문 자동완성 | 사용자가 친 그대로 — `창1:1`, `창 1:1`, `Gen 1:1` |
| 성경 브라우저 `＋` | 정식 한국어명 — `창세기 1:1` |
| 마크다운 가져오기 | 파일에 적혀 있던 값 |

`창세기`로 검색하면 브라우저로 넣은 인용만 걸리고, 손으로 친 `창1:1`은 걸리지 않는다. 표시할 때는 [`RULE-REF-004`](scripture-ref.md)가 모두 정식 이름으로 보여주기 때문에 **화면상으로는 같아 보이는데 검색 결과가 다르다.**

해결하려면 저장 시점에 `formatRef`로 정규화하거나 코드 형태를 함께 색인해야 한다. 지금은 하지 않는다([`drift.md`](../drift.md) B절).

## RULE-SEARCH-006 · 검색 결과에도 목록 옵션을 적용한다

```yaml
id: RULE-SEARCH-006
policy: POL-NOTE-003
requirement: MUST
statement: 검색어와 설교자 조건을 모두 만족하는 노트를 작성일(기본) 또는 수정일 최신순으로 보여 준다. 설교자 이름은 FTS 검색 대상에 추가하지 않는다.
implemented_by:
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (listRows · searchNotes)
  - apps/ch-life/src/features/note/search/model/useNoteSearch.ts
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo-search.test.ts#전체 노트에 설교자와 검색 및 정렬을 적용한 뒤 200건을 자른다
  - test: apps/ch-life/src/pages/notes/ui/__tests__/note-search.test.tsx#설교자와 수정일을 검색에 함께 적용하고 전체로 해제한다
confidence: 코드추론
```

## RULE-SEARCH-007 · 결과는 200건에서 잘린다

```yaml
id: RULE-SEARCH-007
policy: POL-NOTE-003
statement: 전체 로컬 노트에 검색·설교자 조건과 정렬을 적용한 뒤 최대 200건만 반환한다. 추가 페이지는 없다.
implemented_by:
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (listRows · searchNotes)
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo-search.test.ts#전체 노트에 설교자와 검색 및 정렬을 적용한 뒤 200건을 자른다
confidence: 코드추론
```

## RULE-SEARCH-008 · 본문 색인은 노트를 따라가고, 빈 색인은 다음 실행이 채운다

```yaml
id: RULE-SEARCH-008
policy: POL-NOTE-003
requirement: MUST
statement: 노트를 만들거나 본문을 고치거나 복원하거나 가져오면 body_text가 그 본문으로 바뀌고, 지우면 색인도 사라진다. 매 실행의 마이그레이션은 body_text가 빈 노트만 재색인한다. 업그레이드 전에 쓴 노트와 이전 번들로 되돌아간 동안 바뀐 노트도 여기서 채워진다. 색인이나 재색인이 실패해도 노트 저장과 앱 실행은 막지 않으며, 재색인은 notes를 고치지 않는다.
implemented_by:
  - apps/ch-life/src/entities/note/api/schema.sql (notes_ai · notes_ad · notes_au)
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (NOTE_SCHEMA_SQL · indexBody)
  - apps/ch-life/src/entities/note/api/migrate.ts (reindexNoteBodies)
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#수정·삭제·복원을 따라가고, 본문이 빠진 수정은 색인을 지우지 않는다
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#색인 쓰기가 실패해도 노트는 저장되고 다음 실행 때 채워진다
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#업그레이드하면 기존 노트가 검색되고 notes는 그대로이며, 다음 실행은 다시 쓰지 않는다
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#이전 번들로 되돌린 동안 쓰고 고친 노트도 다시 올리면 색인이 맞는다
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#재색인이 중간에 실패해도 던지지 않고 되돌린 뒤 다음 실행에 끝낸다
  - test: apps/ch-life/src/features/note/import/model/__tests__/import-note.test.ts
confidence: 기록됨
source:
  - wiki/decisions/ADR-0030-note-body-index.md
```

`body_text = ''`가 "아직 색인 안 됨" 표시다. UPDATE 트리거가 본문이 바뀔 때마다 비우므로, 앱이 평문을 채우지 못하고 꺼졌거나 이전 번들이 본문을 고쳤으면 빈 채로 남아 다음 실행에 걸린다. **`notes`의 본문을 새 경로로 쓰더라도 이 트리거는 돈다. 대신 그 경로가 평문을 채우지 않으면 다음 실행까지 본문으로 찾을 수 없다.**

## RULE-SEARCH-009 · 본문이 일치하면 그 자리를 보여준다

```yaml
id: RULE-SEARCH-009
policy: POL-NOTE-003
requirement: MUST
statement: 본문이 일치한 결과에는 일치한 단어 주변 글을 최대 두 줄로 보여준다. 제목이나 인용만 일치했으면 보여주지 않는다.
implemented_by:
  - apps/ch-life/src/entities/note/lib/body-text.ts (bodyExcerpt)
  - apps/ch-life/src/pages/notes/ui/NoteCard.tsx
  - apps/ch-life/src/pages/notes/ui/NoteListSidebar.tsx
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#일치한 자리 주변 글을 미리보기로 주고, 제목만 일치하면 null이다
  - test: apps/ch-life/src/entities/note/api/__tests__/body-search.test.ts#미리보기는 단어 중간이 아니라 검색이 일치시킨 단어를 보여 준다
  - test: apps/ch-life/src/pages/notes/ui/__tests__/note-search.test.tsx#저장소 검색을 쓰고 일치한 본문을 보여 주며, 지우면 목록으로 돌아간다
confidence: 기록됨
source:
  - GitHub 이슈 86
```

일치한 단어를 따로 강조하지는 않는다. 띄어 쓴 검색어는 본문에서 먼저 찾은 단어 하나의 주변만 보여준다. FTS는 `é`와 `e`를 같게 보지만 미리보기는 글자 그대로 찾으므로, 그런 경우 결과에는 나오고 미리보기만 빠진다.
