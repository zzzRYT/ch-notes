# RULE-EDIT — 에디터, 인용 삽입, 자동저장

상위 정책: [`POL-SCRIPTURE-001`](../policy/POL-SCRIPTURE.md), [`POL-NOTE-001`](../policy/POL-NOTE.md), [`POL-NOTE-002`](../policy/POL-NOTE.md), [`POL-NOTE-003`](../policy/POL-NOTE.md)(RULE-EDIT-009), [`POL-PORT-001`](../policy/POL-PORTABILITY.md)(RULE-EDIT-010)

에디터는 WebView 리치 에디터가 아니라 **블록 배열을 직접 그리는 네이티브 RN 에디터**다([`ADR-0001`](../decisions/ADR-0001-native-block-editor.md)). 문단은 각각 하나의 `TextInput`이고, 성경 인용은 편집 불가능한 카드다.

```text
body: BlockNode[]
  ├ { paragraph }  → <ParagraphInput/>   (편집 가능)
  ├ { quote }      → <QuoteBlock/>       (읽기 전용)
  └ …
```

RN 컴포넌트 테스트 라이브러리가 설치되어 있지 않으므로, 이 계층의 **순수 함수는 자동 검증되고 상호작용은 수동 확인**이다.

---

## RULE-EDIT-001 · 확정 트리거는 space 또는 개행

```yaml
id: RULE-EDIT-001
policy: POL-SCRIPTURE-001
requirement: MUST
statement: 유효한 참조 바로 뒤에 공백이나 개행이 입력되면 인용 블록으로 확정한다. 문단 끝뿐 아니라 문단 중간에서도 동작한다. WebView 에디터에서는 문단뿐 아니라 제목·글머리·할 일·인용문 블록 안에서도 확정하고, 인용 카드는 항상 최상위 블록으로 놓인다.
implemented_by:
  - apps/ch-life/src/features/scripture/insert/model/autocomplete.ts
  - apps/ch-life/src/widgets/note-editor/ui/ParagraphInput.tsx
  - apps/ch-life/src/widgets/note-editor/lib/verse-bridge.ts (postTrigger — 트리거 가드)
  - apps/ch-life/src/widgets/note-editor/lib/verse-insert.ts (verseShape, verseInsertTransaction)
verified_by:
  - test: apps/ch-life/src/features/scripture/insert/model/__tests__/autocomplete.test.ts#detectTriggeredRef
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/verse-insert.test.ts
  - manual: 제목·글머리·할 일·인용문 안에서 "창1:2 " 입력과 Enter (iOS WKWebView + 한글 IME, Android) — 실기기 확인 필요
confidence: 기록됨
source:
  - DESIGN.md "자동완성 UX 디테일" 구현 갱신(2026-05-31)
```

계획 단계의 확정 키는 `Tab`이었으나 **space로 바뀌었다**([`ADR-0002`](../decisions/ADR-0002-space-trigger.md) — 바꾼 이유는 기록되어 있지 않다).

⚠️ **자동완성이 인식하는 문법은 `parseRef`보다 좁고, 한 지점에서 어긋난다.** 트리거 패턴의 영어 책 토큰은 `[A-Za-z]{2,20}`이라 **숫자로 시작하는 책 이름을 담지 못한다.** `1 John 1:1 `을 치면 패턴이 뒤에서부터 `John 1:1`만 잘라내고, 그 문자열은 요한복음으로 정상 해석되므로 **요한일서가 아니라 요한복음 1:1이 삽입된다.** `2 John`·`3 John`도 같다. `1 Peter`·`1 Kings`처럼 축약이 겹치지 않는 책은 조용히 트리거되지 않는다. 한국어 표기(`요일 1:1`)는 영향이 없다. → [`drift.md` B10](../drift.md)

판정은 필드 끝을 보는 것이 아니라 **이전 값과 다음 값의 차이 구간**을 훑는다. 덕분에 `안녕하세요 창 1:3 누구세요`의 가운데 참조도, 붙여넣기도 동일하게 처리된다.

개행에는 추가 처리가 있다. Enter를 누르면 아래 줄의 개행과 붙어 같은 문자열이 두 가지 순서로 만들어질 수 있어(`…3\n[\n]누구` vs `…3[\n]\n누구`), 단순 접두 비교로는 참조가 `\n`으로 끝나 매칭이 깨진다. 그래서 **같은 문자가 연속된 구간의 맨 앞**까지 되짚어 트리거 위치를 잡는다(코드 주석에 상세 기록).

**WebView 에디터의 확정 위치.** 웹이 트리거를 보내는 자리는 `verseShape`가 허용하는 곳뿐이다 — 최상위 문단·제목, 인용문 안의 문단·제목, 목록(글머리·번호·할 일) 항목의 첫 문단. 코드 블록, 인용 노드 자체, 중첩 목록(목록 안 목록), 인용문 안의 목록·인용문, 항목의 둘째 이후 문단은 갈라 낼 안전한 방법이 없어 **트리거를 보내지 않는다(전과 같이 조용히 무시).** 저장 모델이 평탄한 `BlockNode[]`라 카드가 목록·인용문 안에 있으면 `docToBlocks`가 저장 때 **조용히 버리기** 때문에(화면에는 보이지만 다시 열면 사라진다), 가드를 풀되 카드는 반드시 최상위로 꺼낸다.

Enter는 블록이 이미 나뉜 뒤에 응답이 온다(목록에서는 새 항목이 먼저 생긴다). 응답 때 ⑴ 참조가 앞 블록의 끝이고 ⑵ 바로 뒤에 Enter가 만든 형제 블록(항목)이 있고 ⑶ 그것이 평범한 텍스트 블록일 때만 끼운다. 하나라도 어긋나면 버린다 — 추측해서 삽입하지 않는다.

범위 인용의 구분자는 여기서만 **공백 없이 붙여 써야** 한다(`1:1-3`). 트리거가 space이므로 `1:1 - 3`은 `- 3`을 치기 전에 이미 단절 `1:1`로 확정되기 때문이다.

## RULE-EDIT-002 · 삽입은 문단을 3분할한다

