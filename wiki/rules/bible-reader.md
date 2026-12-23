# RULE-BIBLE — 성경 리더와 인용 삽입 진입점

상위 정책: [`POL-SCRIPTURE-002`](../policy/POL-SCRIPTURE.md), [`POL-SCRIPTURE-001`](../policy/POL-SCRIPTURE.md)(RULE-BIBLE-006)

리더는 **하나의 컴포넌트(`BibleReader`)가 세 진입점에 재사용**되는 구조다. 탐색·검색은 같고, 홈은 책 목록부터 시작하며 에디터 모달·태블릿 패널만 저장 위치를 복원한다.

```text
BibleReader ─┬─ src/pages/bible-reader/ui/BibleReaderPage.tsx           (홈 → 전체화면, insertMode="none")
             ├─ BibleBrowser            (에디터 → 모달/사이드바, "currentNote")
             └─ BiblePanel "성경" 탭     (태블릿 우측 패널, "currentNote")
```

---

## RULE-BIBLE-001 · 3단 탐색

```yaml
id: RULE-BIBLE-001
policy: POL-SCRIPTURE-002
requirement: SHOULD
statement: 성경은 책 목록 → 장 그리드 → 절 목록 3단으로 탐색한다. 책 목록은 구약/신약 세그먼트로 나뉘고, 리더 안의 "뒤로"는 한 단계씩 거슬러 올라간다.
implemented_by:
  - apps/ch-life/src/widgets/scripture-browser/ui/BibleReader.tsx
  - apps/ch-life/src/widgets/scripture-browser/ui/ChapterGrid.tsx
  - apps/ch-life/src/widgets/scripture-browser/ui/VerseList.tsx
verified_by:
  - test: apps/ch-life/src/entities/scripture/api/__tests__/books-meta.test.ts#구약 39권 / 신약 27권
  - manual: 책 → 장 → 절 → 뒤로 이동
confidence: 기록됨
source:
  - docs/plans/2026-05-17-ch-life-v1-spec.md 4.2
```

구약 39권·신약 27권의 순서와 한국어 이름은 `books-meta.ts`가 정본이며, 장·절 수는 `bible.json`에서 계산한다(하드코딩하지 않는다).

리더 안의 "← 뒤로"와 화면 헤더의 "←"는 다른 것이다. 앞은 탐색 단계, 뒤는 화면 이탈이다.

## RULE-BIBLE-002 · 검색 입력 해석

```yaml
id: RULE-BIBLE-002
policy: POL-SCRIPTURE-002
requirement: MUST
statement: 성경 검색창은 "골"(책) / "골 3"(장) / "골 3:20"(절) 세 가지를 구분해 해당 단계로 바로 이동한다. 영어 책 이름도 같게 동작한다.
implemented_by:
  - apps/ch-life/src/widgets/scripture-browser/lib/browser-search.ts
  - apps/ch-life/src/widgets/scripture-browser/lib/level-from-ref.ts
verified_by:
  - test: apps/ch-life/src/widgets/scripture-browser/lib/__tests__/browser-search.test.ts
  - test: apps/ch-life/src/widgets/scripture-browser/lib/__tests__/level-from-ref.test.ts
confidence: 코드추론
```

본문 자동완성의 참조 문법([`RULE-REF-001`](scripture-ref.md))과 **다른 문법**이다. 이쪽은 장·절이 선택적이고 범위를 받지 않는다. 책 이름 해석만 `book-map`을 공유한다.

절까지 입력해도 이동 단위는 장이다 — 절 목록으로 가지만 해당 절로 스크롤하거나 강조하지는 않는다(v1 spec 4.4의 계획분 미구현).

## RULE-BIBLE-003 · 읽던 위치는 책·장까지 전역 하나

```yaml
id: RULE-BIBLE-003
policy: POL-SCRIPTURE-002
requirement: MUST
statement: 에디터 모달·태블릿 패널은 마지막으로 본 책과 장을 settings.lastBibleRef에 "Gen 1" 형태로 저장하고 다음 진입 때 그 장부터 시작한다. 홈 성경은 매번 책 목록부터 연다. 절 스크롤 위치는 저장하지 않는다.
implemented_by:
  - apps/ch-life/src/widgets/scripture-browser/model/useBiblePosition.ts
  - apps/ch-life/src/features/settings/change/model/settings-validator.ts
  - apps/ch-life/src/pages/bible-reader/ui/BibleReaderPage.tsx
verified_by:
  - test: apps/ch-life/src/pages/bible-reader/ui/__tests__/BibleReaderPage.test.tsx
  - test: apps/ch-life/src/widgets/scripture-browser/lib/__tests__/level-from-ref.test.ts
  - test: apps/ch-life/src/features/settings/change/model/__tests__/settings-validator.test.ts#lastBibleRef
confidence: 기록됨
source:
  - docs/plans/2026-06-07-bible-reader-default-design.md 5절
```

