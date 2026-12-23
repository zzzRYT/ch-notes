# 어긋난 것들 (drift ledger)

이 문서는 **정본(구현)과 다른 모든 것의 목록**이다. 계획 문서와의 차이, 구현 내부의 모순, 테스트가 실제로 검증하지 않는 것, 공개 문서와의 충돌, 그리고 이유를 알 수 없어 사용자 확인이 필요한 항목을 모았다.

여기 있는 항목은 대부분 결함이 아니다. 대부분은 **기록되지 않은 채 내려진 결정**이다. 이 문서의 목적은 그것들을 눈에 보이게 만드는 것이다.

---

## A. 계획 문서 ↔ 구현

`DESIGN.md`(2026-05-10)와 `docs/plans/2026-05-17-ch-life-v1-spec.md`는 역사 기록이다. 아래 항목에서 **구현이 정본이다.**

| # | 계획 | 구현 | 기록 |
|---|---|---|---|
| A1 | 리치 에디터 `@10play/tentap-editor`(WebView) | 네이티브 블록 에디터 | [`ADR-0001`](decisions/ADR-0001-native-block-editor.md) |
| A2 | `Tab`으로 확정, `Esc`로 취소 | space/개행으로 확정, 취소 없음 | [`ADR-0002`](decisions/ADR-0002-space-trigger.md) |
| A3 | 커서 옆 인라인 칩 | 화면 하단 고정 힌트 칩, 탭 불가 | [`RULE-EDIT-005`](rules/editor-insert.md) |
| A4 | 자동완성 삽입 후 **원본 참조 텍스트 유지** | 원본 텍스트 제거 | [`RULE-EDIT-002`](rules/editor-insert.md) — 근거 미기록 |
| A5 | 인용 블록 3상태(Loading/Loaded/Error) | 항상 loaded, 나머지는 도달 불가 | [`RULE-EDIT-007`](rules/editor-insert.md) |
| A6 | 설정은 MMKV | `settings.json` 파일 | [`ADR-0004`](decisions/ADR-0004-settings-file.md) |
| A7 | 목록 정렬 `updatedAt DESC` | `created_at DESC` | [`ADR-0008`](decisions/ADR-0008-created-at-ordering.md) |
| ~~A8~~ | ~~FTS에 `body_text` 색인~~ | **해소(2026-12-22, #86)** — 계획대로 본문 평문을 색인한다 | [`ADR-0030`](decisions/ADR-0030-note-body-index.md) |
| A9 | FTS `content='notes'` 외부 콘텐츠 테이블 | 독립 테이블 + 트리거 3개 | [`CONTRACT-DB-NOTES`](contracts/CONTRACT-DB-NOTES.md) |
| A10 | 개역한글 1961, 공공도메인 | Open Bible 한국어판, CC BY-SA 4.0 | [`ADR-0009`](decisions/ADR-0009-bible-source.md) |
| A11 | ref 파서는 `bible-passage-reference-parser` + 한국어 어댑터 | 의존성 없는 자체 별칭 표 | [`RULE-REF-002`](rules/scripture-ref.md) — 근거 미기록 |
| A12 | `id`는 ULID | 36진수 타임스탬프+난수 20자 | [`RULE-NOTE-003`](rules/note-persistence.md) |
| A13 | `Verse.translation` 필드로 번역본 확장 대비 | 필드 없음 | [`CONTRACT-DOMAIN-NOTE`](contracts/CONTRACT-DOMAIN-NOTE.md) |
| A14 | 테마 = 시스템/라이트/다크 | 4가지 변형, OS 다크모드 미추종 | [`ADR-0010`](decisions/ADR-0010-variation-theming.md) |
| A15 | 외장 키보드 단축키 5개 (`DESIGN.md` 성공 기준) | 없음 | [`ADR-0015`](decisions/ADR-0015-no-keyboard-shortcuts.md) |
| A16 | import 시 `schemaVersion` 불일치 거부 | 값을 쓰기만 하고 읽지 않음 | [`RULE-MD-007`](rules/share-markdown.md) |
| A17 | 전체 백업 zip export/import | 없음 | [`RULE-MD-008`](rules/share-markdown.md) |
| A18 | 시스템 공유로 `.md` 열기(iOS `LSItemContentTypes` / Android intent-filter) | 없음 — 파일 선택 가져오기만 | [`RULE-MD-008`](rules/share-markdown.md) |
| A19 | 성경 검색 `골 3:20` 입력 시 20절로 스크롤+강조 | 장까지만 이동 | [`RULE-BIBLE-002`](rules/bible-reader.md) |
| A20 | 절 삽입 시 토스트 "추가됨" | 해소 — useNoteDraft.insertRef가 성공·실패 배너를 표시 | [`RULE-BIBLE-007`](rules/bible-reader.md) |
| A21 | 브라우저 삽입은 **커서 위치**에 | 본문 맨 끝에 추가 | [`RULE-BIBLE-006`](rules/bible-reader.md) |
| A22 | import 충돌 모달에 "모두 적용" 체크박스 | 없음(파일 한 개씩) | [`RULE-MD-006`](rules/share-markdown.md) |
| A23 | 노트 카드에 인용 ref 칩 최대 3개 | 설교자·생명양식 표시로 대체 | [`RULE-NOTE-008`](rules/note-persistence.md) |
| A24 | 첫 실행 시 성경 데이터를 SQLite/MMKV로 이관 | JSON을 메모리에 상주 | [`CONTRACT-BIBLE-JSON`](contracts/CONTRACT-BIBLE-JSON.md) |

## B. 구현 내부의 모순·중복

의도된 설계가 아니라, 고치지 않으면 언젠가 조용히 깨지는 지점이다.

### B1. 스키마 DDL이 두 곳에 있고 이미 다르다
`apps/ch-life/src/entities/note/api/sqlite-note-repo.ts`의 `NOTE_SCHEMA_SQL`에만 `DROP INDEX IF EXISTS idx_notes_updated_at`가 있고 `schema.sql`에는 없다. 프로덕션은 인라인을, 테스트는 파일을 쓴다. → [`ADR-0006`](decisions/ADR-0006-duplicated-schema.md)

### B2. ~~900px 분기 상수가 두 곳에 복제~~ (2026-09-20 해소)
FSD 전환([`ADR-0024`](decisions/ADR-0024-fsd-ddd-architecture.md))에서 `apps/ch-life/src/shared/lib/useResponsiveLayout.ts`의 `TABLET_BREAKPOINT` 하나로 합쳤다. 목록 화면도 그 상수를 읽는다. → [`RULE-UI-001`](rules/layout-a11y.md)

### B3. ~~`makeId()`가 두 곳에 복제~~ (2026-09-20 해소)
`apps/ch-life/src/entities/note/lib/make-id.ts` 하나를 저장소와 마크다운 파서가 같이 쓴다. → [`RULE-NOTE-003`](rules/note-persistence.md)

### B4. `citedRefs` 표기가 경로마다 다르다
자동완성은 사용자가 친 그대로(`창1:1`), 브라우저 삽입은 정식 이름(`창세기 1:1`), 가져오기는 파일에 있던 값. 화면에는 모두 정식 이름으로 보이지만 **검색 결과가 달라진다.** → [`RULE-SEARCH-005`](rules/search.md)

### B5. `(KRV)` 표식이 데이터를 잘못 이름 붙인다
마크다운 인용 머리줄의 `(KRV)`는 개역한글을 쓰려던 시절의 잔재다. 실제 데이터는 Open Bible 한국어판. 그러나 이 문자열이 파서의 판별자라 바꾸면 기존 파일을 못 읽는다. → [`RULE-MD-003`](rules/share-markdown.md)

### B6. 도달할 수 없는 코드
- `QuoteBlock`의 `loading` / `error` 분기 — 생성하는 경로가 없다.
- ~~`InsertMode`의 `"newNote"`~~, ~~`app-store`의 `pendingInsertRef` / `requestInsertRef`~~, ~~`currentNoteId`~~ — 2026-09-20 FSD 전환에서 지웠다([`ADR-0011`](decisions/ADR-0011-bible-entrypoints.md) 이후 사문이었다).
- `settings.lastOpenedNoteId` — 읽는 곳이 없다. 파일 형식 호환 때문에 `Settings` 타입에는 남긴다([`CONTRACT-SETTINGS-FILE`](contracts/CONTRACT-SETTINGS-FILE.md)).
- `settings.themePreference` — 색에 영향을 주지 않는다([`RULE-SET-003`](rules/settings-theme.md)).
- `repo.delete` — UI에서 호출되지 않는다([`RULE-NOTE-007`](rules/note-persistence.md)).

### B7. 태블릿에는 메타 헤더 → 본문 포커스 핸드오프가 없다
`TabletWorkspace`는 `SermonMetaHeader`에 `onSubmitLast`를 넘기지 않는다. 폰에서는 되고 태블릿에서는 안 되는 동작이다. → [`RULE-UI-002`](rules/layout-a11y.md)

### B8. ~~태블릿 검색과 폰 검색이 다른 구현~~ (2026-12-22 해소, #86)
태블릿 사이드바가 미리 불러온 200건을 부분 문자열로 거르던 메모리 필터를 지우고 폰과 같은 `useNoteSearch` → `repo.searchNotes`를 쓴다. 태블릿에서 되던 **단어 중간 일치는 없어졌다** — `설교`로 `주일설교`를 찾던 사용자에게는 줄어든 동작이다. → [`RULE-SEARCH-001`](rules/search.md), [`RULE-SEARCH-002`](rules/search.md)

### B9. 테마 토큰이 두 세대 공존
`ThemeProvider`의 팔레트에 남은 구 필드와 신 토큰(`ink/paper/rule/ink2..4`)이 일부 공존한다. **완전히 중복된 네 필드는 2026-10-07에 제거했다** — `surface→paper`, `text→ink`, `line→rule`, `quoteBar→ink4`. 네 변형에서 각 값이 같아 색 변화는 없다.

~~성경 리더 계열 컴포넌트(`BibleReader`/`VerseList`/`BibleBrowser`/`ChapterGrid`)와 `SwipeToDelete`는 테마를 쓰지 않고 하드코딩된 색(`#f4f4f4`, `#222`)을 썼고, 성경 본문은 항상 16px 고정이었다 → 다크 변형에서 이 화면들만 밝았다.~~ **하드코딩 부분은 해소(2026-09-20)** — [`ADR-0025`](decisions/ADR-0025-tailwind-uniwind-tokens.md) 전면 적용으로 다섯 파일 전부 `bg-chip-bg`·`text-ink`·`border-rule`·`bg-err-bar` 토큰을 쓰고, 본문은 `text-body-large`로 fontScale을 받는다. `useTheme().colors`는 이제 아이콘 `color` prop·Animated·서드파티(`KeyboardAwareScrollView`) 배경에만 쓰인다.

남은 필드도 관계가 균일하지 않아 계속 둔다. `bg`는 `paper`와 네 변형 중 하나만 같고, `subtle`은 `ink2`와 네 변형 모두 다르다. `chipBg`는 대응 토큰이 없고, `chipText`는 `ink2`와 두 변형에서만 같으며, `accentText`도 대응 토큰이 없다. 전수 census는 [`docs/design-system/2026-09-06-token-and-component-survey.md`](../docs/design-system/2026-09-06-token-and-component-survey.md) 1절.

### B10. 자동완성 문법이 `parseRef` 문법과 어긋난다
`useAutocomplete`의 트리거 패턴은 영어 책 토큰을 `[A-Za-z]{2,20}`으로 잡아 **숫자로 시작하는 책 이름을 표현하지 못한다.** `parseRef`는 `[A-Za-z][A-Za-z\s]{0,20}`이라 공백을 허용하지만 역시 선행 숫자는 못 받는다. 결과:

| 입력 | 트리거가 잘라내는 것 | 삽입되는 구절 |
|---|---|---|
| `1 John 1:1 ` | `John 1:1` | **요한복음** 1:1 (틀림) |
| `2 John 1:1 ` | `John 1:1` | **요한복음** 1:1 (틀림) |
| `1 Peter 1:1 ` | `Peter 1:1` | 없음 (조용히 무시) |

**틀린 구절을 조용히 삽입한다**는 점에서 단순 미지원보다 나쁘다. 한국어 표기(`요일 1:1`)는 정상. → [`RULE-EDIT-001`](rules/editor-insert.md)

### B11. `parseRef`가 숫자로 시작하는 영어 책 이름을 못 받는다
`ref-parser.ts`의 책 토큰은 `[A-Za-z][A-Za-z\s]{0,20}` — **첫 글자가 숫자면 매치 자체가 실패**한다. 별칭 표에는 있지만 파서에 도달하지 못하는 책이 **17권**이다: `1Sa 2Sa 1Ki 2Ki 1Ch 2Ch 1Co 2Co 1Th 2Th 1Ti 2Ti 1Pe 2Pe 1Jn 2Jn 3Jn`. `resolveBookCode`는 정상 매핑하므로 `book-map.test.ts`는 통과하고, `ref-parser.test.ts`에는 이 케이스가 없다. B10은 이 결함의 특수한 결과다. → [`RULE-REF-002`](rules/scripture-ref.md)

### B12. 책 토큰 정규식이 세 곳에 복제되어 서로 다르다
| 파일 | 영문 책 토큰 |
|---|---|
| `entities/scripture/model/ref-parser.ts` | `[A-Za-z][A-Za-z\s]{0,20}` |
| `features/scripture/insert/model/autocomplete.ts` | `[A-Za-z]{2,20}` (공백 불가, 2자 이상) |
| `widgets/scripture-browser/lib/browser-search.ts` | `[A-Za-z][A-Za-z\s]{0,20}` |

셋을 묶는 공유 상수도, 일치를 검증하는 테스트도 없다. 이미 어긋나 있고(B10) 성경 브라우저 검색창도 같은 17권 한계를 갖는다.

### B13. 66권 한국어 정식명이 두 표에 따로 있다
`entities/scripture/model/book-map.ts`의 `ALIAS_TABLE[].aliases[0]`(= `bookDisplayName`)과 `entities/scripture/api/books-meta.ts`의 `BOOKS_META[].nameKo`. 지금은 66권 전부 일치하지만 교차 검증 테스트가 없다. 어긋나면 **삽입되는 참조 문자열**(`nameKo` 사용)과 **화면에 보이는 참조**(`bookDisplayName` 사용)가 갈린다.

### B14. ~~인용 삽입 로직이 네 곳에 손으로 복제되어 있다~~ (2026-09-20 대부분 해소)
FSD 전환에서 인용 블록 생성은 `apps/ch-life/src/entities/note/model/citation.ts`의 `makeQuoteBlock` 하나로 모았고(자동완성·브라우저 삽입·미리보기·태블릿 인용 패널 전부), 폰·태블릿의 불러오기→자동저장→삽입→내보내기 페이로드는 `apps/ch-life/src/widgets/note-editor/model/useNoteDraft.ts` 한 훅이 된다. **남은 리터럴은 하나** — `entities/note/api/markdown-parse.ts`의 가져오기 경로. `(KRV)` 헤더 판별 뒤 `editionId`를 채워야 해서 팩토리를 거치지 않는다. [`RULE-EDIT-007`](rules/editor-insert.md)의 "status는 항상 loaded"는 여전히 타입이 아니라 이 두 곳의 리터럴이 지킨다.

### B15. ~~설정 enum 값이 세 파일에 중복~~ **해소(2026-10-07)**
`variation`·`blockStyle`·`fontFamily`·`accentChoice` 모두 `shared/ui/ThemeProvider.tsx` 유니온 → `features/settings/change/model/settings-validator.ts`의 `ALLOWED_*` → `src/pages/settings/ui/SettingsPage.tsx`의 옵션 배열 순으로 값이 반복된다. `accentChoice`의 hex 6개는 세 파일에 각각 리터럴로 박혀 있다. `fontScale`은 **전체 거부** 필드라([`RULE-SET-002`](rules/settings-theme.md)) 유니온에만 값을 더하고 validator를 빠뜨리면 사용자의 `settings.json` 전체가 버려지고 기본값으로 리셋된다.

**해소.** 허용값은 이제 축마다 `as const` 배열 하나에만 있다 — `variation`·`blockStyle`·`fontFamily`·`accentChoice`는 `src/shared/config/theme-options.ts`의 `*_OPTIONS`, `fontScale`·`themePreference`는 `src/features/settings/change/model/settings-store.ts`의 `FONT_SCALE_OPTIONS`·`THEME_PREFERENCES`. 유니온 타입은 배열에서 파생되고, 검증기의 `ALLOWED_*`는 배열을 `map`하고, 설정 화면은 같은 배열을 그린다. 옵션 배열이 `shared/ui`가 아니라 `shared/config`에 있는 것은 검증기가 런타임에 import하기 때문이다 — `@/shared/ui` index는 uniwind·React를 함께 싣는다. `settings-validator.test.ts`가 설정 화면의 모든 선택지가 검증을 그대로 통과하는지 확인한다.

### B16. 가져오기 "덮어쓰기"가 없는 필드를 지운다
`entities/note/api/markdown-parse.ts`의 `toStringOrNull`/`toDateString`은 frontmatter에 키가 없을 때 `undefined`가 아니라 **`null`**을 반환하고, `features/note/import/model/import-note.ts`는 그대로 `repo.update` 패치에 넣는다. `repo.update`에서 `null`은 "비움"이다([`RULE-NOTE-002`](rules/note-persistence.md)). `preacher:`가 없는 외부 `.md`로 덮어쓰면 **기존 설교자 값이 사라진다.** 자동 테스트 없음.

### B17. 가져온 노트가 작성 시각을 잃는다
`repo.create`의 입력 타입에 `createdAt`/`updatedAt`이 없고 두 컬럼 모두 `Date.now()`로 채운다. 가져온 노트는 "가져오기를 실행한 시각"을 갖게 되고, 목록이 `created_at` 내림차순이라 오래된 설교 노트가 맨 위로 올라온다. → [`RULE-MD-004`](rules/share-markdown.md)

### B18. 루트 워크스페이스가 앱 설치를 가로챘다 — 해소됨
`feat/editor-core-pkg`가 루트에 `pnpm-workspace.yaml`(`packages: ['packages/*']`)을 들여왔다. 브랜치 주석은 "apps/ch-life는 Phase 4까지 독립 프로젝트로 남는다"고 적었지만 **pnpm v10.15는 그렇게 동작하지 않는다** — `apps/ch-life`에서 `pnpm install`을 돌려도 상위로 올라가 루트 워크스페이스를 설치한다(`Scope: all 2 workspace projects`). 앱 의존성이 설치되지 않아 CI 전체가 깨진다.

`.npmrc`에 `ignore-workspace=true`를 넣어도 **무시된다**(직접 확인). CLI 플래그만 유효해서 세 워크플로(`ci.yml`·`eas-update.yml`·`eas-build.yml`)에 `--ignore-workspace`를 붙여 막아 두었었다.

**2026-09-06에 원인을 걷어냈다** — 루트 `package.json`·`pnpm-lock.yaml`·`pnpm-workspace.yaml`과 `packages/editor-core` 스캐폴드를 `main`에서 제거했다 — 스캐폴드를 `main`에 둘 것인가라는 질문(옛 E15)의 답이다. 앱을 아무도 소비하지 않는 패키지 하나 때문에 세 워크플로가 우회 플래그를 달고 있을 이유가 없다. 플래그도 함께 지웠다. Phase 2를 시작할 때 브랜치에서 다시 세우고, 앱이 실제로 그 패키지를 쓰기 전까지 `main`에 올리지 않는다(`docs/editor-core/extraction-plan.md`).

**1.1.0에서 #84 스캐폴드 복원.** 세 워크플로에 우회 플래그가 남아 있다는 계약 설명을 바로잡았다. 워크스페이스를 `packages/`로 격리해 앱 설치와 분리하고 패키지는 별도 CI 작업에서 검증한다.

### B19. R2 자격증명 형식 오류로 OTA 실패 — 해소됨
`hot-updater` 전환 직후 OTA 워크플로가 **같은 지점에서 실패했다**(`33952417840`, `33954929255`).

```
◆  ✅ Bundle Signing Complete
◇  📦 Uploading to Storage (iOS • r2Storage)
■  Credential access key has length 53, should be 32
■  Failed to upload bundle to storage
```

당시 번들 생성·Hermes 컴파일·서명까지는 통과하고 **R2 업로드에서만** 실패했다. R2 액세스 키 ID는 32자 hex인데 `HOT_UPDATER_CLOUDFLARE_R2_ACCESS_KEY_ID` 시크릿에 53자짜리 값이 들어 있었다.

워크플로의 `test -n` 가드가 값의 **존재**만 보고 형식은 보지 않아 이 실수를 잡지 못했다. **가드는 형식 검사로 바꿨다**([`ADR-0021`](decisions/ADR-0021-release-strategy.md)) — 이제 같은 실수는 번들을 만들기 전에 걸린다.

**2026-10-09에 해소 상태를 확인했다.** `release/1.0.3`의 [production 발행](https://github.com/zzzRYT/ch-notes/actions/runs/37890296322)과 `release/1.0.4`의 [production 발행](https://github.com/zzzRYT/ch-notes/actions/runs/37890274387)이 모두 CI·자격증명 검사·서명·R2 업로드·D1 등록을 통과했다. 각 앱 버전에 iOS/Android 번들이 등록됐고 태그는 `v1.0.3+1`, `v1.0.4+1`이다. 실제 기기에서의 다운로드·적용과 화면 검수는 별도 확인이 필요하다.

### B20. 알 수 없는 블록 타입은 조용히 사라지거나 앱을 깨뜨린다
`BlockNode`는 닫힌 유니온이지만, 그 값을 읽는 네 경로 중 **모르는 `type`을 다룰 준비가 된 곳이 하나도 없다.**

| 경로 | 모르는 타입을 만나면 |
|---|---|
| `src/widgets/note-editor/ui/NoteEditor.tsx` | `quote`가 아니면 전부 `ParagraphInput`으로 보낸다 |
| `src/widgets/note-editor/ui/ParagraphInput.tsx` | `initialText.length`를 읽는다 — `text`가 없으면 크래시 |
| `src/entities/note/lib/group-notes.ts` (`notePreview`) | `stripInlineMarks(block.text)` — `text`가 없으면 크래시 |
| `src/entities/note/api/markdown-serialize.ts` (`blockToMarkdown`) | `switch`에 `default`가 없다. `undefined`를 돌려주고 `join`이 삼킨다 — **내보내기에서 소리 없이 사라진다** |

`rowToNote`의 `JSON.parse(body_json)`에도 검증이 없어 무엇이든 그대로 통과한다.

지금은 새 타입을 쓰는 코드가 없으니 **현재 버그는 아니다.** 문제는 OTA다 — 번들을 되돌리면 이전 번들이 새 번들이 쓴 데이터를 읽게 되고, 그 순간 이 표가 현실이 된다([`RULE-OTA-009`](rules/release.md)). 렌더러·직렬화에 폴백을 넣기 전까지 블록 타입 추가는 OTA로 내보낼 수 없는 변경이다.

### B21. RULE-UI-004의 44px 미만 터치 타깃이 기록보다 훨씬 많다
위키는 예외를 **하나**만 기록한다 — 절 옆 `＋`(32px + `hitSlop 8`). 그 기록은 정확하지만, 아래는 전부 미기록이다.

| 요소 | 크기 | hitSlop | 유효 폭 |
|---|--:|--:|--:|
| `src/widgets/note-editor/ui/QuoteBlock.tsx:226-233` collapse 토글 | 36 | 없음 | 36 |
| `src/pages/notes/ui/PanelRail.tsx:47-54` 접힌 레일 | 38 | 없음 | 38 |
| `src/pages/notes/ui/TabletWorkspace.tsx:502-508` 노트 삭제 | 40×40 | 없음 | 40 |
| `src/pages/notes/ui/BibleLookupPanel.tsx:263-269` 검색어 지우기 | 22 | 6 | 34 |
| `src/pages/notes/ui/BibleLookupPanel.tsx:277-286` 책 추천 칩 | 세로 ~26 | 없음 | ~26 |
| `src/pages/notes/ui/BibleLookupPanel.tsx:322-328` 최근 참조 칩 | 세로 ~26 | 없음 | ~26 |
| `src/widgets/note-editor/ui/DatePickerModal.tsx:190-196` 날짜 셀 | 화면폭÷7 | 없음 | 360dp에서 ~40 |

collapse 토글은 `focus`(기본 변형)의 기본 블록 스타일이라 **사실상 기본 경험**에 들어 있다. → [`RULE-UI-004`](rules/layout-a11y.md)

### B22. 좁은 간격의 아이콘 버튼 열은 hitSlop이 서로 잠식한다
인접 버튼의 `hitSlop`이 겹치면 각 버튼에 배타적으로 할당되는 폭은 `박스 + gap`을 넘지 못한다. **`hitSlop` 값만 보고 44px 기준 충족을 판정하면 틀린다.**

| 위치 | 명목 | gap | 배타적 폭 |
|---|---|--:|--:|
| `src/pages/notes/ui/NotesPage.tsx` 헤더 아이콘 4개(안쪽 2개) | 40 + hitSlop 8 | 2 | 최대 42 |
| `src/pages/notes/ui/NoteListSidebar.tsx` 헤더 아이콘 4개(전부) | 28 + hitSlop 10 | 4 | 32~40 |

→ [`RULE-UI-004`](rules/layout-a11y.md)

### B23. RULE-UI-005를 문장은 지키고 취지는 못 지키는 선택 표시가 둘 있다
- `src/pages/notes/ui/NoteListSidebar.tsx:171-178` 선택된 노트 행 — `accentSoft`(알파 8~14%) 배경 + `accessibilityState`뿐. 규칙 문장은 통과하지만 **규칙 자신의 `verified_by`("흑백 모드에서 구분")를 통과하지 못한다.** 제목 굵기도 선택 여부와 무관하게 항상 `600`이다(`:284`).
- `src/widgets/note-editor/ui/DatePickerModal.tsx:93-113` 선택 날짜 셀 — 시각 신호(불투명 `accent` 배경 + 굵기)는 충분하나 **`accessibilityState`가 아예 없다.** 위와 정반대 방향의 결함이다.

→ [`RULE-UI-005`](rules/layout-a11y.md)

### B24. `fontFamily` 설정은 폰트 미로딩과 **별개로** 이미 무효다
`ThemeProvider`의 `fontStackFor`는 `"Pretendard, -apple-system, system-ui, sans-serif"` 같은 **CSS 폰트 스택 콤마 문자열**을 반환한다. React Native의 `fontFamily`는 폴백 목록을 받지 않고 단일 폰트 이름만 받는다(RN 공식 문서: *"fontFamily only accepts a single font name rather than a fallback list"*). RN은 이 문자열 전체를 존재하지 않는 폰트 하나로 취급해 조용히 시스템 폰트로 대체한다 — **폰트 파일을 `expo-font`로 로드해도 Sans/Serif/Mono 선택은 여전히 동작하지 않는다.** 콤마 문자열을 먼저 고쳐야 한다.

그 위에 두 가지가 더 겹친다. 폰트 파일(`.ttf`/`.otf`)이 저장소에 0개이고 `useFonts`/`Font.loadAsync` 호출도 0건이다(`expo-font` 패키지 자체는 `expo@54`의 의존성으로 존재한다). 그리고 `fontStack`이 실제로 `style`에 꽂히는 곳은 **`fontSize` 98곳 중 4곳**뿐이다 — `ParagraphInput.tsx:192`, `QuoteBlock.tsx:108`, `SermonMetaHeader.tsx:106`, `DatePickerModal.tsx:63`.

웹(react-native-web)에서는 CSS 문법이 그대로 동작해 제네릭 `serif`/`monospace` 차이는 난다 — **네이티브와 웹의 동작이 갈린다**(E7과 연결). → [`RULE-SET-005`](rules/settings-theme.md)

**2026-10-09 부분 해소.** WebView 노트 본문에는 `editorThemeCss`가 글꼴 스택을 CSS로 전달하므로 서체 선택이 반영된다. 테마 미리보기는 플랫폼 기본 서체로 견본을 그린다. 네이티브 UI의 폰트 스택 제약과 폰트 파일 미번들링은 그대로 남아 있다.

### B25. `theme.isDark`는 계산만 되고 소비처가 없다
`src/shared/ui/ThemeProvider.tsx:211`에서 `isDark: variation === "dark"`로 계산되어 `Theme` 타입에 실리지만, 앱 전체에서 이 필드를 읽는 코드가 **0건**이다(정의부 3줄 — `:37`, `:185`, `:211` — 이 전부). 다크 화면은 `isDark` 분기가 아니라 `DARK` 팔레트 값 자체로 렌더링된다. [`RULE-SET-003`](rules/settings-theme.md)은 `isDark`의 정의를 서술하지만 그것이 미사용이라는 사실은 적지 않는다. → [`ADR-0010`](decisions/ADR-0010-variation-theming.md)

### B26. `AccentChoice`의 hex 6개는 스타일 리터럴이 아니라 저장되는 사용자 데이터다
`AccentChoice` 유니온의 6개 값 중 **4개**(`#1e6fd9`·`#b15c2e`·`#6b7280`·`#f5b35e`)가 각 변형의 기본 `accent`와 같은 문자열이다. 팔레트를 손보며 이 리터럴을 따라 바꾸면, 그 값을 저장해 둔 사용자의 `accentChoice`가 `settings-validator.ts`의 `readEnum` 개별 폴백([`RULE-SET-002`](rules/settings-theme.md))에 걸려 **다음 실행에 조용히 `default`로 리셋된다.** 관대한 파싱이 만드는 무음 데이터 손실이다 — 값을 바꾸려면 구 hex → 신 hex 마이그레이션이 함께 필요하다.

당시 세 파일(`src/shared/ui/ThemeProvider.tsx`·`src/features/settings/change/model/settings-validator.ts`·`src/pages/settings/ui/SettingsPage.tsx`)의 hex 6개는 순서·대소문자까지 **정확히 일치**한다(문자 단위 대조 완료). B15가 지적한 3중 복제 구조는 그대로다. → [`RULE-SET-004`](rules/settings-theme.md), B15

**2026-10-07 갱신.** hex 6개는 이제 `src/shared/config/theme-options.ts`의 `ACCENT_OPTIONS` 한 곳에만 있다(B15 해소). 팔레트 `accent`와 겹치는 4개는 여전히 `ThemeProvider.tsx` 팔레트에 따로 적힌 값이며, **둘을 묶지 않는 것**이 이 항목의 요지다.

### B27. ~~글자 크기 설정이 닿지 않는 텍스트가 절반을 넘는다~~ **해소(2026-09-20)**
`fontScale`은 이 앱의 대표 설정이고 기본값도 `1.2`로 한 단계 크게 잡혀 있었는데, `.tsx`의 `fontSize:` 98건 중 `scaled()`를 거치는 것은 28건뿐이었다. 날짜 선택 달력 하나만 봐도 요일 `일~토`·'오늘' 버튼이 배율을 받지 않았다.

[`ADR-0025`](decisions/ADR-0025-tailwind-uniwind-tokens.md)의 전면 적용으로 **본문 텍스트의 `fontSize` 리터럴은 0건**이 됐다. 텍스트는 전부 `text-display … text-caption` 여섯 단계이고 이 단계는 `ThemeProvider`가 ×fontScale로 갱신한다. 남은 고정 크기는 `text-[Npx]`로 표기한 **글리프 아이콘**(`‹ › ≡ ✕ ✓ ＋ ◧ ⌕ ↑ ↗ ✉ 📖`)뿐이며, 이것은 `primitives.js`의 `icon/glyph/*`가 텍스트와 분리해 둔 것이다. 확대 경계가 어디여야 하는지는 여전히 사용자 확정이 필요하다. → E22

### B28. 편집기가 `paragraph`와 `quote` 말고는 아무것도 다루지 않는다 — **부분 해소(2026-09-26)**
`BlockNode`는 여섯 종류다 — `paragraph`·`heading`·`bullet`·`todo`·`blockquote`·`quote`(`src/entities/note/model/types.ts:18-24`). 마크다운 계약도 이 중 넷을 왕복 변환한다([`CONTRACT-MD-NOTE`](contracts/CONTRACT-MD-NOTE.md)).

그런데 편집기는 둘만 안다. 렌더는 `block.type === 'quote'`면 `QuoteBlock`, **나머지는 전부 `ParagraphInput`**이다(`src/widgets/note-editor/ui/NoteEditor.tsx:175-192`). `heading`의 `level`도 `todo`의 `checked`도 화면에 나타나지 않는다. 그 위에 `handleCommit`이 `if (prev?.type !== 'paragraph') return;`으로 막는다(`:105`) — **그 블록에 친 글자는 저장되지 않고 조용히 버려진다.**

디스크의 데이터가 파괴되지는 않는다. 마크다운으로 가져온 할 일 목록은 파일에 그대로 남는다. 사라지는 것은 **사용자가 방금 친 것**과 **그 블록이 무엇인지 알아볼 방법**이다. B20이 "알 수 없는 블록 타입"을 다뤘다면 이쪽은 **알려진 블록 타입**이 같은 취급을 받는 자리다. → B20

**2026-09-26 갱신.** `handleCommit`은 이제 `quote`가 아닌 모든 텍스트 블록의 글자를 **타입을 유지한 채** 저장한다(`{ ...prev, text }`) — 입력이 버려지는 문제는 사라졌다. `bullet`은 글머리 기호와 함께 그려지고 입력 UI가 생겼다([`RULE-EDIT-016`](rules/editor-insert.md)). 남은 것: `heading`의 크기, `todo`의 체크박스, `blockquote`의 모양은 여전히 화면에 나타나지 않는다.

**2026-12-22 갱신.** 위 내용은 모두 네이티브 에디터(B32 — 앱에 연결되지 않음) 이야기다. 현재 앱의 WebView 에디터는 여섯 종류를 모두 제 모양으로 그리고 입력받는다. `CONTRACT-DOMAIN-NOTE`의 "입력할 UI는 없다"를 고쳤다.

### B29. ~~글자 크기를 고르는 화면이 정작 `fontScale`을 쓰지 않는다~~ **해소(2026-09-20)**
`src/pages/settings/ui/SettingsPage.tsx`에 `scaled`가 0건이어서 '크게'·'아주 크게'를 고르는 칩도 그 설명 문구도 배율을 받지 않았다. B27과 함께 해소 — 설정 화면의 텍스트는 전부 `text-label`·`text-body`·`text-caption` 토큰이다. → B27

### B30. 태블릿에서 같은 동작에 컨트롤이 둘 렌더된다
`leftOpen === false`이면 `PanelRail`(글리프 `≡`, `onExpand → setLeftOpen(true)`, `src/pages/notes/ui/TabletWorkspace.tsx:308-315`)과 브레드크럼의 `≡` 버튼(`onPress → setLeftOpen(true)`, `:321-335`)이 **동시에** 화면에 있다. 오른쪽도 같다 — `PanelRail` 글리프 `✦`(`:455-462`)와 브레드크럼 `◧`(`:380-395`).

같은 동작인데 기호도 크기도 다르다(`PanelRail.glyph` 16px vs 브레드크럼 `crumbBtnText` 15px). 어느 쪽이 정본인지 코드에 근거가 없다. 아이콘 인벤토리에서 '펼치기/접기' 하나에 기호 체계가 넷인 것도 여기서 갈라진다.

### B31. ~~타입 스케일 여섯 값이 세 곳에 손으로 적혀 있다~~ **해소(2026-10-07)** — 일치 테스트로 막는다
`display 30 · title 20 · body-large 17 · body 15 · label 13 · caption 11`이 `docs/design-system/figma-plugin/primitives.js`(`text/size/*`, Figma용) · `apps/ch-life/src/global.css`(`--text-*`, Tailwind 초기값) · `apps/ch-life/src/shared/ui/ThemeProvider.tsx`(`TEXT_SCALE`, ×fontScale 갱신용)에 각각 있다. 색 토큰은 `extract-colors.py`가 한 원본에서 생성하지만 수치 토큰에는 그런 생성기가 없다. 한 곳만 바꾸면 Figma·초기 렌더·fontScale 반영 후가 서로 다른 크기가 된다. → [`ADR-0025`](decisions/ADR-0025-tailwind-uniwind-tokens.md), B9

**2026-10-07 해소(#60).** 생성기 대신 일치 테스트를 골랐다 — 값 여섯 개에 생성 단계를 두는 것보다 작다. `src/shared/ui/__tests__/ThemeProvider.test.tsx`의 "타입 스케일 base 값이 global.css·primitives.js와 같다"가 `fontScale: 1`에서 `ThemeProvider`가 uniwind에 넘기는 `--text-*`를 기준으로 `global.css`의 `--text-*`와 `primitives.js`의 `text/size/*`를 대조한다. 세 곳에 손으로 적는 것은 그대로지만, 어긋나면 `pnpm test`가 실패한다.

### B32. 네이티브 에디터의 규칙 셋이 앱에 연결돼 있지 않다 — **부분 해소(2026-09-27)**
2026-09-27에 `feat/quote-ref-edit`·`feat/editor-format-toolbar`·`feat/tentap-editor`를 `dev`에 함께 머지했다. tentap 가지가 `widgets/note-editor`의 공개 `NoteEditor`를 `RichNoteEditor`(WebView)로 바꿔 내보내므로, **네이티브 `ui/NoteEditor.tsx`는 어느 화면에서도 쓰이지 않는다.** 그 결과 이 파일에만 구현된 동작이 앱에서 사라졌다.

- [`RULE-EDIT-014`](rules/editor-insert.md) 인용을 눌러 참조 바꾸기 — `RichNoteEditor`에는 대응 경로가 없다.
- [`RULE-EDIT-015`](rules/editor-insert.md)·[`RULE-EDIT-016`](rules/editor-insert.md) 서식 툴바·글머리 목록 — WebView 쪽은 TenTap 툴바가 대신한다. 동작(구분자 표시 등, [`ADR-0026`](decisions/ADR-0026-visible-inline-delimiters.md))은 같지 않다.

순수 로직(`replaceQuoteRef`·`toggleInlineMark`·`list-blocks`)과 그 테스트는 살아 있다. 정할 것은 두 가지다. ⑴ 인용 고치기를 WebView 에디터로 옮길 것인가, ⑵ 네이티브 에디터와 RULE-EDIT-015·016을 걷어낼 것인가([`ADR-0027`](decisions/ADR-0027-webview-rich-editor.md)이 채택되면 뒤집히는 ADR-0001과 함께).

**2026-09-27 갱신.** ⑴은 사용자 결정으로 옮겼다 — WebView의 인용 카드를 누르면 `verse-bridge`가 RN에 알리고, RN이 같은 `QuoteEditModal`·`replaceQuoteRef`로 새 인용을 만들어 그 자리 노드를 바꾼다([`RULE-EDIT-014`](rules/editor-insert.md)). 남은 것은 ⑵다.

**2026-10-26 하위 항목 — 글머리·할 일·제목·인용문 안 인용 확정.** WebView 에디터는 인용 트리거를 최상위 문단에서만 보내서(`verse-bridge.ts`의 옛 가드), "/" 메뉴나 마크다운 입력 규칙으로 만든 제목·글머리·할 일·인용문 안에서는 `창1:2` + space/Enter가 아무 일도 하지 않았다. [`RULE-EDIT-016`](rules/editor-insert.md)의 "글머리 안에서 확정되면 앞은 글머리로 남고 뒤는 문단"은 네이티브 에디터에만 있던 동작이었다. 이제 WebView도 같은 결과를 낸다(`verse-insert.ts`) — 다만 목록 가운데 항목이면 목록이 둘로 갈라진다는 점, 중첩 목록·목록 안 인용문·항목의 둘째 이후 문단·코드 블록에서는 여전히 확정하지 않는다는 점이 다르다. 이 가드를 단순히 풀지 않은 이유: 중첩된 인용 노드는 `docToBlocks`가 저장 때 버린다. 위키가 이 동작을 적지 않았던 것도 이 어긋남의 일부였다([`RULE-EDIT-001`](rules/editor-insert.md)).

**2026-12-22 갱신(#85).** `RULE-EDIT-010`·`015`·`016`이 네이티브 `TextInput` 에디터를 기준으로 적혀 있어 앱과 달랐다. 셋을 WebView 에디터 기준으로 다시 썼다. WebView는 저장하지 못하는 서식(링크·취소선·코드·번호 목록·제목 4–6·중첩 목록)을 적용할 수 있게 보여 주었고, 인용문 안의 목록은 글자까지 저장에서 빠졌다. 이제 그 서식은 스키마에 없다([`RULE-EDIT-019`](rules/editor-insert.md)). ⑵(네이티브 에디터 코드를 걷어낼지)는 그대로 남았다.

RULE-EDIT-008의 800ms는 연결되지 않은 네이티브 문단 기준이었다. WebView의 doc-sync-bridge와 자동저장이 각각 500ms를 기다리는 현재 동작으로 정정했다.

### B33. ~~WebView 노트 본문에 테마 설정 세 축이 연결되지 않았다~~ **해소(2026-10-09)**
`ThemeProvider`는 `fontScale`·`fontStack`·`blockStyle`을 계산했지만 `RichNoteEditor`는 색만 CSS로 전달했다. 본문은 17px로 고정되고 인용도 항상 왼쪽 선 모양이었다. `RULE-SET-004`의 인용 모양 설명과 `RULE-SET-005`의 본문 배율 설명은 현재 편집기에는 맞지 않았다.

`editorThemeCss`로 첫 HTML과 이후 CSS 갱신에 다섯 테마 축을 모두 전달한다. 인용 접기는 DOM 표시만 바꾸며, `verse-appearance.test.ts`가 구절 JSON 유지·참조 편집 이벤트 분리·다른 모양 선택 시 본문 복귀를 확인한다. 설정은 별도 테마 변경 페이지에서 견본과 함께 선택한다. 태블릿에도 폰과 같은 한 열 견본 화면을 쓴다(전체 예시 노트 미리보기는 제거).

### B34. ~~회전하면 뒤에 있는 목록도 WebView를 열어 편집기 메시지가 섞였다~~ **해소(2026-12-23)**

RULE-UI-001은 너비만 설명했지만 스택 뒤의 목록도 너비를 따라 작업공간을 열었다. 두 편집기가 같은 리스너를 쓰면서 먼저 사라진 편집기가 다른 편집기의 준비 알림까지 끊을 수 있었다. 목록의 포커스와 WebView별 리스너를 구분하고, 좁아질 때도 RULE-EDIT-018의 저장 절차를 적용했다. 화면 배치 규칙의 수동 검증 전용 설명도 현재 컴포넌트 테스트에 맞췄다.

---

## C. 테스트(오라클)의 신뢰도 문제

테스트가 통과한다는 것이 규칙이 지켜진다는 뜻이 아닌 지점이다.

### C1. 테스트가 프로덕션 DDL을 검증하지 않는다
DB 테스트는 `schema.sql`을 읽는데 프로덕션은 `entities/note/api/sqlite-note-repo.ts`의 `NOTE_SCHEMA_SQL`을 실행한다(B1). **오라클과 실물이 다른 파일이다.**

### C2. 이름과 검증 내용이 다른 테스트 — 해소(2026-12-22)
`apps/ch-life/src/entities/note/api/__tests__/note-repo-search.test.ts`의 `"최신 updated_at 우선"`은 노트를 만들기만 해 작성일과 수정일을 구별할 수 없었다. 두 날짜의 순서가 다른 205건으로 기본 정렬, 수정일 전환, 설교자 필터와 200건 상한을 함께 검증한다.

### C3. UI 계층에 자동 증거가 없다
RN 컴포넌트 테스트 라이브러리가 설치되어 있지 않다. 에디터 상호작용(포커스 이동, backspace 병합, 힌트 칩, 시트 애니메이션, 반응형 분기)은 전부 수동 확인이다. 이 위키의 UI 규칙이 `SHOULD`인 이유다.

같은 이유로 **OTA·릴리스 영역도 거의 전부 수동**이다. 예외가 하나 생겼다 — [`RULE-OTA-010`](rules/release.md)의 버전 비교(`compare-version.ts`)와 응답 파싱(`latest-store-version.ts`)은 순수 함수로 떼어 둬서 유닛 테스트가 붙는다. 그래도 그 규칙의 나머지(네트워크 실패, 다이어로그 표시 조건, 스토어 이동)는 여전히 실기기 수동이라 `waiver`가 붙어 있다.

### C4. 어댑터 차이는 검증되지 않는다
테스트는 `better-sqlite3`, 프로덕션은 `expo-sqlite`. 트랜잭션·동시성·타입 강제의 차이에서 오는 문제는 테스트가 잡지 못한다.

### C5. 뮤테이션 검증이 없다
테스트가 실제로 결함을 잡는지 표본으로 확인한 적이 없다. 통과하는 테스트 수는 오라클 품질의 증거가 아니다.

### C6. `roundtrip.test.ts`는 DB를 거치지 않는다
이름은 "DB → MD → DB가 본질 데이터를 보존한다"인데 실제로는 `noteToMarkdown` ↔ `markdownToNote`만 부르고 `note-repo.ts`를 한 번도 지나지 않는다. B16·B17의 손실이 이 테스트를 그냥 통과하는 이유다.

### C7. 이름만 증거인 `verified_by`
[`RULE-BIBLE-006`](rules/bible-reader.md)은 `format-ref.test.ts`를 자동 증거로 달고 `MUST`였다. 그러나 `VerseList.tsx`는 `formatRef`를 import하지 않고 문자열을 직접 조립하므로 그 테스트는 해당 코드를 지나지 않는다. **`check.mjs`는 `test:` 줄의 존재와 조각 문자열만 확인할 뿐, 그 테스트가 정말 그 statement를 검증하는지는 모른다.** 증거를 떼고 `SHOULD`로 낮췄다. 같은 패턴이 다른 블록에도 있을 수 있다 — 2단계 대조에서 사람이 봐야 하는 지점이다.

### C8. import/export 경로에 테스트가 없다
`features/note/import/model/import-note.ts`(`pickAndImport`)와 `features/note/export/model/export-note.ts`에는 테스트가 없다. `import-decision.test.ts`는 순수 함수 `resolveImportConflict`만 검증한다. 파일 → 노트 → `repo.create/update`로 이어지는 실제 경로는 자동 증거가 전혀 없다.

## D. 공개 문서 ↔ 구현이 어긋난 곳

**사용자에게 이미 노출된 문구**라서 우선순위가 높다.

### D1. ~~개인정보처리방침이 없는 기능을 약속한다~~ (해소, 1.0.1)
`docs/legal/privacy-policy.md` 8장이 약속한 "앱 내에서 노트를 직접 수정·**삭제**"는 **1.0.1에서 실제로 구현됐다** — 목록 스와이프·에디터·태블릿 세 경로 + 되돌리기(`01a0125`, `640a62c`, `196de89`). [`RULE-NOTE-007`](rules/note-persistence.md)이 정반대로 뒤집혔다. 공개 문서 쪽은 손댈 것이 없다.

### D2. ~~검색창이 되지 않는 검색을 안내한다~~ (2026-10-09 해소, #94·#96·#108)
~~placeholder: `검색 — 제목, 본문, 인용`. 본문 검색은 동작하지 않는다~~([`RULE-SEARCH-001`](rules/search.md)). **해소** — 폰 `NotesPage` placeholder를 `검색 — 제목, 인용`으로 고쳐 태블릿 사이드바와 맞췄다. 2026-12-22에 본문 검색이 실제로 들어가면서(#86) 두 화면 모두 `검색 — 제목, 본문, 인용`이 됐다. 태블릿 성경 패널 안내도 절 번호가 필수인 `lookupVerses`에 맞춰 `책 장:절 (예: 창 1:1-5)`로 고쳤다.

### D3. 플랫폼 표기가 문서마다 다르다
`README.md`와 `CLAUDE.md`는 "웹 + 모바일"이라 하고, `DESIGN.md`·v1 spec은 "웹은 V1/V2 범위 밖"이라 한다. `package.json`에 `web` 스크립트가 있고 `app.config.ts`에 웹 favicon 설정이 있다.

**해소(2026-09-06)** — 사용자가 **웹도 실사용 대상**이라고 확정했다(E7). 따라서 `README.md`·`CLAUDE.md`의 "웹 + 모바일"이 맞고 `DESIGN.md`·v1 spec 쪽이 낡은 기록이다. 이 답에는 결과가 따라온다: `focus`/`hover` 상태가 실제 설계 대상이 되고, `fontFamily`가 웹에서만 동작하는 플랫폼 갈림(B24)은 **결함이 아니라 다뤄야 할 계약**이 된다. → E7

### D4. 스토어 설명이 아직 없는 기능을 말한다
`docs/store/store-listing.md`: "설교 노트, 성경, 찬송, 묵상, 일정을 하나의 앱에서". **찬송·묵상·일정은 구현되어 있지 않다.** 5-pillar는 비전이고 현재 앱은 설교 노트 + 성경이다.

### D5. "최근"이라고 적힌 칩은 최근이 아니다
`BibleLookupPanel`의 `RECENT_REFS`는 `요 3:16` `시 23:1-4` `마 5:3-12` `롬 8:28` `빌 4:13` `엡 2:8-10` **하드코딩 상수**다. 화면에는 `최근`이라는 제목으로 붙어 있어, 사용자가 자기 이력이라고 읽게 된다. 실제 최근 조회 기록은 저장되지 않는다. 문구를 `자주 찾는 구절`로 바꾸거나 실제 이력을 남기거나 둘 중 하나다.

## E. 확인 필요 (확정하려면 사용자의 답이 있어야 하는 것)

이유를 지어내지 않고 질문으로 남긴 항목이다. 답이 나오면 해당 ADR의 `confidence`를 `기록됨`으로 올린다.

**이유만 미기록인 경우(E11·E12)는 다르다.** 해당 ADR은 *결정 자체*가 문서에 남아 있어 이미 `기록됨`이고, 비어 있는 것은 "왜"뿐이다. 답이 나오면 `confidence`가 아니라 그 ADR의 **이유 절**을 채운다.

| # | 질문 | 관련 |
|---|---|---|
| E1 | 성경 데이터를 개역한글에서 Open Bible(CC BY-SA)로 바꾼 이유는? Week 0 라이선스 검증에서 무엇이 나왔나? | [`ADR-0009`](decisions/ADR-0009-bible-source.md) |
| E2 | 목록 정렬을 `updated_at`에서 `created_at`으로 바꾼 이유는? | [`ADR-0008`](decisions/ADR-0008-created-at-ordering.md) |
| ~~E3~~ | ~~본문 FTS 색인을 비운 것은 의도적 보류인가, 빠뜨린 배선인가?~~ **더 묻지 않는다(2026-12-22)** — #86에서 본문을 색인하기로 했다. 당시 이유는 끝내 기록되지 않았다. | [`ADR-0007`](decisions/ADR-0007-fts-scope.md), [`ADR-0030`](decisions/ADR-0030-note-body-index.md) |
| E4 | 설정 저장을 MMKV에서 파일로 바꾼 이유는? 네이티브 의존성 회피가 맞나? | [`ADR-0004`](decisions/ADR-0004-settings-file.md) |
| E5 | 자동완성 삽입 후 원본 참조 텍스트를 지우기로 한 이유는? (계획은 유지였다) | A4 |
| ~~E6~~ | ~~노트 삭제 기능을 넣지 않은 것은 의도인가?~~ **해소** — 1.0.1에 삭제+되돌리기가 들어갔다. | D1, [`RULE-NOTE-007`](rules/note-persistence.md) |
| ~~E7~~ | ~~웹은 지원 대상인가? 문서마다 다르게 적혀 있다.~~ **해소(2026-09-06)** — 사용자 확정: **예, 웹도 실사용 대상**이다. `focus`/`hover` 토큰과 플랫폼별 서체 동작을 설계 대상에 포함한다. | D3, B24 |
| E8 | 스키마 DDL 이중 기록을 정리할 것인가, 규율로 유지할 것인가? | [`ADR-0006`](decisions/ADR-0006-duplicated-schema.md) |
| E9 | 외부 ref 파서 대신 자체 별칭 표를 쓴 이유는? | A11 |
| ~~E10~~ | ~~`hot-updater` 전환은 계속 진행할 것인가?~~ **해소** — `30b6a60`(PR #14)로 `main`에 병합됐고 `expo-updates`는 제거됐다. | [`CONTRACT-RELEASE`](contracts/CONTRACT-RELEASE.md) |
| E11 | 마이그레이션에 버전 테이블을 두지 않은 이유는? 단일 기기라 프레임워크가 과하다는 판단이 맞나? | [`ADR-0005`](decisions/ADR-0005-idempotent-migration.md) |
| E12 | 확정 키를 `Tab`에서 space로 바꾼 이유는? 소프트 키보드에 Tab이 없어서가 맞나? | [`ADR-0002`](decisions/ADR-0002-space-trigger.md) |
| E25 | GA4(Firebase Analytics)를 넣은 이유는? 어떤 지표를 보려는 것인가? 자동 수집 외 커스텀 이벤트가 필요한가? | [`ADR-0029`](decisions/ADR-0029-firebase-analytics.md) |
| E13 | **스토어의 1.0.1은 `expo-updates` 바이너리인데 `main`은 hot-updater다 — 1.0.1 설치본은 OTA를 받지 못한다.** 의도된 상태인가? 새 스토어 빌드 계획은? 그리고 `expo-updates`를 버린 이유는 무엇인가? | [`CONTRACT-RELEASE`](contracts/CONTRACT-RELEASE.md), [`ADR-0013`](decisions/ADR-0013-release-path.md) |
| E14 | 구절 삽입 **성공**에 배너를 띄우기로 한 것은 POL-A11Y-001의 "조용함"을 의도적으로 완화한 것인가? 삭제 배너는 undo 때문에 불가피하지만 삽입은 아니다. | [`POL-A11Y-001`](policy/POL-ACCESSIBILITY.md), G1 |
| E16 | **OTA 지원 대상 버전을 몇 개까지 유지하는가?** `updateStrategy: "appVersion"`이라 번들은 앱 버전마다 따로 발행된다. **지금 `scripts/deploy-ota.mjs`는 `--target-app-version`을 막고 `app.config.ts`의 `version` 하나로 고정해 발행한다** — 코드는 이미 "현재 스토어 버전만"으로 답하고 있다. 이것을 정책으로 확정할 것인가, 아니면 1.0.2를 낸 뒤에도 1.0.1용 번들을 계속 자를 것인가? | [`RULE-OTA-004`](rules/release.md), E13 |
| E17 | **R2의 지난 번들을 언제 지우는가?** 기기는 언제나 자기 버전의 최신 번들 하나만 요청하므로([`RULE-OTA-004`](rules/release.md)) **밀려난 번들을 지워도 오래 오프라인이던 기기가 곤란해지지 않는다.** 남는 것은 비용과 감사 추적 문제뿐이다 — 무료 한도(R2 10GB-month) 안에서는 "지우지 않는다"도 성립한다. 보존 기간을 정할 것인가? (지울 때는 R2를 직접 건드리지 말고 `hot-updater bundle delete`를 쓴다 — D1 행만 남고 객체가 없으면 그 URL을 받은 기기가 깨진다.) | [`RULE-OTA-005`](rules/release.md), `docs/store/ota-deploy.md` |
| ~~E19~~ | ~~**디자인 토큰의 정본은 어디인가?**~~ **답 나옴(2026-09-06)** — 사용자 확정: **초기 토큰은 코드(`ThemeProvider`)에서 생성하되, 이후에는 Figma가 정본**이 된다. 남은 질문은 E21로 옮긴다 — 이 방향은 `CLAUDE.md`의 "구현 코드가 최종 판정 기준"에 대한 **명시적 예외**를 요구하고, Variables REST API가 Enterprise 전용이라 Figma→코드 반영이 항상 수동이기 때문이다. | E21, 이슈 #22 |
| E21 | **Figma가 토큰 정본이 될 때 절차를 어떻게 고정하는가?** ⑴ `CLAUDE.md` 문서 지위 표에 "디자인 토큰만은 Figma가 정본"이라는 예외를 명시할 것인가, ⑵ Figma→코드 반영이 수동일 때 어긋남을 무엇으로 잡을 것인가(팔레트 스냅샷 테스트? `drift.md` 항목?), ⑶ 최초 부트스트랩(코드→Figma) 이후 코드 쪽 팔레트 직접 수정을 금지할 것인가? | E19, [`ADR-0010`](decisions/ADR-0010-variation-theming.md) |
| E20 | **`fontFamily` 축을 살릴 것인가, 걷어낼 것인가?** 지금은 RN 제약으로 원천 무효다(B24). 살리려면 폰트 파일 번들링 + `expo-font` 로딩 + 단일 폰트명 반환이 모두 필요하고, 걷어내려면 설정 스키마에서 필드를 빼는 대신 [`RULE-SET-002`](rules/settings-theme.md)의 관대한 파싱을 지켜야 한다. | B24, [`CONTRACT-SETTINGS-FILE`](contracts/CONTRACT-SETTINGS-FILE.md) |
| E18 | **되돌릴 수 없는 변경은 어느 경로로 내보내는가?** 컬럼 삭제·개명, 새 `BlockNode` 타입은 OTA 롤백으로 구제되지 않는다(B20). ⑴ 폴백을 먼저 한 번들 내보내고 다음 번들에서 쓰기, ⑵ 스토어 빌드로만 내보내기 — 어느 쪽을 기본으로 삼을 것인가? | [`RULE-OTA-008`](rules/release.md), [`RULE-OTA-009`](rules/release.md) |
| E22 | **글자 크기(`fontScale`)는 어디까지 적용되어야 하나?** 아이콘 글리프·요일 머리글·보조 라벨을 확대 대상으로 볼지 정한 적이 없었다. **제안(2026-09-20, 확인필요)** — [`ADR-0025`](decisions/ADR-0025-tailwind-uniwind-tokens.md) 전면 적용에서 이렇게 갈랐다: 읽는 텍스트는 전부 `text-*` 토큰(확대됨), 텍스트로 그린 **아이콘 글리프만** `text-[Npx]` 고정(`primitives.js` `icon/glyph/*`와 같은 구분). 요일 머리글·보조 라벨·칩 텍스트는 확대 대상에 넣었다. 이 경계가 맞으면 `RULE-UI`로 박고, 아니면 어느 쪽을 빼야 하는지 정해야 한다. | B27, [`RULE-SET-001`](rules/settings-theme.md) |
| ~~E23~~ | ~~**Play 트랙을 `internal`에서 `alpha`로 올린 이유는?** `eas.json`의 `submit.production.android.track`이 바뀌었는데 기록이 없다. iOS 자동제출(ASC API 키)을 붙이면서 함께 정한 것인가, 아니면 별개의 판단인가?~~ **답 나옴(2026-10-05)** — 사용자 결정으로 트랙을 `production`으로 바꿨다. 1.0.4(alpha로 업로드됨) 다음 릴리스부터 콘솔 승격 없이 바로 공개 트랙에 올린다. alpha를 둔 이유는 끝내 기록되지 않았다. | [`CONTRACT-RELEASE`](contracts/CONTRACT-RELEASE.md), `docs/store/android-auto-submit.md` |
| E24 | **preview OTA까지 수동으로 둔 이유, `dev` 직접 푸시를 허용한 이유는?** 2026-09-27에 결정만 기록됐다. 수동 preview는 "아무 가지에서나 쏠 수 있다"는 뜻이기도 하다. 이것이 의도라면 그대로 두고, `dev`로 제한할 생각이면 워크플로 가드를 더해야 한다. | [`ADR-0028`](decisions/ADR-0028-dev-branch.md) |
| E26 | **외장 키보드에서 제목 칸 Tab이 날짜 칸을 건너뛰는 원인은?** (#131) 코드만으로는 못 가렸다 — Tab은 OS의 포커스 이동이고 RN 코어가 Tab·방향키·Esc를 JS로 넘기지 않으며, 로컬 시뮬레이터 빌드에는 Firebase 설정 파일이 필요해 재현하지 못했다. 가설: ⑴ iOS에서 Tab이 `onSubmitEditing`(→ `focusNext`)까지 일으켜 한 칸을 더 간다, ⑵ Android 포커스 탐색이 날짜 칸을 거른다. 어느 기기에서 본 증상인지, 달력 버튼 정지점을 넣은 뒤에도 같은지 실기기 확인이 필요하다. 계속되면 iOS `GCKeyboard`/Android `Window.Callback`으로 Tab·방향키·Esc를 JS에 넘기는 네이티브 확장(`modules/hardware-keyboard`)이 다음 수다. | [`RULE-EDIT-011`](rules/editor-insert.md), [`RULE-UI-008`](rules/layout-a11y.md) |

## G. 아직 정본화되지 않은 구현

**이 위키는 `769fe51`(2026-06-13) 시점 코드에서 추출했다.** 그 뒤 `main`은 `30b6a60`까지 20개 넘는 커밋을 받았고, 아래 영역은 **정본에 블록이 하나도 없다.** 코드를 읽고 쓴 것이 아니라 존재만 확인한 상태다 — 이 영역을 건드릴 때 위키를 믿으면 안 된다.

| 영역 | 코드 | 상태 |
|---|---|---|
| G1. 피드백/배너 시스템 | `src/shared/ui/ActionBannerHost.tsx`, `src/features/settings/change/model/settings-store.ts`의 `Feedback`(`tone: info \| error`) | 블록 없음. POL-A11Y-001의 "조용함"과 충돌(E14) |
| G2. 삭제 상호작용 | `src/shared/ui/SwipeToDelete.tsx`, `src/shared/lib/swipe-geometry.ts`, `src/pages/notes/ui/NoteCard.tsx` | [`RULE-NOTE-007`](rules/note-persistence.md)이 저장소 계층만 덮는다. 스와이프 제스처·임계값은 미정본 |
| G3. 되돌리기 경쟁 조건 | `src/features/note/delete/model/note-actions.ts`, `docs/solutions/logic-errors/undo-completion-must-carry-captured-note-identity.md` | 실제로 고친 버그가 있고 해결 문서까지 있는데 `RULE`이 없다 |
| G4. 이메일 문의 | `src/features/support/contact/model/contact-draft.ts`, `src/features/support/contact/model/use-contact-support.ts`, `src/pages/settings/ui/SettingsPage.tsx` | 블록 없음. `POL-PRIVACY-001`(기기 밖으로 안 나간다)과의 관계 미검토 |
| G5. 삽입 결과 보고 | `src/features/scripture/insert/model/insert-verse.ts` | 블록 없음. `RULE-EDIT-*`의 삽입 규칙과 겹친다 |
| G6. 자동저장 변경 | `src/features/note/autosave/model/useAutoSave.ts` (+78줄) | [`RULE-EDIT-011`~`013`](rules/editor-insert.md)이 여전히 맞는지 대조하지 않았다 |

각 영역에 자동 증거는 이미 있다(`note-actions.test.ts` 8건, `contact-draft.test.ts`, `insert-verse.test.ts`, `swipe-geometry.test.ts`). **정본만 없다.** 커버리지 숫자(`RULE` 60건)를 앱 전체의 커버리지로 읽으면 안 되는 이유다.

## F. 이 위키 자체의 다음 단계

지금은 문서와 검사 스크립트까지만 있다. 연구 문서가 말하는 "정책 → 실행 증거" 고리를 닫으려면 다음이 남아 있다.

1. **`node wiki/check.mjs`를 CI에 추가** — 지금은 사람이 직접 돌려야 한다. ⚠️ **검사기는 실행 위치에 따라 결과가 달라진다** — `by-task.md`의 백틱 경로 검사가 `.worktrees/`처럼 gitignore된 디렉터리를 실재 경로로 요구해서, `main` 체크아웃에서는 통과하고 새 clone이나 워크트리에서는 실패했다(2026-09-05에 해당 토큰만 고쳤다). CI에 붙이기 전에 **깨끗한 clone에서 한 번 돌려 본다.** `.github/workflows/ci.yml`의 job은 `working-directory: apps/ch-life`이므로 이 스텝만 `working-directory: .`로 되돌려야 하고, `pnpm install`은 필요 없다(순수 Node). 추가하는 커밋에서 이 항목과 [`README.md`](README.md) 5절의 "CI 연결과 PR 템플릿은 아직 하지 않았다" 문구도 같이 지운다.
2. **PR 템플릿** — 바뀌는 `POL/RULE/CONTRACT` ID, 새 예시, 자동 증거, 수동 QA 결과를 적게 한다.
3. **UI 자동 증거** — `@testing-library/react-native`를 넣으면 `SHOULD` 규칙 상당수가 `MUST`로 올라간다.
4. **회귀 fixture** — 실제로 내보낸 `.md` 파일을 테스트 자산으로 고정한다. 관측 계층이 없는 이 앱에서 유일하게 "현실"을 담은 재현 자산이다.
5. ~~**B절 중복 정리** — 상수·함수 중복(B2·B3)~~ — 2026-09-20 FSD 전환에서 해소.

가장 먼저 고칠 것은 위키가 아니라 코드 쪽이다. **B10(`1 John 1:1` → 요한복음 삽입)은 틀린 데이터를 조용히 넣는다.** D1·D2는 해소됐고, D5는 아직 사용자에게 노출된 문구다.