```yaml
id: RULE-EDIT-002
policy: POL-SCRIPTURE-001
requirement: MUST
statement: 인용 확정 시 원래 문단은 [참조 앞 텍스트] / [인용 블록] / [참조 뒤 텍스트] 세 블록으로 나뉜다. 참조 문자열과 트리거 공백은 사라진다.
implemented_by:
  - apps/ch-life/src/features/scripture/insert/model/autocomplete.ts (splitAtRef)
  - apps/ch-life/src/features/scripture/insert/model/split-paragraph.ts (splitParagraphWithQuote)
  - apps/ch-life/src/widgets/note-editor/ui/NoteEditor.tsx (handleTrigger)
verified_by:
  - test: apps/ch-life/src/features/scripture/insert/model/__tests__/autocomplete.test.ts#splitAtRef
confidence: 코드추론
```

`오늘 본문은 골 3:20 입니다` + space → `오늘 본문은` / 인용(골 3:20) / `입니다`.

**원본 참조 텍스트는 남지 않는다.** v1 spec 3.3은 "자동완성으로 삽입 시 원본 텍스트 유지"였으나 구현은 제거하는 쪽이다([`drift.md`](../drift.md)). 인용 블록 머리글이 이미 참조를 정식 이름으로 보여주므로 중복이라는 판단으로 읽힌다 — 다만 이 전환의 근거는 기록되어 있지 않다.

앞 텍스트의 꼬리 공백은 잘라내고, 뒤 텍스트는 그대로 보존한다. 본문 조회에 실패하면 분할 자체를 하지 않는다(`splitParagraphWithQuote`가 `null` 반환).

## RULE-EDIT-003 · 삽입 후 캐럿은 인용 다음 문단

```yaml
id: RULE-EDIT-003
policy: POL-SCRIPTURE-001
requirement: SHOULD
statement: 인용 블록이 삽입되면 캐럿은 그 아래 새 문단으로 이동해, 사용자가 손을 떼지 않고 계속 쓸 수 있어야 한다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/ui/NoteEditor.tsx (focusOnMountIdx)
  - apps/ch-life/src/widgets/note-editor/ui/ParagraphInput.tsx (focusOnMount)
verified_by:
  - manual: 문단 중간에서 "창 1:1 " 입력 → 인용 삽입 후 그 아래 칸에 커서가 있다
confidence: 기록됨
source:
  - docs/plans/2026-05-17-ch-life-v1-spec.md 3.4 (비동기 입력 흐름 — 입력 흐름이 끊기면 안 됨)
```

포커스 대상은 삽입된 인용의 다음 인덱스(`idx + 2`)이며, **한 번만** 발동하고 즉시 해제된다. 그렇게 하지 않으면 이후 backspace 병합 등으로 같은 인덱스에 다른 문단이 마운트될 때 포커스를 가로챌 수 있다(코드 주석).

## RULE-EDIT-004 · 인용 블록 앞 backspace는 인용을 지우고 문단을 합친다

```yaml
id: RULE-EDIT-004
policy: POL-NOTE-001
requirement: SHOULD
statement: 인용 블록 바로 아래 문단의 맨 앞에서 backspace를 누르면 인용 블록이 삭제되고, 위·아래 문단이 하나로 합쳐진다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/ui/NoteEditor.tsx (handleBackspaceAtStart)
  - apps/ch-life/src/widgets/note-editor/ui/ParagraphInput.tsx (handleKeyPress)
verified_by:
  - manual: 인용 아래 문단 첫 칸에서 backspace → 인용이 사라지고 위 문단 끝에 이어붙는다
confidence: 코드추론
```

인용 블록 자체는 포커스를 받을 수 없으므로, 지우는 유일한 경로가 이 동작이다. 위쪽이 문단이면 세 블록을 하나로 합치고, 위쪽이 없거나 문단이 아니면 인용만 제거한다.

**인용을 지우는 다른 UI는 없다.** v1 spec 3.2의 "Error 상태 휴지통 버튼"은 구현되지 않았다.

## RULE-EDIT-005 · 힌트 칩은 유효할 때만 뜬다

```yaml
id: RULE-EDIT-005
policy: POL-SCRIPTURE-001
requirement: SHOULD
statement: 커서 바로 앞이 본문 조회에 성공하는 참조일 때만 화면 하단에 떠 있는 힌트 칩(참조 + space 안내)을 보여준다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/ui/NoteEditor.tsx (liveHint)
verified_by:
  - manual: "창 1:1" 입력 중 하단 칩 표시, "창 99:99"에서는 미표시
confidence: 기록됨
source:
  - DESIGN.md "자동완성 UX 디테일" (떠 있는 힌트 칩 — 당초의 인라인 회색 미리보기 대신)
```

계획 단계의 "커서 옆 인라인 칩"(v1 spec 3.1) 대신 **화면 하단 고정 칩**이다. RN `TextInput`에는 인라인 데코레이션을 얹을 수단이 없다는 것이 실질적 이유로 읽힌다.

칩은 안내일 뿐 조작 대상이 아니다(`pointerEvents="none"`) — 탭해서 확정할 수 없다. v1 spec의 "칩 직접 탭 → 확정"은 미구현이다.

## RULE-EDIT-006 · 인용 블록은 편집할 수 없다

```yaml
id: RULE-EDIT-006
policy: POL-SCRIPTURE-001
requirement: SHOULD NOT
statement: 인용 블록의 본문은 사용자가 수정할 수 없다. 표시 형태(카드/인용바/접힘)만 설정에 따라 달라진다. 참조를 다른 구절로 바꾸는 것은 본문 수정이 아니다 — RULE-EDIT-014의 시트가 인용 블록을 통째로 다시 만든다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/ui/QuoteBlock.tsx
verified_by:
  - manual: 인용 블록을 탭해도 커서가 들어가지 않는다
confidence: 코드추론
```