위치는 `settings.lastBibleRef` 하나를 공유한다. 홈에서도 책이나 장을 선택하면 위치를 저장하지만, 홈 진입 시에는 그 값을 복원하지 않고 책 목록부터 연다. 저장 실패나 값 손상 시 에디터 모달·태블릿 패널도 책 목록부터 시작한다.

이 필드는 `settings.json` 파싱에서 **관대하게** 처리한다 — 값이 없거나 타입이 틀려도 파일 전체를 버리지 않고 `null`로 떨어진다. 구버전 설정 파일이 통째로 날아가는 회귀를 막기 위한 명시적 설계다([`RULE-SET-002`](settings-theme.md)).

## RULE-BIBLE-004 · 진입점마다 삽입 동작이 다르다

```yaml
id: RULE-BIBLE-004
policy: POL-SCRIPTURE-002
requirement: SHOULD
statement: 홈에서 연 성경은 읽기 전용이라 삽입 버튼을 렌더하지 않는다. 에디터 모달과 태블릿 패널에서만 절 옆 ＋ 버튼으로 현재 노트에 인용을 넣는다.
implemented_by:
  - apps/ch-life/src/pages/bible-reader/ui/BibleReaderPage.tsx (insertMode="none")
  - apps/ch-life/src/widgets/scripture-browser/ui/VerseList.tsx (InsertMode)
  - apps/ch-life/src/pages/notes/ui/BiblePanel.tsx
verified_by:
  - test: apps/ch-life/src/widgets/scripture-browser/ui/__tests__/BibleReader.test.tsx
  - manual: 홈 → 성경에는 ＋ 없음 / 에디터 → 성경 모달에는 ＋ 있음
confidence: 기록됨
source:
  - docs/plans/2026-06-07-bible-reader-entrypoints-design.md
```

이 배치는 **선행 설계를 의도적으로 뒤집은 것**이다. 원래는 홈에서 절을 담으면 새 노트를 만들어 넣는 흐름이었으나, 홈 성경을 순수 읽기로 정리했다([`ADR-0011`](../decisions/ADR-0011-bible-entrypoints.md)). 덕분에 "성경만 읽었는데 빈 노트가 생기는" 부작용도 사라졌다.

`newNote` 모드는 2026-09-20 FSD 전환에서 타입에서 지웠다. `InsertMode`는 이제 `"currentNote" | "none"` 둘이다.

## RULE-BIBLE-005 · 장 이동은 실제 장 수 안에서만

```yaml
id: RULE-BIBLE-005
policy: POL-SCRIPTURE-002
requirement: MUST
statement: 이전/다음 장 버튼은 1장과 마지막 장에서 비활성화된다. 장 수는 bible.json에서 계산한다.
implemented_by:
  - apps/ch-life/src/entities/scripture/api/books-meta.ts (chapterCount)
  - apps/ch-life/src/widgets/scripture-browser/ui/VerseList.tsx
verified_by:
  - test: apps/ch-life/src/entities/scripture/api/__tests__/books-meta.test.ts
confidence: 코드추론
```

책 경계를 넘어 다음 책으로 이어지지는 않는다(요한복음 21장 다음은 사도행전이 아니라 막다른 곳).

데이터에 없는 장으로 들어가면 빈 목록 대신 `{책} {장}장 본문이 아직 없습니다`를 보여준다.

## RULE-BIBLE-006 · 브라우저 삽입은 정식 한국어 표기의 단절

```yaml
id: RULE-BIBLE-006
policy: POL-SCRIPTURE-001
requirement: SHOULD
statement: 절 옆 ＋로 넣는 인용의 참조 문자열은 "{정식한국어책명} {장}:{절}" 이며 언제나 한 절이다. 범위 인용은 이 경로로 만들 수 없다.
implemented_by:
  - apps/ch-life/src/widgets/scripture-browser/ui/VerseList.tsx
verified_by:
  - test: apps/ch-life/src/widgets/scripture-browser/ui/__tests__/BibleReader.test.tsx#＋는 한 절만 삽입
  - manual: 성경 리더에서 ＋로 한 절을 넣고 저장된 인용 참조 문자열을 확인
confidence: 코드추론
```

리더 테스트가 ＋를 눌러 삽입 콜백에 전달되는 표기를 검증한다.

이 경로로 만든 참조는 본문 자동완성이 만든 참조와 표기가 다르며, 그 차이가 검색 결과에 그대로 드러난다([`RULE-SEARCH-005`](search.md)).

