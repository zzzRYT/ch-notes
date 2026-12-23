# 작업별 진입점

**코드를 열기 전에 여기서 자기 작업을 찾는다.** 절차 전체는 [`workflow.md`](workflow.md).

각 영역은 네 가지를 준다 — 먼저 읽을 **ID**, 손대게 될 **코드**, 지켜 줄 **테스트**, 그리고 **같은 변경에서 함께 고쳐야 하는 것**. 마지막 항목이 이 문서의 핵심이다. 이 저장소에는 같은 값을 두세 곳에 손으로 옮겨 적은 자리가 많고, 한 곳만 고치면 조용히 어긋난다.

읽는 양은 작업 크기에 맞춘다. 오타 하나면 해당 줄만 봐도 된다.

---

## 코드 경로로 찾기

[editor-core 검증](../packages/editor-core/README.md)은 `packages/`에서 실행한다. 앱은 아직 이 패키지를 사용하지 않는다.

| 건드릴 곳 | 영역 |
|---|---|
| `src/entities/scripture/**` | [성경 참조 해석](#1-성경-참조-해석표기) |
| `src/widgets/note-editor/**`, `src/features/scripture/insert/**`, `src/features/note/autosave/**`, `src/pages/note-editor/**` | [에디터·인용 삽입](#2-에디터인용-삽입) |
| `src/entities/note/{model,api}/**`, `src/shared/lib/sqlite.ts`, `src/app/_layout.tsx` | [노트 저장·DB 스키마](#3-노트-저장db-스키마) |
| `src/entities/note/api/sqlite-note-repo.ts` (searchNotes), `src/features/note/search/**`, `src/pages/notes/ui/NoteListSidebar.tsx` | [검색](#4-검색) |
| `src/entities/note/api/markdown-*.ts`, `src/features/note/{import,export}/**` | [마크다운 공유](#5-마크다운-내보내기가져오기) |
| `src/widgets/scripture-browser/**`, `src/pages/bible-reader/**`, `src/pages/notes/ui/BiblePanel.tsx` | [성경 리더](#6-성경-리더) |
| `src/shared/ui/**`, `src/features/settings/change/**`, `src/pages/notes/**`, `src/pages/settings/**` | [UI·테마·레이아웃](#7-ui테마레이아웃접근성) |
| `src/global.css`, `src/theme.colors.css`, `metro.config.js`, `docs/design-system/figma-plugin/**` | [디자인 시스템·Figma](#7-1-디자인-시스템figma) |
| `src/features/note/record/**`, `src/widgets/note-editor/lib/audio-bridge.ts` | [설교 녹음](#10-설교-녹음) |
| `app.config.ts`, `eas.json`, `.github/workflows/**`, `src/features/app-update/notice/**`, `src/shared/config/version.ts`, `website/app-version.json` | [릴리스·개발 하네스](#8-릴리스개발-하네스) |
| `src/features/scripture/map/**`, `src/pages/scripture-map/**` | [말씀 지도](#9-말씀-지도) |
| `src/**` 폴더를 새로 만들거나 옮길 때, `eslint.config.js`의 경계 규칙 | [구조·레이어](#0-구조레이어) |
| 커밋·브랜치·PR·이슈·릴리스 절차 | [`git.md`](git.md) |

경로는 모두 `apps/ch-life/` 기준이다(릴리스 영역의 `.github/**` 제외).

---

## 0. 구조·레이어

`src/`는 FSD 레이어다 — `app → pages → widgets → features → entities → shared`, 의존은 이 방향으로만. Slice 밖에서는 그 Slice의 `index.ts`만 import한다. 어기면 `pnpm lint`가 실패한다.

**먼저 읽는다** — [ADR-0024](decisions/ADR-0024-fsd-ddd-architecture.md)

**코드** `src/app/_layout.tsx`(Composition Root — 저장소·마이그레이션·테마·업데이트 안내를 여기서만 조립한다) · `eslint.config.js`(경계 규칙)
**테스트** 없음 — 경계는 린트가 지킨다. 규칙이 실제로 잡는지 의심되면 위반 파일을 하나 만들어 `pnpm lint`를 돌려 본다.

**같은 변경에서 함께 고친다**
1. 새 Slice를 만들면 `index.ts`를 같이 만든다. `export *`는 린트가 거부한다.
2. 파일을 옮기면 이 문서와 `rules/**`·`contracts/**`의 `implemented_by`/`verified_by` 경로를 같이 옮긴다 — `node wiki/check.mjs`가 잡는다.
3. 노트 엔티티는 성경 엔티티를 import하지 못한다. 둘을 잇는 코드(인용 표시·삽입·마크다운 참조 해석)는 `src/features/scripture/insert`·`src/widgets/note-editor`에 있거나 주입받는다.

**함정**
- `shared`는 위 레이어를 모른다. `ThemeProvider`가 스토어 대신 `settings` prop을 받는 이유다.
- 유스케이스는 `repo`를 인자로 받는다. 화면은 `useNoteRepo()`(Composition Root가 넣어 준 것)로 꺼내 넘긴다. 기본 인자로 어댑터를 숨기지 않는다.
- `useNoteRepo()`는 `NoteRepoProvider` 밖에서 부르면 던진다. 테스트에서 화면을 렌더하려면 Provider부터.

---

## 1. 성경 참조 해석·표기

참조 문자열을 책 코드로 바꾸고(`ref-parser`·`book-map`), `bible.json`에서 본문을 찾고(`verse-lookup`), 정식 이름으로 되돌려 보여주는(`format-ref`) 순수 로직 계층.

**먼저 읽는다** — POL-SCRIPTURE-001 · RULE-REF-001 · RULE-REF-002 · RULE-REF-003 · RULE-REF-004 · RULE-REF-005 · [CONTRACT-BIBLE-JSON](contracts/CONTRACT-BIBLE-JSON.md)

**코드** `src/entities/scripture/model/{ref-parser,book-map,format-ref}.ts` · `src/entities/scripture/api/{bible-lookup,verse-lookup,books-meta,bible-data}.ts` · 소비자: `src/features/scripture/insert/model/autocomplete.ts`, `src/widgets/scripture-browser/lib/browser-search.ts`
**테스트** `src/entities/scripture/model/__tests__/*.test.ts` · `src/entities/scripture/api/__tests__/*.test.ts` (5/5 자동 증거)

**같은 변경에서 함께 고친다**
1. **책 토큰 정규식이 세 곳에 있다** — `ref-parser.ts`, `autocomplete.ts`, `browser-search.ts`. 공유 상수가 없고 이미 서로 다르다([`drift.md`](drift.md) B12).
2. **66권 목록이 세 곳에 있다** — `book-map.ts`의 `ALIAS_TABLE`, `books-meta.ts`의 `BOOKS_META.nameKo`, `assets/bible.json`의 최상위 키. 교차 검증 테스트 없음(B13).
3. 테스트 `describe`/`it` 이름을 바꾸면 RULE-REF-002의 `verified_by` `#조각`도 같이 고친다 — 안 그러면 `check.mjs`가 실패한다.

**함정**
- ⚠️ **숫자로 시작하는 영어 책 17권이 파서에 도달하지 못한다**(B11). `book-map.test.ts`는 통과하는데 `parseRef`는 실패하는 구간이다.
- `1 John 1:1 `은 조용히 **요한복음**을 삽입한다(B10).
- 본문 조회는 all-or-nothing — 범위 끝 절이 없으면 통째로 `null`.
- 왜 외부 라이브러리 대신 자체 별칭 표인지는 기록이 없다(E9).

---

## 2. 에디터·인용 삽입

참조를 치고 space를 누르면 문단이 3분할되며 인용 블록이 끼어드는 기능. 트리거 감지 → 분할 → `citedRefs` 재계산 → 자동저장까지 한 묶음.

**먼저 읽는다** — POL-SCRIPTURE-001 · POL-NOTE-001 · RULE-EDIT-001 · RULE-EDIT-002 · RULE-EDIT-007 · RULE-EDIT-003 · RULE-EDIT-004 · RULE-EDIT-014 · RULE-EDIT-015 · RULE-EDIT-016 · RULE-EDIT-017 · RULE-EDIT-018 · RULE-EDIT-019 · [CONTRACT-DOMAIN-NOTE](contracts/CONTRACT-DOMAIN-NOTE.md) · [ADR-0001](decisions/ADR-0001-native-block-editor.md) · [ADR-0002](decisions/ADR-0002-space-trigger.md)

**코드** `src/widgets/note-editor/ui/{RichNoteEditor,EditorToolbar,EditorSkeleton,QuoteEditModal,SermonMetaHeader}.tsx`(앱에 연결된 WebView 에디터) · `src/widgets/note-editor/lib/{editor-bridges,toolbar-items,verse-bridge,verse-insert,doc-sync-bridge,rich-doc}.ts` · `editor-web/**`(WebView 번들 — 고치면 `pnpm editor:build`) · `src/widgets/note-editor/ui/{NoteEditor,ParagraphInput,QuoteBlock}.tsx`(네이티브 에디터, 미연결 — drift B32) · `src/widgets/note-editor/model/useNoteDraft.ts`(불러오기→자동저장→삽입을 폰·태블릿이 공유) · `src/widgets/note-editor/lib/list-blocks.ts`(글머리 목록) · `src/entities/note/lib/inline-marks.ts`(강조 토글·렌더 토큰) · `src/features/scripture/insert/model/{autocomplete,split-paragraph,insert-verse,replace-quote,scripture-field}.ts` · `src/features/note/autosave/model/useAutoSave.ts` · `src/entities/note/model/{cited-refs,citation}.ts` · `src/pages/note-editor/ui/NoteEditorPage.tsx` · `src/pages/note-editor/model/useSaveBeforeLeave.ts` · `src/widgets/note-editor/model/save-live.ts` · `src/pages/notes/ui/TabletWorkspace.tsx`
**테스트** `src/features/scripture/insert/model/__tests__/{autocomplete,insert-verse,replace-quote,scripture-field,split-paragraph}.test.ts` · `src/widgets/note-editor/lib/__tests__/{editor-formats,rich-doc,list-blocks,verse-insert}.test.ts` · `src/widgets/note-editor/ui/__tests__/EditorToolbar.test.tsx` · `src/entities/note/lib/__tests__/inline-marks.test.ts` · `src/entities/note/model/__tests__/cited-refs.test.ts` · `src/features/note/autosave/model/__tests__/useAutoSave-payload.test.ts` (15/19)

**같은 변경에서 함께 고친다**
1. **인용 블록은 `makeQuoteBlock`(`src/entities/note/model/citation.ts`) 한 곳에서만 만든다.** 인용의 모양(`status`·`editionId`)을 바꾸면 여기와 마크다운 파서(`src/entities/note/api/markdown-parse.ts`)를 같이 본다 — 파서는 형식 판별자 때문에 리터럴이 남아 있다.
2. 폰과 태블릿은 `useNoteDraft` 하나를 쓴다. 삽입·자동저장 동작을 바꾸면 그 훅에서 바꾸고, 두 화면이 각자 가진 것은 **삭제 순서**(flush→delete)와 오류 문구뿐이다.
3. 트리거 정규식을 고치면 `ref-parser.ts`도 함께(1번 영역 참조).
4. 동작을 바꿨으면 `rules/editor-insert.md`의 해당 블록을 같은 커밋에서.
5. **서식을 더하거나 빼려면 네 곳이 함께 움직인다** — `editor-bridges.ts`(스키마) · `rich-doc.ts`(변환) · `toolbar-items.ts`(버튼) · `editor-web/extensions.ts`("/" 메뉴). 끝나면 `pnpm editor:build`로 `editor-html.js`를 다시 만든다. 왕복은 `editor-formats.test.ts`가 본다(RULE-EDIT-019).

**함정**
- 자동완성 문법이 `parseRef`보다 좁다(B10).
- 브라우저에서 넣는 인용은 커서 자리가 아니라 **본문 맨 끝**에 붙는다(A21).
- 죽은 코드가 남아 있다 — `QuoteBlock`의 `loading`/`error`(B6). `pendingInsertRef`·`"newNote"`는 지웠다.
- 범위 인용은 붙여 써야 한다(`1:1-3`). space가 트리거라 `1:1 - 3`은 `1:1`에서 이미 확정된다.
- WebView 에디터에서 인용 카드는 **항상 최상위**여야 한다. 목록·인용문 안에 카드를 넣으면 화면에는 보여도 `docToBlocks`가 저장 때 버린다 — 확정 위치는 `verse-insert.ts`의 `verseShape`가 정한다(RULE-EDIT-001).
- 삽입 후 원본 참조 텍스트를 지우기로 한 이유는 기록이 없다(E5).
- **자동 증거 없음** — 캐럿 이동, backspace 병합, 힌트 칩, 인용 불변은 전부 수동(C3).

---

## 3. 노트 저장·DB 스키마

`notes` 테이블, 마이그레이션, `note-repo` 저장소 계층.

**먼저 읽는다** — POL-NOTE-001 · POL-PRIVACY-001 · RULE-NOTE-002 · RULE-NOTE-005 · RULE-NOTE-003 · [CONTRACT-DB-NOTES](contracts/CONTRACT-DB-NOTES.md) · [CONTRACT-DOMAIN-NOTE](contracts/CONTRACT-DOMAIN-NOTE.md) · [CONTRACT-NOTE-REPO](contracts/CONTRACT-NOTE-REPO.md) · [ADR-0005](decisions/ADR-0005-idempotent-migration.md) · [ADR-0006](decisions/ADR-0006-duplicated-schema.md)

**코드** `src/entities/note/api/{schema.sql,sqlite-note-repo.ts,migrate.ts}` · `src/entities/note/model/{types,note-repo}.ts` · `src/shared/lib/sqlite.ts`(연결·지연 열기) · `src/app/_layout.tsx`(마이그레이션 순서 조립)
**테스트** `src/entities/note/api/__tests__/{note-repo,note-repo-search,migrate,migrations}.test.ts` (6/8)
**스킬** `.claude/skills/db-schema-change/SKILL.md` — 체크리스트가 이미 있다. 그것부터.

**같은 변경에서 함께 고친다** (컬럼 하나를 더한다면)
1. `src/entities/note/api/schema.sql`의 `CREATE TABLE` **그리고** `src/entities/note/api/sqlite-note-repo.ts`의 `NOTE_SCHEMA_SQL` — 두 곳 다.
2. `src/entities/note/api/migrate.ts`의 `ADDED_NOTE_COLUMNS` — 빠뜨리면 **기존 사용자에게서만** 깨진다.
3. `src/entities/note/api/sqlite-note-repo.ts` 세 곳 — `Row` 타입, `rowToNote`, `create`·`restore`의 INSERT 목록, `update`의 `next` 병합 객체·UPDATE 문 컬럼 목록. 그리고 `src/entities/note/model/note-repo.ts`의 `NoteInput`/`NotePatch`. 조회는 전부 `SELECT *`라 손댈 것이 없고, 그래서 **컬럼을 빠뜨려도 읽기는 조용히 성공한다** — 빠진 필드는 `rowToNote`에서 `undefined`가 된다.
4. `src/entities/note/model/types.ts`의 `Note`.
5. 검색 대상이라면 `notes_fts` 컬럼 + 트리거 3개(두 파일 다).
6. `src/entities/note/api/markdown-{serialize,parse}.ts`의 frontmatter 매핑 — 빠뜨리면 그 필드가 내보내기에서 조용히 사라진다.
7. `src/entities/note/index.ts`에서 새 타입을 내보낸다 — 안 하면 화면에서 import할 수 없다.

**함정**
- ⚠️ **테스트가 검증하는 DDL이 프로덕션이 실행하는 DDL이 아니다**(B1·C1). `migrations.test.ts`는 `schema.sql`만 읽는다.
- `update`는 read-then-merge — `null`=비움, `undefined`=유지. 공통 헬퍼가 없어 새 필드마다 반복 구현해야 한다.
- `repo.delete`는 스냅샷을 반환하고 `repo.restore`가 그것을 되돌린다. **`restore`는 id·`created_at`을 보존**하므로 `create`의 발급 규칙 밖이다 — 컬럼을 더하면 `restore`의 INSERT 목록도 함께 고친다(RULE-NOTE-007).
- 왜 버전 테이블을 안 뒀는지는 기록이 없다(E11).

---

## 4. 검색

**먼저 읽는다** — POL-NOTE-003 · POL-NOTE-004 · RULE-NOTE-009 · RULE-SEARCH-001 · RULE-SEARCH-008 · RULE-SEARCH-003 · RULE-SEARCH-005 · RULE-SEARCH-002 · RULE-SEARCH-006 · RULE-SEARCH-007 · RULE-SEARCH-009 · RULE-NOTE-004 · RULE-NOTE-008 · [ADR-0031](decisions/ADR-0031-note-list-options.md) · [ADR-0030](decisions/ADR-0030-note-body-index.md) · [ADR-0008](decisions/ADR-0008-created-at-ordering.md)

**코드** `src/entities/note/api/sqlite-note-repo.ts`(`searchNotes`·`indexBody`) · `src/entities/note/lib/body-text.ts`(평문·미리보기) · `src/entities/note/api/migrate.ts`(`reindexNoteBodies`) · `src/entities/note/api/schema.sql`(FTS 트리거) · `src/features/note/search/model/useNoteSearch.ts` · `src/pages/notes/ui/NoteListOptions.tsx`(공용) · `src/pages/notes/ui/NotesPage.tsx`(폰) · `src/pages/notes/ui/{TabletWorkspace,NoteListSidebar}.tsx`(태블릿)
**테스트** `src/entities/note/api/__tests__/{note-repo-search,body-search}.test.ts` · `src/features/note/import/model/__tests__/import-note.test.ts` · `src/pages/notes/ui/__tests__/note-search.test.tsx` (9/9)

**같은 변경에서 함께 고친다**
1. FTS 트리거는 `src/entities/note/api/schema.sql`과 `src/entities/note/api/sqlite-note-repo.ts`(`NOTE_SCHEMA_SQL`) 양쪽에. 트리거 이름은 바꾸지 않는다([CONTRACT-DB-NOTES](contracts/CONTRACT-DB-NOTES.md)).
2. `notes`의 본문을 쓰는 새 경로를 만들면 `indexBody`도 부른다. 빠뜨리면 다음 실행까지 본문으로 못 찾는다.
3. `noteBodyText`를 바꾸면 이미 색인된 노트는 옛 평문 그대로다. 재색인 방법을 함께 정한다(ADR-0030 귀결).
4. 검색 범위를 바꾸면 placeholder 문구(폰·태블릿 두 곳)와 `docs/store/support.md`의 답변도.

**함정**
- 접두 `*`는 마지막 토큰에만 붙는다 — `주일 설교`에서 `주일`은 정확히 일치해야 한다.
- 같은 절이라도 삽입 경로에 따라 저장된 문자열이 달라 검색 결과가 갈린다(B4).
- 설교자 편수는 전체에서 세고 검색·필터·정렬 뒤에 200건을 자른다. 태블릿에서 현재 노트가 결과에 없어도 선택과 자동저장을 유지한다(RULE-SEARCH-004).

---

## 5. 마크다운 내보내기·가져오기

**먼저 읽는다** — POL-PORT-001 · POL-LICENSE-001 · RULE-MD-003 · RULE-MD-006 · RULE-MD-004 · RULE-NOTE-002 · [CONTRACT-MD-NOTE](contracts/CONTRACT-MD-NOTE.md) · [ADR-0003](decisions/ADR-0003-sqlite-markdown-hybrid.md) · [ADR-0009](decisions/ADR-0009-bible-source.md)

**코드** `src/entities/note/api/markdown-{serialize,parse}.ts` · `src/features/note/export/model/export-note.ts` · `src/features/note/import/model/{import-note,import-decision,use-note-import}.ts`
**테스트** `src/entities/note/api/__tests__/{serialize,roundtrip,rich-blocks}.test.ts` · `src/features/note/import/model/__tests__/import-decision.test.ts` (6/8)

**같은 변경에서 함께 고친다**
1. `markdown-serialize.ts`와 `markdown-parse.ts`는 **거울 쌍**이다 — `(KRV)` 리터럴 ↔ `VERSE_HEADER` 정규식, `- [x]` ↔ TODO 정규식, `#` ↔ HEADING 정규식. 한쪽 토큰을 바꾸면 반대쪽도.
2. `src/features/note/import/model/import-note.ts`의 `repo.create` **그리고** `repo.update` — 둘 다. 하나만 고치면 신규 삽입과 덮어쓰기 중 한쪽만 새 필드를 반영한다.
3. 내보내기 페이로드는 `useNoteDraft().snapshot()`이 만든다. 폰·태블릿 `handleExport`는 그것을 `repo.findById` 결과에 덮어씌우는 두 줄이다.
4. **비대칭 주의** — `markdown-serialize.ts`의 `blockToMarkdown`은 exhaustive switch라 새 블록 타입에서 컴파일 에러가 나지만, `markdown-parse.ts`의 `parseBody`는 정규식 나열이라 **복원 코드를 빠뜨려도 컴파일러가 안 잡는다.**

**함정**
- ⚠️ **덮어쓰기가 없는 필드를 지운다**(B16) — `parse.ts`가 `null`을 돌려주고 `repo.update`에서 `null`은 "비움"이다.
- ⚠️ **가져온 노트가 작성 시각을 잃는다**(B17) — 목록 맨 위로 올라온다.
- `roundtrip.test.ts`는 이름과 달리 `note-repo.ts`를 지나지 않는다(C6). 위 둘이 잡히지 않는 이유다.
- `import-note.ts`·`export-note.ts`에는 테스트가 아예 없다(C8).
- `(KRV)`는 잘못된 이름이지만 파서의 판별자라 못 바꾼다(B5). 파서는 이 헤더를 번들 판본(`LEGACY_CITATION_EDITION_ID`)으로 읽는다 — 마크다운은 `editionId`를 싣지 않는다.
- `markdownToNote`는 참조 해석기를 **주입받는다**(`{ resolveRef: parseRef }`). 노트 엔티티가 성경 엔티티를 import하지 못하기 때문이다.
- `schemaVersion`은 쓰기만 하고 읽지 않는다.

---

## 6. 성경 리더

같은 `BibleReader`가 홈(읽기 전용)·에디터 모달·태블릿 패널 세 진입점에 재사용된다.

**먼저 읽는다** — POL-SCRIPTURE-002 · RULE-BIBLE-001 · RULE-BIBLE-002 · RULE-BIBLE-003 · RULE-BIBLE-004 · RULE-BIBLE-006 · RULE-BIBLE-008 · [CONTRACT-NOTE-REPO](contracts/CONTRACT-NOTE-REPO.md) · RULE-UI-001 · [CONTRACT-BIBLE-JSON](contracts/CONTRACT-BIBLE-JSON.md) · [ADR-0011](decisions/ADR-0011-bible-entrypoints.md)

**코드** `src/widgets/scripture-browser/**` · `src/pages/notes/ui/{BiblePanel,BibleLookupPanel}.tsx` · `src/pages/bible-reader/ui/BibleReaderPage.tsx`
**테스트** `src/entities/scripture/api/__tests__/books-meta.test.ts` · `src/widgets/scripture-browser/lib/__tests__/{browser-search,level-from-ref}.test.ts` · `src/widgets/scripture-browser/ui/__tests__/BibleReader.test.tsx` · `src/pages/note-editor/ui/__tests__/verse-note-links.test.tsx` · `src/entities/note/api/__tests__/note-repo.test.ts`

**같은 변경에서 함께 고친다**
1. 책 이름은 `src/entities/scripture/api/books-meta.ts`(삽입용)와 `src/entities/scripture/model/book-map.ts`(표시용) 두 표에서 온다 — 어긋나면 **넣은 참조와 보이는 참조가 달라진다**(B13).
2. 삽입 로직은 `useNoteDraft().insertRef` 하나다. 세 진입점(홈 리더·에디터 시트·태블릿 패널)은 콜백을 넘길 뿐이다.
3. `lastBibleRef`의 `"{BookCode} {chapter}"` 포맷에 의존한다 — 만드는 `src/widgets/scripture-browser/model/useBiblePosition.ts`, 쪼개는 `src/widgets/scripture-browser/lib/browser-search.ts`, 에디터 모달·태블릿 패널에서 쓰는 `src/widgets/scripture-browser/lib/level-from-ref.ts`. 홈 전체화면은 매번 책 목록부터 시작한다(RULE-BIBLE-003). [CONTRACT-SETTINGS-FILE](contracts/CONTRACT-SETTINGS-FILE.md)에도 기록돼 있다. `src/features/settings/change/model/settings-validator.ts`는 **포맷을 검사하지 않는다** — 문자열이기만 하면 통과시키므로, 포맷을 깨도 저장·복원 단계에서는 아무 경고가 없다.
4. 900px는 `src/shared/lib/useResponsiveLayout.ts`의 `TABLET_BREAKPOINT` 한 곳이다.

**함정**
- 절까지 입력해도 **장까지만** 이동한다(A19). 삽입 결과는 배너로 알린다(A20).
- 리더 컴포넌트는 `className` 토큰으로 색을 받는다(ADR-0025). 하드코딩 색은 남아 있지 않다 — 새로 넣지 않는다(B9).
- "최근" 칩은 하드코딩 상수다(D5).
- `BibleLookupPanel`은 문서에 없던 **네 번째** `citedRefs` 표기 경로다(B4).
- RULE-BIBLE-006에는 자동 증거가 없다 — 붙어 있던 테스트가 실제로 그 코드를 지나지 않았다(C7).

---

## 7. UI·테마·레이아웃·접근성

설정 화면의 조작 UI는 `src/shared/ui/{Button,IconButton,SettingRow}.tsx`를 쓴다. 사용 예시와 실기기 검수 항목은 `src/shared/ui/README.md`에 있다.

**먼저 읽는다** — POL-A11Y-001 · RULE-SET-003 · RULE-UI-001 · RULE-SET-002 · RULE-UI-002 · [CONTRACT-SETTINGS-FILE](contracts/CONTRACT-SETTINGS-FILE.md) · [ADR-0010](decisions/ADR-0010-variation-theming.md) · [ADR-0004](decisions/ADR-0004-settings-file.md)

**코드** `src/shared/ui/{ThemeProvider,AppHeader,HeaderControls,SwipeToDelete,ActionBannerHost}.tsx` · `src/features/settings/change/model/{settings-store,settings-validator,settings-persist,useSettingsPersistence}.ts` · `src/shared/config/theme-options.ts` · `src/shared/lib/{feedback,useResponsiveLayout}.ts` · `src/pages/settings/ui/{SettingsPage,ThemeSettingsPage}.tsx` · `src/widgets/note-editor/lib/editor-theme.ts` · `src/pages/notes/ui/**`
**테스트** `src/features/settings/change/model/__tests__/{settings-validator,settings-store}.test.ts` · `src/shared/lib/__tests__/feedback.test.ts` (4/6, RULE-UI는 **0/6**) · `node scripts/check-classnames.mjs`(소스의 className이 전부 번들에 컴파일됐는지 — uniwind는 모르는 클래스를 조용히 버린다)

**같은 변경에서 함께 고친다**
1. ⚠️ **설정 허용값은 축마다 배열 하나에만 더한다** — `fontScale`·`themePreference`는 `src/features/settings/change/model/settings-store.ts`의 `FONT_SCALE_OPTIONS`·`THEME_PREFERENCES`, `variation`·`blockStyle`·`fontFamily`·`accentChoice`는 `src/shared/config/theme-options.ts`의 `*_OPTIONS`. 유니온 타입·`settings-validator.ts`의 `ALLOWED_*`·설정 화면 선택지가 모두 여기서 파생된다(B15 해소). 옵션 배열은 React가 없는 `src/shared/config`에 둔다 — 검증기가 런타임에 import한다. `settings-store.ts`의 기본값 `1.2`는 그대로 둔다.
2. `accentChoice`의 hex는 저장되는 사용자 데이터다. 팔레트 `accent`와 값이 같아도 따라 바꾸지 않는다 — 바꾸면 구 hex를 저장한 사용자가 다음 실행에 `default`로 리셋된다(B26).
3. 테마는 `ThemeProvider settings={…}` prop으로 받는다. 설정 필드가 테마에 영향을 주면 `ThemeSettings` 타입에도 넣는다.
4. [CONTRACT-SETTINGS-FILE](contracts/CONTRACT-SETTINGS-FILE.md)의 스키마 표와 `rules/settings-theme.md`도 같은 커밋에서.

**함정**
- **색은 `variation`만으로 결정된다.** `themePreference`는 아무 영향이 없고 설정 화면에도 없다. OS 다크모드를 따라가지 않는다.
- 새 설정 필드는 **개별 폴백** 쪽으로. 전체 거부는 `fontScale`·`themePreference`뿐이다.
- 태블릿에는 메타 헤더 → 본문 포커스 핸드오프가 없다(B7).
- 팔레트에 구 필드와 신 토큰이 공존한다(B9). 화면은 전부 `className`이고 `useTheme().colors`는 아이콘 `color` prop·Animated·서드파티에만 남아 있다(ADR-0025).
- **이 영역은 자동 증거가 전혀 없다**(C3). 그래서 RULE-UI-*는 전부 `SHOULD`다.

---

## 7-1. 디자인 시스템·Figma

**먼저 읽는다** — [ADR-0025](decisions/ADR-0025-tailwind-uniwind-tokens.md)(className으로 쓰는 법·클래스 표) · [ADR-0023](decisions/ADR-0023-figma-design-system-structure.md) · [ADR-0010](decisions/ADR-0010-variation-theming.md) · [rules/layout-a11y.md](rules/layout-a11y.md)(RULE-UI-004·005) · [drift.md](drift.md) B27~B31 · E19 · E21 · E22

**코드** `docs/design-system/figma-plugin/*` (플러그인) · `apps/ch-life/src/shared/ui/ThemeProvider.tsx` (팔레트 원본 + uniwind 브리지) · `apps/ch-life/src/global.css`(수치 토큰) · `apps/ch-life/src/theme.colors.css`(생성됨) · `apps/ch-life/metro.config.js`
**테스트** `src/shared/ui/__tests__/ThemeProvider.test.tsx` — variation→테마 이름, accent 덮어쓰기, ×fontScale이 uniwind로 넘어가는지, 타입 스케일 세 곳이 같은지 · `node scripts/check-classnames.mjs` — 소스의 className이 전부 번들에 있는지(오타는 다른 어떤 검사에도 안 걸린다)

**같은 변경에서 함께 고친다**
1. **색 토큰을 더하면** `ThemeProvider.tsx` 팔레트 4개 + `extract-colors.py`의 `FIELDS` → `python3 docs/design-system/figma-plugin/extract-colors.py`. `tokens.colors.*`와 `theme.colors.css`가 같이 나온다. CSS를 손으로 고치지 않는다.
2. **타입 스케일을 바꾸면 세 곳** — `primitives.js`의 text/size 여섯 줄 · `src/global.css`의 `--text-*` · `ThemeProvider.tsx` `TEXT_SCALE`. 하나라도 빠뜨리면 `ThemeProvider.test.tsx`가 실패한다(B31).
3. `global.css`는 `src/` 루트를 떠나면 안 된다 — Tailwind가 그 폴더 아래만 스캔한다.

**토큰의 정본은 Figma다**([E19](drift.md)). 코드에서 뽑아 부트스트랩했지만 이후로는 Figma가 앞선다 — `CLAUDE.md`의 "구현 코드가 최종 판정 기준"에 대한 **명시적 예외**이고, 절차는 아직 확정되지 않았다([E21](drift.md)).

**컴포넌트를 더하기 전에 층위와 등급을 정한다.** 층위(Atom/Molecule/Organism)는 보드를 나누고, 등급(`code`/`proposed`/`planned`)은 이름 접두사가 된다. 판정 규칙은 [ADR-0023](decisions/ADR-0023-figma-design-system-structure.md)에 있다 — 매번 다시 논쟁하지 않는다.

**이름을 바꾸거나 합칠 때는 순서가 있다.** ⑴ RN에 실제 공유 컴포넌트를 뽑고 ⑵ 호출부를 전부 바꾸고 ⑶ 그 다음에 Figma를 정리한다. Figma를 먼저 정리하면 배치된 인스턴스가 끊긴다.

**고치고 나면** `node docs/design-system/figma-plugin/build.mjs` → `node docs/design-system/figma-plugin/stub-test.mjs`. 스텁이 페이지 한도·보드 범위·컴포넌트 id 안정성·사양 자기모순을 대조한다.

---

## 8. 릴리스·개발 하네스

**먼저 읽는다** — POL-RELEASE-001 · [POL-RELEASE-002](policy/POL-RELEASE.md) · [POL-RELEASE-003](policy/POL-RELEASE.md) · [rules/release.md](rules/release.md)(RULE-OTA-001~010) · [CONTRACT-RELEASE](contracts/CONTRACT-RELEASE.md) · [ADR-0013](decisions/ADR-0013-release-path.md) · [ADR-0016](decisions/ADR-0016-cold-launch-apply.md) · [ADR-0014](decisions/ADR-0014-worktree-workflow.md) · [ADR-0022](decisions/ADR-0022-store-update-notice.md)

**번들을 발행하기 전에는 [rules/release.md](rules/release.md)를 먼저 본다.** 오프라인이 기본인 앱에 OTA를 얹었기 때문에, 다른 앱에서는 안전한 변경이 여기서는 되돌릴 수 없는 변경이 된다.

**코드** `app.config.ts` · `eas.json` · `.npmrc` · `hot-updater.config.ts` · `src/app/_layout.tsx` · `scripts/{deploy-ota,sync-store-versions}.mjs` · `src/features/app-update/notice/model/{compare-version,latest-store-version,store-link}.ts` · `src/features/app-update/notice/ui/StoreUpdateDialog.tsx` · `src/shared/config/version.ts` · `website/app-version.json` · `.github/workflows/{ci,eas-update,eas-build,eas-submit,pages}.yml`
**스킬** `.claude/skills/eas-release/SKILL.md`(릴리스), `.claude/skills/start-feature/SKILL.md`(새 작업)
**테스트** `src/features/app-update/notice/model/__tests__/{compare-version,latest-store-version}.test.ts` — 이 영역의 **유일한** 자동 증거다. CI는 `typecheck`/`lint`/`test:ci`만 돌고 `eas.json`이나 `app.config.ts`는 열어 보지 않는다.

**같은 변경에서 함께 고친다**
1. `eas.json`은 [CONTRACT-RELEASE](contracts/CONTRACT-RELEASE.md)의 `implemented_by`에 올라 있다 — 동작을 바꾸면 같은 커밋에서 계약도.
2. **고정 식별자 표는 손으로 옮겨 적은 사본이다.** EAS project UUID는 `app.config.ts`에 두 번, 계약 표에 세 번째로 있다. `bundleIdentifier`·`scheme`·채널 이름도 같다.
3. **버전이 사는 자리가 셋이다** — `app.config.ts`의 `version`(스토어), `src/shared/config/version.ts`의 `OTA_RELEASE`(번들 순번, 스토어 버전이 오르면 0으로), `website/app-version.json`(앱이 읽는 최신 스토어 버전). 앞의 둘은 릴리스 PR에서 관리하고, 셋째는 Pages 배포 때 공개 스토어에서 자동으로 읽는다([`RULE-OTA-010`](rules/release.md)).
4. `version`을 올리는 것과 새 빌드를 내는 것은 한 세트다.
5. `eas.json`에 프로필을 더하면 두 워크플로의 `options` 드롭다운도.

**함정**
- ⚠️ OTA는 `updateStrategy: "appVersion"` — **`version`만 올리고 OTA를 쏘면 아무에게도 안 닿는다.**
- ⚠️ **Firebase 설정 파일(`GoogleService-Info.plist`·`google-services.json`)은 gitignore 대상이다**([ADR-0029](decisions/ADR-0029-firebase-analytics.md)). 로컬 빌드는 `apps/ch-life/`에 두고, EAS 빌드 서버는 file 환경변수 `GOOGLE_SERVICE_INFO_PLIST`·`GOOGLE_SERVICES_JSON`으로 받는다. file 변수는 `eas build`를 부르는 CI 러너에는 내려오지 않으므로 `app.config.ts`는 파일이 없으면 경로를 비우고, 빌드 서버(`EAS_BUILD`)에서만 없을 때 던진다. Firebase 네이티브 SDK는 OTA로 못 넣는다 — 스토어 빌드와 한 세트.
- `.npmrc`의 `node-linker=hoisted`가 없으면 번들이 깨진다. **CI는 이걸 못 잡는다.**
- `appVersionSource: "remote"` ↔ 동적 `app.config.ts` ↔ `autoIncrement` 3자 결합. 깨지면 EAS 서버 단계에서야 실패한다(커밋 `769fe51`).
- **`hot-updater`가 이제 정본이다**(`30b6a60`, PR #14). `expo-updates`는 제거됐다. ⚠️ **스토어의 1.0.1은 `expo-updates` 바이너리라 OTA가 닿지 않는다** — 1.0.1 사용자에게 뭔가 보내려면 새 스토어 빌드뿐이다. OTA 워크플로는 시크릿/변수 7개를 `test -n`으로 검사하므로 하나만 없어도 잡이 실패한다.
- ⚠️ **번들은 한 칸만 되돌아가고 스키마는 되돌아가지 않는다.** 컬럼 삭제·개명, 새 `BlockNode` 타입은 OTA로 내보내면 안 된다([RULE-OTA-008](rules/release.md), [RULE-OTA-009](rules/release.md)).
- ⚠️ **오프라인 기기는 중간 번들을 전부 건너뛴다.** 번들이 순서대로 적용된다는 전제로 마이그레이션이나 데이터 이관을 설계하면 그 기기에서 깨진다([RULE-OTA-004](rules/release.md)).
- 서버에서 번들을 내려도(`bundle disable`) 오프라인 기기에는 닿지 않고, 닿아도 적용은 다음 콜드 런치다. **롤백 소요 시간에 하한이 없다**([ADR-0016](decisions/ADR-0016-cold-launch-apply.md)).
- `app-version.json`은 Pages 배포 때 공개 스토어에서 갱신되므로, 심사 중인 버전을 미리 안내하지 않는다. Pages는 6시간마다 동기화한다.
- 워크트리는 `.worktrees` 아래에 두라고 문서에 적혀 있으나 실제 위치가 다를 수 있다 — 시작 전에 `git worktree list`로 확인한다.

---

## 9. 말씀 지도

저장된 노트의 본문·인용을 검토된 사건 범위에 연결해 시대별 장소와 관련 노트를 보여 주는 기능. 연결은 저장하지 않고 열 때마다 파생한다. **지금은 데이터·연결 로직까지만 있고 화면·진입점은 없다.**

**먼저 읽는다** — POL-NOTE-003 · RULE-MAP-001 · RULE-MAP-004 · [CONTRACT-NOTE-REPO](contracts/CONTRACT-NOTE-REPO.md)(`listRefSummaries`) · RULE-SEARCH-001(지도는 FTS가 아니라 `scripture`·`citedRefs`를 읽는다)

**코드** `src/features/scripture/map/{model,api}/**`(타입·연결·무결성 검증·시드 데이터) · `src/pages/scripture-map/model/useScriptureMap.ts`(전체 기록 조회 훅) · `src/entities/note/api/sqlite-note-repo.ts`(`listRefSummaries`)

**테스트** `src/features/scripture/map/model/__tests__/{match-notes,map-data}.test.ts` · `src/pages/scripture-map/model/__tests__/useScriptureMap.test.tsx` · `src/entities/note/api/__tests__/note-repo.test.ts`(`listRefSummaries`)

**같은 변경에서 함께 고친다**
1. 연결 규칙(`match-notes.ts`)을 바꾸면 `RULE-MAP-001`과 `match-notes.test.ts`를 함께 고친다.
2. 장소·사건·시대를 더하면 `places.json`·`scenes.json`·`periods.json`을 함께 고치고 근거(`source`·`basis`)를 남긴다. `map-data.test.ts`가 무결성과 출처를 본다.
3. `NoteRepo`의 `listRefSummaries`를 고치면 `CONTRACT-NOTE-REPO`와 `RULE-MAP-004`를 함께 고친다.

**함정**
- 시대는 **사건의 시대**다. 책의 구약/신약 분류로 장소를 정하지 않는다.
- 같은 좌표의 두 시대 장소(`jerusalem-temple-kingdom`·`jerusalem-temple-ministry`)는 좌표를 흩뜨리지 않는다. 시대가 달라도 좌표를 옮기지 않는다.
- `source`에 OpenBible 외 출처를 인용하면 그 이용 조건을 앱에서 고지해야 한다. 고지 화면이 아직 없으므로 지금은 OpenBible(CC BY 4.0) 근거만 쓴다.

---

## 10. 설교 녹음

**먼저 읽는다** — RULE-AUDIO-001 · RULE-AUDIO-002 · RULE-AUDIO-003 · RULE-AUDIO-004 · RULE-AUDIO-005 · [ADR-0032](decisions/ADR-0032-sermon-recording.md)

**코드** `src/features/note/record/**` · `src/widgets/note-editor/lib/{audio-bridge,rich-doc}.ts` · `src/app/_layout.tsx` · `app.config.ts`
**테스트** `src/features/note/record/model/__tests__/{files,adts-to-m4a}.test.ts` · `src/widgets/note-editor/lib/__tests__/audio-bridge.test.ts`

**같은 변경에서 함께 고친다**
1. `audio-bridge.ts`를 고치면 `pnpm editor:build`.
2. 저장 위치를 바꾸면 `app.config.ts`의 백업 제외 규칙과 `docs/legal/privacy-policy.md`도.

**함정**
- `expo-audio`를 정적 import하지 않는다 — 모듈이 없는 설치본에서 앱이 죽는다(RULE-AUDIO-001).
- 녹음 중에 `setAudioModeAsync({ allowsRecording: false })`를 부르면 iOS 녹음이 멈춘다.
- Android는 `shouldPlayInBackground: false`면 화면을 끌 때 녹음을 일시정지한다.

---

## 여기 없는 작업이라면

폴더 인덱스로 간다 — [`policy/`](policy/index.md) · [`rules/`](rules/index.md) · [`contracts/`](contracts/index.md) · [`decisions/`](decisions/index.md).

그리고 **이 문서에 항목을 하나 더한다.** 다음 사람이 같은 탐색을 반복하지 않도록.