인용 본문은 성경 데이터의 사본이므로 노트 안에서 변형되지 않는다. 글자 단위로 고칠 수 있는 곳은 없고, 할 수 있는 일은 **참조를 바꿔 새 사본으로 교체하는 것**뿐이다([`RULE-EDIT-014`](#rule-edit-014--인용을-눌러-참조를-바꾼다)). 세 가지 표시 변형 중 `collapse`의 머리줄은 접기/펴기이며, 접힘 상태는 저장되지 않는다.

## RULE-EDIT-007 · 인용 상태는 항상 loaded

```yaml
id: RULE-EDIT-007
policy: POL-SCRIPTURE-001
requirement: MUST
statement: 저장되는 인용 블록의 status는 언제나 "loaded"다. "loading"과 "error"는 타입에는 있으나 어떤 코드 경로에서도 생성되지 않는다. 인용 블록은 makeQuoteBlock으로만 만들고, 예외는 마크다운 파서 하나다.
implemented_by:
  - apps/ch-life/src/entities/note/model/citation.ts (makeQuoteBlock)
  - apps/ch-life/src/features/scripture/insert/model/split-paragraph.ts
  - apps/ch-life/src/features/scripture/insert/model/insert-verse.ts
  - apps/ch-life/src/entities/note/api/markdown-parse.ts
verified_by:
  - test: apps/ch-life/src/entities/note/model/__tests__/types.test.ts
  - test: apps/ch-life/src/features/scripture/insert/model/__tests__/insert-verse.test.ts
confidence: 코드추론
```

본문 조회가 **삽입보다 먼저** 일어나고 실패하면 삽입 자체를 취소하므로, 비어 있거나 실패한 인용이 노트에 들어갈 수 없다. 조회가 메모리 접근이라 로딩 시간이 없다는 사실이 이 단순화를 가능하게 했다.

결과적으로 v1 spec 3.2의 3상태 인용 블록(Loading/Loaded/Error)은 **렌더러에만 남고 도달 불가능한 코드**가 되었다. `QuoteBlock`의 `loading`/`error` 분기는 지금 죽은 코드다([`drift.md`](../drift.md)).

## RULE-EDIT-008 · 자동저장은 두 단계 디바운스

```yaml
id: RULE-EDIT-008
policy: POL-NOTE-001
requirement: SHOULD
statement: WebView 본문은 입력이 멈추고 조합 중이 아니면 500ms 뒤 블록 배열로 반영되고, 노트 전체는 그로부터 500ms 뒤 DB에 저장된다. 성공은 알리지 않고 실패만 상단 배너로 알린다. 에디터 상단에는 완료·키보드 닫기 버튼을 두지 않는다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/lib/doc-sync-bridge.ts (DEBOUNCE_MS = 500)
  - apps/ch-life/src/features/note/autosave/model/useAutoSave.ts (delayMs = 500)
  - apps/ch-life/src/widgets/note-editor/model/useNoteDraft.ts (폰·태블릿 공통 배선)
  - apps/ch-life/src/pages/note-editor/ui/NoteEditorPage.tsx (완료·키보드 닫기 버튼 없음)
verified_by:
  - test: apps/ch-life/src/features/note/autosave/model/__tests__/useAutoSave-payload.test.ts
  - test: apps/ch-life/src/widgets/note-editor/model/__tests__/useNoteDraft.test.tsx
  - manual: 입력 중단 후 약 1초 뒤 저장, 앱 재시작 시 보존
confidence: 코드추론
```

한글 조합 중에는 WebView가 전송을 미룬다. 입력 직후 화면을 떠날 때는 [`RULE-EDIT-018`](#rule-edit-018--화면을-떠나기-전에-마지막-입력까지-저장하고-실패하면-남는다)에 따라 마지막 입력을 저장한다.

자동저장과 화면 전환 직전 저장 모두 불러온 초안이나 마지막으로 저장한 값과 저장 내용이 같으면 UPDATE를 생략한다. 열람만으로 수정일 순서가 바뀌는 일을 막는다. 저장에 실패한 값은 다시 저장할 수 있다.

## RULE-EDIT-009 · citedRefs는 저장할 때 본문에서 재계산한다

```yaml
id: RULE-EDIT-009
policy: POL-NOTE-003
requirement: MUST
statement: 노트의 citedRefs는 사용자가 관리하는 값이 아니라, 저장 시점에 body의 quote 블록에서 등장 순서대로 중복 없이 추출한 결과다.
implemented_by:
  - apps/ch-life/src/entities/note/model/cited-refs.ts
  - apps/ch-life/src/features/note/autosave/model/save-payload.ts (buildSavePayload)
verified_by:
  - test: apps/ch-life/src/entities/note/model/__tests__/cited-refs.test.ts
  - test: apps/ch-life/src/features/note/autosave/model/__tests__/useAutoSave-payload.test.ts
confidence: 코드추론
```

인용을 지우면 `citedRefs`에서도 자동으로 빠진다. 이 배열은 검색 색인의 입력이자([`RULE-SEARCH-001`](search.md)) 태블릿 "인용" 탭의 데이터 소스다.

저장되는 문자열은 **사용자가 입력한 그대로**이며 정규화되지 않는다. 자동완성으로 넣으면 `창1:1`, 성경 브라우저로 넣으면 `창세기 1:1`이 되어 같은 절이 다른 문자열로 남는다([`RULE-SEARCH-005`](search.md)).

## RULE-EDIT-010 · 인라인 강조는 텍스트 안에 산다

```yaml
id: RULE-EDIT-010
policy: POL-PORT-001
requirement: MUST
statement: 굵게·기울임·밑줄·형광펜은 별도 스팬 모델이 아니라 블록 텍스트 안의 구분자(**굵게**, _기울임_, ++밑줄++, 형광펜 U+2062…U+2064)로 저장한다.
implemented_by:
  - apps/ch-life/src/entities/note/model/types.ts (InlineMark)
  - apps/ch-life/src/entities/note/lib/inline-marks.ts
  - apps/ch-life/src/widgets/note-editor/lib/rich-doc.ts (에디터 문서 ↔ 저장 텍스트)
verified_by:
  - test: apps/ch-life/src/entities/note/lib/__tests__/inline-marks.test.ts
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/rich-doc.test.ts
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/editor-formats.test.ts#강조 세 개를 겹쳐도 유지된다
confidence: 기록됨
source:
  - apps/ch-life/src/entities/note/model/types.ts 주석 (스팬 모델을 피한 이유)
```

모든 텍스트 블록이 `text: string` 하나만 갖게 되어, 마크다운 내보내기·검색용 평문 추출·목록 미리보기·인용 참조 추출이 **구분자만 벗기면** 되는 구조가 된다(코드 주석에 명시된 근거).

대가: 사용자가 본문에 문자 그대로 `**`를 쓰면 강조로 해석된다. 이스케이프 수단은 없다.

구분자 글자가 든 평문도 같다 — `a_b_c`를 치거나 붙여넣으면 다시 열 때 `b`가 기울임이 되고 `_` 두 개가 사라진다. 저장 형식의 한계라 이 형식을 유지하는 한 남는다.

**형광펜은 보이지 않는 글자로 감싼다.** `U+2062`(시작)…`U+2064`(끝)이고 한 색이다. `==`를 쓰지 않은 것은 사용자가 친 글(`a == b`)이나 이미 저장된 글이 강조로 바뀌면 안 되기 때문이다. 키보드로 칠 수 없는 글자라 겹치지 않고, 이 형식을 모르는 앱 번들이나 마크다운 앱에서도 글자만 그대로 보인다. 바깥쪽에 감싸며, 붙여넣은 글에 섞인 같은 두 글자는 저장할 때 뺀다. 목록 미리보기·검색 색인은 `stripInlineMarks`가 걷어낸다. 옛 번들이 색인한 노트는 이 글자가 남아 단어 중간에서 끊길 수 있다(FTS5 `unicode61`은 이 글자를 구분자로 본다). 새 번들에서 본문을 다시 저장하면 바로잡힌다.

**WebView 에디터(현재 앱).** 입력은 키보드 위 서식 툴바([`RULE-EDIT-015`](#rule-edit-015--서식-툴바는-저장되는-서식만-보인다)), `**굵게**`·`_기울임_`·`++밑줄++` 입력 단축, Cmd+B/I/U로 한다. 편집 중에는 구분자가 보이지 않고 실제 서식으로 보인다. 저장할 때 `inlineToMarkdown`이 구분자를 붙이고, 열 때 `markdownToInline`이 걷어낸다. 짝이 없는 구분자(`snake_case`의 `_`)는 강조로 해석하지 않는다.

구분자를 숨기지 않는다는 [`ADR-0026`](../decisions/ADR-0026-visible-inline-delimiters.md)은 앱에 연결되지 않은 네이티브 에디터의 결정이다([`drift.md`](../drift.md) B32).

## RULE-EDIT-011 · 메타 헤더 이동 순서와 설교자 후보

```yaml
id: RULE-EDIT-011
policy: POL-NOTE-002
requirement: MUST
statement: 폰과 태블릿에서 설교자는 직접 입력하거나 기존 노트의 이름을 선택한다. Return은 후보를 선택하지 않고 제목 → 날짜 → 설교자 → 장소 → 생명양식 순으로 이동한다. 폰은 마지막 칸에서 본문 시작으로 이동한다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/lib/field-nav.ts
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (listPreacherNames)
  - apps/ch-life/src/widgets/note-editor/model/useNoteDraft.ts (setPreacher)
  - apps/ch-life/src/pages/note-editor/ui/NoteEditorPage.tsx
  - apps/ch-life/src/pages/notes/ui/TabletWorkspace.tsx
  - apps/ch-life/src/widgets/note-editor/ui/SermonMetaHeader.tsx
  - apps/ch-life/src/widgets/note-editor/ui/DatePickerModal.tsx
verified_by:
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/field-nav.test.ts
  - test: apps/ch-life/src/widgets/note-editor/ui/__tests__/SermonMetaHeader.test.tsx
  - test: apps/ch-life/src/entities/note/api/__tests__/note-repo.test.ts#note-repo listPreacherNames
  - manual: 폰과 태블릿에서 큰 글씨로 후보 줄바꿈 확인, 키보드가 열린 채 한 번 탭해 선택한 뒤 Return으로 장소 이동, 다시 열어 저장값 확인
  - manual: VoiceOver로 설교자 입력 안내와 각 후보의 이름·버튼 역할을 확인하고 이중 탭으로 선택
  - manual: 외장 키보드(Android·iPad)에서 제목 칸 Tab → 날짜 → 달력 버튼 → 설교자 → 장소 → 생명양식, Shift+Tab 역순
  - manual: 달력 버튼에서 Enter/Space → 달력 열림 → 방향키/Tab·Enter로 날짜 선택 또는 Esc로 닫기 → 포커스가 날짜 칸으로 복귀
confidence: 기록됨
source:
  - docs/plans/2026-05-24-sermon-meta-header.md Task 8, Task 10
  - https://github.com/zzzRYT/ch-notes/issues/131
  - https://github.com/zzzRYT/ch-notes/issues/87
```

폰에서는 마지막 칸의 Return이 WebView의 `editor.focus('start')`를 호출한다. 태블릿은 마지막 칸에서 본문으로 포커스를 넘기지 않는다([drift B7](../drift.md)).

설교자 칸에 포커스가 오면 [`listPreacherNames()`](../contracts/CONTRACT-NOTE-REPO.md)로 후보를 한 번 읽는다. 빈 칸에는 최근 이름을, 입력 중에는 앞뒤 공백과 연속 공백을 정리한 입력이 포함된 이름을 대소문자 구분 없이 최대 3개 보여준다. 현재 입력과 완전히 같은 이름은 뺀다. 조회에 실패하거나 일치하는 이름이 없으면 후보 없이 직접 입력한다.

후보 버튼을 누르면 현재 노트의 설교자만 직접 입력과 같은 `setPreacher`로 바꿔 자동저장한다. 후보는 닫히고 포커스는 그대로여서 이어서 수정하거나 Return으로 장소로 이동할 수 있다. 포커스를 벗어나면 늦게 끝나는 조회도 무시한다.

메타 헤더는 스크롤 콘텐츠 상단에 놓여 본문과 함께 스크롤되어 올라간다 — 고정 헤더가 아니다.

**Tab / Shift+Tab과 달력 (#131)** — Tab 이동은 OS가 하는 포커스 이동이다. RN 코어는 Tab·방향키·Esc를 JS로 넘기지 않아서(`TextInput.onKeyPress`는 문자·Enter·Backspace뿐, View에는 `onKeyDown`이 없다) 앱이 Tab을 가로채 순서를 정할 수 없다. 그래서 순서는 화면 배치 그대로 두고, 그 위에서 아래를 보장한다.
- 날짜 칸 바로 뒤의 달력 버튼은 키보드 정지점이다(`focusable`, 포커스 링). 순서는 제목 → 날짜 → 달력 버튼 → 설교자 → 장소 → 생명양식. Return 키 이동(`nextMetaField`)은 달력 버튼을 건너뛴다.
- 달력 버튼에서 Enter/Space를 누르면 열린다(Android: 포커스된 Pressable의 click이 `onPress`로 간다. iOS: 전체 키보드 접근 사용 시). **실기기 미확인.**
- 달력은 Android에서 Esc·뒤로 가기로 닫힌다(`Modal.onRequestClose`). 날짜 칸·이전/다음 달·오늘 버튼은 모두 버튼이라 방향키/Tab과 Enter로 닿는다(Android, **실기기 미확인**). iOS는 전체 키보드 접근이 꺼져 있으면 키보드로 달력을 조작할 수 없다 — 그래서 날짜는 칸에 직접 입력하는 길이 정본이다([`RULE-EDIT-012`](#rule-edit-012--날짜는-관대하게-받고-엄격하게-저장한다)).
- 키보드(포커스된 달력 버튼)로 연 달력이 닫히면 포커스가 날짜 칸으로 돌아온다. 손가락으로 연 경우엔 옮기지 않는다 — 소프트 키보드가 뜨지 않게.

## RULE-EDIT-012 · 날짜는 관대하게 받고 엄격하게 저장한다

```yaml
id: RULE-EDIT-012
policy: POL-NOTE-002
requirement: MUST
statement: 날짜 입력은 구분자(. - / 공백)를 섞어 쓸 수 있고 연도를 생략하면 올해로 채운다. 저장 형식은 언제나 YYYY-MM-DD 문자열이며, 해석 불가한 입력은 저장하지 않고 직전 값으로 되돌린다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/lib/calendar.ts (parseFlexibleDate)
  - apps/ch-life/src/widgets/note-editor/ui/SermonMetaHeader.tsx (commitDate)
verified_by:
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/calendar.test.ts#parseFlexibleDate
  - manual: 해석 불가 입력 후 포커스 이동 시 직전 값 복원
confidence: 기록됨
source:
  - docs/plans/2026-05-24-sermon-meta-header.md Task 4, Task 8
```

`2026.5.30`, `2026-05-30`, `20260530`, `5/30`, `26.5.30` 모두 `2026-05-30`이 된다. 존재하지 않는 날짜(`2026-02-30`)는 실제 `Date`로 되돌려 검증하므로 통과하지 못한다.

날짜를 **타임스탬프가 아니라 달력 문자열로** 저장하는 이유는 타임존 이동 시 날짜가 하루 밀리는 것을 막기 위해서다(계획 문서에 "타임존 안전한 달력 문자열"로 명시).

날짜에서 설교자로 이동할 때도 날짜 입력을 먼저 확정한다. 달력 모달로 고른 값은 타이핑 중인 값을 이긴다. 그렇지 않으면 이후 blur가 낡은 입력으로 선택을 덮어쓴다(코드 주석).

## RULE-EDIT-013 · 생명양식은 실제 본문이 있을 때만 확인 표시

```yaml
id: RULE-EDIT-013
policy: POL-NOTE-002
requirement: MUST
statement: 생명양식 필드는 입력값으로 본문 조회가 성공할 때만 체크 표시를 보여주고 본문 미리보기 버튼을 활성화한다. 실패해도 입력 자체는 그대로 저장된다.
implemented_by:
  - apps/ch-life/src/features/scripture/insert/model/scripture-field.ts
  - apps/ch-life/src/widgets/note-editor/ui/SermonMetaHeader.tsx
  - apps/ch-life/src/widgets/note-editor/ui/ScripturePreviewModal.tsx
verified_by:
  - test: apps/ch-life/src/features/scripture/insert/model/__tests__/scripture-field.test.ts
confidence: 기록됨
source:
  - docs/plans/2026-05-24-sermon-meta-header.md Task 5, Task 7
```

검증은 참조 형식이 아니라 **본문이 실제로 조회되는지**로 한다. 실패해도 막지 않는다 — `요한계시록 전체`처럼 자유 형식으로 적는 경우를 허용하기 위해서다. 체크 표시는 "확인됨"이지 "올바름"이 아니다.

설교자 후보 선택은 생명양식 입력과 확인 표시를 바꾸지 않는다. 생명양식은 본문 중 인용(`citedRefs`)과 별개의 필드이며, 검색 색인에 들어가지 않는다(계획 문서에서 YAGNI로 명시적 제외).

## RULE-EDIT-014 · 인용을 눌러 참조를 바꾼다

```yaml
id: RULE-EDIT-014
policy: POL-SCRIPTURE-001
requirement: SHOULD
statement: 편집기의 인용 블록을 누르면 "인용 고치기" 시트가 열린다. 참조를 다시 입력하면 본문 미리보기가 바로 바뀌고, 조회되며 지금과 다른 구절일 때만 [바꾸기]가 켜진다. 바꾸면 그 자리의 인용이 makeQuoteBlock으로 다시 만들어지고 일반 본문 변경과 같은 자동저장 경로로 저장된다.
implemented_by:
  - apps/ch-life/src/features/scripture/insert/model/replace-quote.ts
  - apps/ch-life/src/widgets/note-editor/ui/QuoteEditModal.tsx
  - apps/ch-life/src/widgets/note-editor/ui/RichNoteEditor.tsx
  - apps/ch-life/src/widgets/note-editor/lib/verse-bridge.ts (카드 탭 → RN, 교체 → 웹)
  - apps/ch-life/src/widgets/note-editor/ui/QuoteBlock.tsx (네이티브 에디터 — 앱에 연결되지 않음, drift B32)
  - apps/ch-life/src/widgets/note-editor/ui/NoteEditor.tsx (같음)
verified_by:
  - test: apps/ch-life/src/features/scripture/insert/model/__tests__/replace-quote.test.ts#replaceQuoteRef
  - manual: 인용을 눌러 참조를 바꾸고 앱을 종료했다 다시 열면 바뀐 구절이 남아 있다 (iOS 시뮬레이터 13 mini collapse 변형 요 3:16 → 요 3:16~17, iPad Pro 13 quote 변형 수 17:11 → 17:11~12 — 3분할 목록의 인용 표시까지 갱신, 2026-09-26)
  - manual: WebView 에디터에서 인용 카드를 눌러 히 11:16 → 11:16-17로 바꾸면 카드가 바뀌고 DB의 body_json·cited_refs에 반영된다 (iOS 시뮬레이터 iPhone 15 Pro, 2026-09-27)
confidence: 기록됨
```

2026-09-26 Spirit Notes 역기획(E3)에서 도입했다. 오타 난 참조나 범위를 고치려면 전에는 인용을 backspace로 지우고([`RULE-EDIT-004`](#rule-edit-004--인용-블록-앞-backspace는-인용을-지우고-문단을-합친다)) 다시 쳐야 했다. 어르신에게는 이 두 단계가 곧 "못 고친다"이므로 고치는 길을 하나 둔다.

- **WebView 에디터(현재 앱).** 카드 전체가 누르는 곳이다. 웹은 누른 노드의 위치와 현재 JSON만 RN에 보내고, 판정·조회·`makeQuoteBlock`은 RN이 한다([`RULE-EDIT-001`](#rule-edit-001--확정-트리거는-space-또는-개행)의 삽입과 같은 분담). 웹은 그 자리가 아직 같은 인용일 때만 바꾼다 — 시트가 열린 사이 문서가 바뀌었으면 버린다. 표시 변형(카드/인용바/접힘)은 설정의 테마를 따라 적용한다. 접힘 모양의 별도 버튼은 본문 표시만 토글하며 참조 편집을 열거나 구절 JSON을 바꾸지 않는다([`RULE-SET-004`](settings-theme.md#rule-set-004--인용-표시와-강조색은-변형-기본값-위에-덮어쓴다)).
- **누르는 곳(네이티브 에디터).** 카드·인용바 변형은 블록 전체, `collapse` 변형은 **펼친 본문**이다. `collapse`의 머리줄은 원래 접기/펴기였으므로 그 동작을 빼앗지 않는다. 접힌 상태에서 고치려면 먼저 편다.
- **입력.** 휠 피커가 아니라 본문에서 치는 것과 같은 참조 문법의 텍스트 칸이다(`요 3:16-18`). 새 문법을 가르치지 않는다.
- **같은 구절 판정.** 표시 이름(`formatRef`) 기준이다 — `요3:16`을 `요한복음 3:16`으로 바꾸는 것은 변경이 아니다.
- **저장.** 교체된 본문은 `onChangeBody`로 올라가 [`RULE-EDIT-008`](#rule-edit-008--자동저장은-두-단계-디바운스)의 자동저장을 그대로 탄다. `citedRefs`는 저장할 때 본문에서 다시 뽑히므로([`RULE-EDIT-009`](#rule-edit-009--citedrefs는-저장할-때-본문에서-재계산한다)) 따로 고치지 않는다. 역기획한 앱은 카드 편집이 텍스트 저장 경로를 타지 않아 앱을 끄면 사라졌다 — 그 실수를 피하려고 별도 저장 경로를 만들지 않았다.
- 인용 **삭제** 버튼은 없다. 지우는 길은 여전히 RULE-EDIT-004 하나다.
- 판본(`editionId`)은 번들 판본으로 새로 찍힌다. 판본을 고르는 UI는 없다.

## RULE-EDIT-015 · 서식 툴바는 저장되는 서식만 보인다

```yaml
id: RULE-EDIT-015
policy: POL-NOTE-001
requirement: MUST
statement: 본문에 포커스가 있고 키보드가 떠 있으면 키보드 위에 굵게·기울임·밑줄·형광펜·제목 1–3·글머리 목록·할 일·인용문·실행 취소·다시 실행·키보드 닫기 버튼이 뜬다. 서식 버튼으로 적용한 것은 모두 저장하고 다시 열어도 그대로다. 저장하지 못하는 서식(링크·취소선·코드·번호 목록·제목 4–6·들여쓰기)의 버튼은 없다. 모든 버튼은 한국어 접근성 라벨과 켜짐·사용 불가 상태를 가진다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/lib/toolbar-items.ts (버튼 목록)
  - apps/ch-life/src/widgets/note-editor/ui/EditorToolbar.tsx
  - apps/ch-life/src/widgets/note-editor/ui/RichNoteEditor.tsx
verified_by:
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/editor-formats.test.ts#툴바
  - test: apps/ch-life/src/widgets/note-editor/ui/__tests__/EditorToolbar.test.tsx
  - manual: 버튼마다 적용 → 나갔다 다시 열기 → 유지, 가로 스크롤로 끝 버튼까지 닿기, 키보드 닫기, VoiceOver·TalkBack이 읽는 이름 (미확인 — 실기기 필요)
confidence: 기록됨
source:
  - https://github.com/zzzRYT/ch-notes/issues/85
```

2026-12-22 이전에는 tentap의 `DEFAULT_TOOLBAR_ITEMS`를 그대로 써서, 링크·취소선·코드·번호 목록·제목 4–6을 눌러 적용할 수 있지만 다시 열면 사라졌다(#85). 버튼만 빼지 않고 스키마에서도 뺀다([`RULE-EDIT-019`](#rule-edit-019--에디터는-저장할-수-있는-서식만-담는다)).

- tentap `Toolbar`를 쓰지 않는 이유는 둘이다. 버튼에 접근성 라벨을 넣을 길이 없고, 제목 메뉴(`HEADING_ITEMS`)에 H4–H6이 고정돼 있다.
- 버튼을 더하려면 `TOOLBAR_ITEMS`에 더한다. 켜짐 상태가 있는 버튼은 왕복 테스트가 자동으로 붙는다.
- 형광펜은 색을 고르지 않는다. 반투명 노랑 하나를 `editor-web/index.html`의 `mark`에 두어 모든 테마 변형과 다크에서 같이 쓰고, 그 위의 글자는 본문 색(`--rt-ink`)이다. 성경 인용 카드 안 글자에는 칠할 수 없다.
- 버튼은 44pt다. 화면보다 길어 가로로 스크롤되고, 키보드 닫기는 오른쪽 끝에 고정된다.
- 하드웨어 키보드만 쓰는 동안(소프트 키보드 없음)에는 뜨지 않는다. tentap 툴바와 같은 조건이다.

**네이티브 에디터(앱에 연결되지 않음 — [`drift.md`](../drift.md) B32).** `NoteEditor.tsx`의 `FormatToolbar`는 선택 영역을 구분자로 감싸는 방식이고 기울임 버튼이 없다. 순수 로직은 `inline-marks.test.ts`가 지킨다.

## RULE-EDIT-016 · 글머리·할 일은 한 항목이 한 블록이다

```yaml
id: RULE-EDIT-016
policy: POL-NOTE-001
requirement: MUST
statement: 글머리·할 일의 항목은 문단 하나만 담고 들여쓰기가 없다. 항목에서 Return은 다음 항목을 만들고, 빈 항목에서 Return은 목록을 끝내 빈 문단으로 나온다. 항목 맨 앞 backspace는 앞 항목과 글자를 합치고, 첫 항목이면 문단으로 바꾼다. Tab은 들여쓰지 않는다. 항목 안에서 참조가 확정되면 앞부분은 항목으로 남고 뒷부분은 문단이 된다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/lib/editor-bridges.ts (flatItem)
  - apps/ch-life/src/widgets/note-editor/lib/rich-doc.ts (항목 ↔ bullet·todo 블록)
  - apps/ch-life/src/widgets/note-editor/lib/verse-insert.ts (글머리·할 일 안 확정)
verified_by:
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/editor-formats.test.ts#목록 편집
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/verse-insert.test.ts
confidence: 기록됨
source:
  - docs/reverse-planning/spirit-notes.md §9 E2
  - https://github.com/zzzRYT/ch-notes/issues/85
```

저장 모델에 들여쓰기가 없다. 전에는 Tab·들여쓰기 버튼·붙여넣기로 중첩 목록이 만들어져 보였지만 다시 열면 평평해졌다. 이제 처음부터 평평하게 보인다.

**항목 안에서 참조를 확정하면.** 글머리·할 일 항목 안에서 참조가 확정되면 앞부분은 원래 항목으로 남고, 인용 카드가 최상위로 나오고, 뒷부분은 문단이 된다(저장 결과: `bullet|todo` → `quote` → `paragraph`). 항목이 여러 개인 목록의 **가운데 항목**에서 확정하면 **목록이 둘로 갈라진다** — 위쪽 목록은 앞 항목들 + 앞부분, 아래쪽 목록은 뒷부분 항목을 문단으로 꺼낸 나머지 항목들이다(첫 항목만 문단이 되고 나머지는 목록으로 남는다). 항목 맨 앞에서 확정하면 빈 항목이 카드 앞에 남고, 맨 끝이면 카드 뒤에 빈 문단이 생겨 캐럿이 거기로 간다.

**네이티브 에디터(앱에 연결되지 않음 — [`drift.md`](../drift.md) B32).** 같은 규칙을 `list-blocks.ts`·`split-paragraph.ts`가 블록 배열 위에서 구현하고, `list-blocks.test.ts`·`split-paragraph.test.ts`가 지킨다. 맨 앞 backspace는 첫 항목이 아니어도 문단으로 바꾸는 점이 다르다.

번호 목록은 만들지 않았다.

## RULE-EDIT-017 · doc-ready가 안 오면 에러 UI를 보여준다

```yaml
id: RULE-EDIT-017
policy: POL-NOTE-001
requirement: MUST
statement: 준비·본문·캐럿·인용·녹음 메시지는 보낸 WebView의 편집기에서만 처리한다. 다른 편집기의 마운트나 정리가 이 연결을 끊지 않는다. WebView 에디터가 기한(DOC_READY_TIMEOUT_MS) 안에 doc-ready를 알리지 않으면 스켈레톤 대신 에러 UI와 "다시 시도" 버튼을 보여준다. 다시 시도는 WebView를 다시 마운트해 페이지를 리로드한다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/lib/doc-sync-bridge.ts
  - apps/ch-life/src/widgets/note-editor/lib/verse-bridge.ts
  - apps/ch-life/src/widgets/note-editor/lib/audio-bridge.ts
  - apps/ch-life/src/widgets/note-editor/lib/doc-ready-timeout.ts
  - apps/ch-life/src/widgets/note-editor/ui/RichNoteEditor.tsx
verified_by:
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/doc-sync-bridge.test.ts
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/doc-ready-timeout.test.ts
  - manual: 타임아웃 상수를 임시로 낮춘 개발 빌드에서 에러 UI·재시도 확인 (실기기 확인 필요)
confidence: 기록됨
source:
  - https://github.com/zzzRYT/ch-notes/issues/119
```

스켈레톤이 영원히 남는 것보다 실패를 알리는 것이 낫다 — 사용자는 기다릴지
다시 시도할지 정할 수 있다. 재시도해도 본문 데이터는 바뀌지 않는다
(`body_json`·`citedRefs`는 손대지 않음). 타임아웃은 네트워크와 무관한 로컬
타이머다 (#119).

## RULE-EDIT-018 · 화면을 떠나기 전에 마지막 입력까지 저장하고, 실패하면 남는다

```yaml
id: RULE-EDIT-018
policy: POL-NOTE-001
requirement: MUST
statement: 노트 에디터 화면은 헤더 뒤로 버튼·기기 뒤로·뒤로 제스처 어느 쪽으로 떠나든, 에디터에 들어 있는 마지막 입력까지 저장이 끝난 뒤에 이동한다. 저장이 실패하면 이동하지 않고 에디터에 남아 오류 배너를 보인다. 방금 삭제한 노트는 떠날 때 다시 저장하지 않는다. 태블릿 작업공간이 좁아져 목록으로 전환할 때도 마지막 본문을 읽고 저장한다. 읽기나 저장이 실패하면 작업공간을 유지하고 재시도 안내를 표시한다.
implemented_by:
  - apps/ch-life/src/pages/note-editor/model/useSaveBeforeLeave.ts (beforeRemove 가로채기)
  - apps/ch-life/src/pages/note-editor/ui/NoteEditorPage.tsx (삭제 뒤 skip)
  - apps/ch-life/src/pages/notes/ui/TabletWorkspace.tsx (saveBeforeSwitch)
  - apps/ch-life/src/widgets/note-editor/model/save-live.ts (에디터 본문을 읽어 flush)
  - apps/ch-life/src/widgets/note-editor/ui/RichNoteEditor.tsx (readBody — 웹뷰 무응답은 1초 뒤 포기)
  - apps/ch-life/src/features/note/autosave/model/useAutoSave.ts (flush(live) — 화면 상태 대신 live 본문 저장)
verified_by:
  - test: apps/ch-life/src/pages/note-editor/model/__tests__/useSaveBeforeLeave.test.tsx
  - test: apps/ch-life/src/features/note/autosave/model/__tests__/useAutoSave-flush.test.tsx
  - test: apps/ch-life/src/pages/notes/ui/__tests__/note-search.test.tsx#좁아질 때 마지막 입력 저장에 실패하면 편집기를 유지하고 재시도 뒤 목록으로 간다
  - manual: 입력 직후 헤더 버튼·기기 뒤로·제스처로 나갔다 돌아와 마지막 글자가 남아 있는지, iOS 한글 조합 중 readBody가 글자를 삼키지 않는지, 비행기 모드에서 저장이 실패할 때의 동작 (미확인 — 실기기 필요)
confidence: 코드추론
source:
  - https://github.com/zzzRYT/ch-notes/issues/105
```

자동저장은 화면을 떠날 때 대기 타이머를 **취소**하므로([`RULE-EDIT-008`](#rule-edit-008--자동저장은-두-단계-디바운스)), 이 규칙이 없으면 입력 후 최대 약 1초의 마지막 입력이 사라진다. WebView 에디터는 입력이 멈춘 뒤 500ms에야 RN으로 본문을 보내기 때문에 `useAutoSave`의 `flush()`만으로는 부족하다 — 에디터가 가진 본문을 직접 읽어(`readBody`) 그 본문으로 저장한다. 읽지 못하면(웹뷰 미준비·1초 무응답) RN 상태로 저장한다.

[성경 인용 노트](bible-reader.md)로 바꿀 때도 폰·태블릿 모두 마지막 본문을 읽고 저장한다. 태블릿은 목록·검색·필터에서 다른 노트를 선택하거나, 새 노트를 만들거나, 복원된 노트로 전환하거나, 가져오기를 시작할 때도 같다. 본문 읽기나 저장에 실패하면 기존 편집기를 유지하고 다시 시도하도록 한다. 필터를 바꾸는 것만으로는 편집 중인 노트가 바뀌지 않는다. 가져오기가 현재 노트를 덮어쓰면 다시 읽는다.

이 규칙은 노트 편집 화면 전체에 적용된다. 폰의 노트 목록으로 돌아가는 기본 경로도 같은 화면을 거치므로 함께 보장된다.

⚠️ 삭제 직전의 저장(폰 `deleteNote`, 태블릿 `handleDelete`)은 아직 `flush()`만 부르므로 에디터에만 있는 마지막 입력은 포함하지 않는다. 삭제를 되돌리면 그 입력이 빠진 노트가 복원될 수 있다.

⚠️ 저장이 계속 실패하면 이 화면을 떠날 방법이 없다(오류 배너만 보이고 "저장하지 않고 나가기"가 없다). 탈출구를 둘지는 정해지지 않았다.

⚠️ `readBody`는 떠나는 순간 `editor.getJSON()`을 호출한다. iOS 한글 조합 중 이 호출이 조합 중인 글자를 삼키는지는 **확인하지 못했다.**

## RULE-EDIT-019 · 에디터는 저장할 수 있는 서식만 담는다

```yaml
id: RULE-EDIT-019
policy: POL-NOTE-001
requirement: MUST
statement: WebView 에디터의 스키마에는 BlockNode와 인라인 강조로 저장되는 서식만 있다. 저장하지 못하는 서식은 툴바·입력 단축·하드웨어 단축키·붙여넣기 어느 길로도 화면에 나타나지 않으며, 그때 글자는 지우지 않고 지원하는 모양으로 바꿔 남긴다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/lib/editor-bridges.ts
  - apps/ch-life/editor-web/AdvancedEditor.tsx
  - apps/ch-life/editor-web/extensions.ts (HardwareFormatKeys)
  - apps/ch-life/src/widgets/note-editor/lib/rich-doc.ts (인용문 줄 ↔ 문단)
verified_by:
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/editor-formats.test.ts#스키마에는 저장할 수 있는 서식만 있다
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/editor-formats.test.ts#입력 단축
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/editor-formats.test.ts#하드웨어 단축키
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/editor-formats.test.ts#붙여넣기
  - manual: iOS·Android에서 웹페이지·메모 앱의 서식 있는 글 붙여넣기, iPad 하드웨어 키보드 단축키 (미확인 — 실기기 필요)
confidence: 기록됨
source:
  - https://github.com/zzzRYT/ch-notes/issues/85
```

| 들어온 것 | 결과 |
|---|---|
| `~~x~~`·`` `x` ``·`1. `·`#### `·`==x==`·주소를 직접 입력 | 친 글자 그대로 문단에 남는다 |
| 취소선·코드·번호 목록·H4–H6 단축키, iPad의 `beforeinput(format…)` | 아무 일도 하지 않는다 |
| 취소선·코드·글자색 붙여넣기 | 글자만 남는다 |
| 형광펜(`<mark>`) 붙여넣기 | 앱의 한 색 형광펜이 된다. 원래 색은 버린다 |
| 링크 붙여넣기 | 보이는 글자만 남는다. **보이지 않는 주소(`href`)는 버린다** |
| 번호 목록 붙여넣기 | 글머리 목록. 목록이 매기던 번호는 남지 않는다 |
| H4–H6 붙여넣기 | 문단 |
| 중첩 목록, 항목 안 여러 문단 붙여넣기 | 같은 단계의 항목으로 나뉜다 |
| 인용문 속 목록·제목 붙여넣기 | 인용문 밖의 목록·제목이 된다. 앞에 빈 인용문이 남을 수 있다 |
| 그림 붙여넣기 | 들어가지 않는다 |

**인용문은 문단만 담는다.** 전에는 인용문 안에 목록이나 인용 카드를 넣을 수 있었고, 그 글자는 저장할 때 조용히 사라졌다. 제목·목록에서 인용문을 누르면(툴바·"/" 메뉴) 문단으로 푼 뒤 감싸고, 인용 카드가 낀 선택에서는 버튼이 꺼진다. 인용문의 문단 하나는 저장 텍스트의 한 줄이다 — Shift+Enter 줄바꿈은 다시 열면 문단으로 나뉘어 보인다.

목록은 `UNSUPPORTED`(빼는 것)와 `REPLACED`(좁히는 것)로 관리하고, 스키마 테스트가 남은 이름 전체를 고정한다. tentap을 올려 새 서식이 들어오면 그 테스트가 실패한다.