삽입 위치는 커서 자리가 아니라 **본문 맨 끝**이다(인용 + 빈 문단을 덧붙인다 — `features/scripture/insert`의 `insertVerse`, 호출은 `widgets/note-editor`의 `useNoteDraft().insertRef`). v1 spec 4.3의 "현재 커서 위치 삽입"은 구현되지 않았다.

## RULE-BIBLE-007 · 삽입해도 리더는 닫히지 않는다

```yaml
id: RULE-BIBLE-007
policy: POL-SCRIPTURE-002
requirement: SHOULD
statement: 절을 노트에 담아도 시트·사이드바·패널은 열린 상태를 유지해 연속으로 여러 절을 담을 수 있다.
implemented_by:
  - apps/ch-life/src/widgets/scripture-browser/ui/BibleBrowser.tsx
  - apps/ch-life/src/pages/notes/ui/BiblePanel.tsx
verified_by:
  - manual: 절 두 개를 연속으로 담아도 시트가 유지된다
confidence: 기록됨
source:
  - docs/plans/2026-05-17-ch-life-v1-spec.md 4.3
```

삽입 성공·실패는 `useNoteDraft().insertRef`가 3초 배너로 알린다. 폰 모달 안에서는 `ActionBannerHost`가 같은 피드백을 표시한다.

## RULE-BIBLE-008 · 절에서 본문 인용 노트 열기

```yaml
id: RULE-BIBLE-008
policy: POL-SCRIPTURE-002
requirement: MUST
statement: 홈 성경·에디터 성경·태블릿 성경에서 절 본문을 누르면 선택한 절과 인용 노트 수·목록을 표시하고, 0건도 명시한다. 모든 로컬 노트의 본문 quote.verses 중 책 코드·장·절이 모두 일치하는 노트만 한 번씩 센다. 목록에서 기존 노트를 열고 같은 절로 돌아올 수 있다.
implemented_by:
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (listCitingNotes)
  - apps/ch-life/src/widgets/scripture-browser/ui/VerseList.tsx
  - apps/ch-life/src/widgets/scripture-browser/ui/BibleReader.tsx
  - apps/ch-life/src/widgets/scripture-browser/ui/VerseNotes.tsx
  - apps/ch-life/src/pages/bible-reader/ui/BibleReaderPage.tsx
  - apps/ch-life/src/pages/note-editor/ui/NoteEditorPage.tsx
  - apps/ch-life/src/pages/notes/ui/TabletWorkspace.tsx
  - apps/ch-life/src/widgets/note-editor/model/save-live.ts (saveBeforeSwitch)
verified_by:
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts#note-repo listCitingNotes
  - test: apps/ch-life/src/widgets/scripture-browser/ui/__tests__/BibleReader.test.tsx
  - test: apps/ch-life/src/pages/bible-reader/ui/__tests__/BibleReaderPage.test.tsx
  - test: apps/ch-life/src/pages/note-editor/ui/__tests__/verse-note-links.test.tsx
  - manual: 폰·태블릿에서 실제 WebView 마지막 입력, 노트 이동·복귀, 접근성 읽기 순서 및 테마 확인
confidence: 기록됨
source:
  - https://github.com/zzzRYT/ch-notes/issues/88
```

- [CONTRACT-DOMAIN-NOTE](../contracts/CONTRACT-DOMAIN-NOTE.md)의 인용 스냅샷을 쓴다. 범위 안 각 절을 연결하며 대표 본문(생명양식), 자유 텍스트, `quote.ref`와 `citedRefs`의 표기는 무관하다. 최근 200건과 독립적으로 조회하며 별도 연결 데이터나 새 노트·카드를 만들지 않는다.
- 절 본문과 ＋는 다른 버튼이다. 홈에는 ＋가 없다. 목록에서 뒤로 가면 해당 장의 절 목록이 열린다. 조회 오류는 0건과 구분해 다시 시도할 수 있다.
- 폰은 노트 화면을 스택에 열고 복귀 시 선택한 절을 다시 조회한다. 태블릿은 성경 패널을 유지하고 가운데 편집기에서 해당 id를 연다. 현재 노트라면 다시 불러오지 않는다. 저장·삭제·복원·가져오기 후 열린 목록도 다시 조회한다.
- 다른 노트로 바꾸기 전에는 [RULE-EDIT-018](editor-insert.md)의 자동저장 경로로 WebView 본문까지 저장한다. 이 전환에서는 본문을 읽지 못해도 이동을 중단한다. 실패하면 목록에서 오류를 알리고 재시도할 수 있다.
