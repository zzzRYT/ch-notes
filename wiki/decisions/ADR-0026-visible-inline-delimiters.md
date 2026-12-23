# ADR-0026 · 편집 중 강조 구분자는 숨기지 않고 보여준다

```yaml
id: ADR-0026
status: accepted
statement: 본문 입력칸은 강조 구분자(**, _, ++)를 지우거나 숨기지 않고 그대로 보여주며, 여는 구분자는 그 강조를 입고 닫는 구분자는 입지 않는다. 화면 문자열과 저장 문자열이 글자 단위로 같게 유지된다.
confidence: 기록됨
source:
  - apps/ch-life/src/widgets/note-editor/ui/ParagraphInput.tsx (renderInlineRuns)
  - apps/ch-life/src/entities/note/lib/inline-marks.ts (tokenizeInlineMarks)
  - docs/reverse-planning/spirit-notes.md §9 E1
```

> 이 결정은 네이티브 `TextInput` 에디터에만 적용된다. 현재 앱의 WebView 에디터([`ADR-0027`](ADR-0027-webview-rich-editor.md))는 구분자를 숨기고 실제 서식으로 보인다([`drift.md`](../drift.md) B32).

## 맥락

강조는 블록 텍스트 안의 경량 마크다운으로 저장된다([`RULE-EDIT-010`](../rules/editor-insert.md)). 서식 툴바를 붙이려면 입력칸이 강조를 **보여 줘야** 하는데, RN `TextInput`은 평문 입력칸이다. 스타일을 입히는 길은 `value` 대신 중첩 `<Text>`를 자식으로 넘기는 것 하나다.

그러면 구분자를 어떻게 할지 정해야 한다.

## 선택지

1. **구분자를 숨긴다**(Spirit Notes·일반 리치 에디터처럼). 화면 문자열이 저장 문자열보다 짧아져, `onSelectionChange`의 위치·`onChangeText`의 새 값을 매번 저장 좌표로 되돌려야 한다. 구분자 하나를 지우는 순간 짝이 깨지는 경우, 한글 IME 조합 중 위치 등 경계 사례가 모두 이 변환 위에 쌓인다.
2. **구분자를 보인다.** 화면 = 저장이므로 변환이 없다. 대가는 `**`가 보인다는 것.
3. 구분자를 글자 크기 0·투명으로 숨긴다. 보이지 않는 글자 위로 캐럿이 한 칸씩 걸리고, 지우기로 모르게 짝이 깨진다.

## 결정

**2를 택한다.** 이 편집기는 입력 필드마다 인용 감지·분할·병합 로직이 이미 문자열 위치에 의존한다([`RULE-EDIT-001`](../rules/editor-insert.md)·[`RULE-EDIT-002`](../rules/editor-insert.md)). 좌표 변환 계층을 끼우면 그 전부가 영향을 받는다.

## 귀결

- 툴바 로직(`toggleInlineMark`)은 순수 문자열 함수라 테스트로 고정된다.
- 사용자는 `**`를 본다. 어르신 사용자에게 거슬리는지는 **확인이 필요하다** — 거슬린다면 1로 옮길 때 이 결정을 뒤집는다(저장 형식은 그대로라 데이터 이전은 없다).
- **구분자를 흐리게 칠하지 않는다.** 처음에는 흐린 회색으로 그렸는데, 시뮬레이터에서 닫는 구분자 뒤에 친 글자가 전부 회색이 됐다. iOS는 새로 친 글자에 캐럿 앞 글자의 속성을 입히고, RN은 **글자가 같으면 자식 스타일을 다시 적용하지 않는다**. 그래서 구분자 런의 스타일은 "그 뒤에 칠 글자가 받아야 할 스타일"이어야 한다 — 여는 `**`는 굵게, 닫는 `**`는 보통(`tokenizeInlineMarks`의 구분자 `marks`).
- 같은 이유로, 사용자가 `**`를 손으로 쳐서 짝이 새로 생기면 그 구간의 스타일은 **입력칸이 다시 그려질 때까지**(노트를 다시 열 때) 반영되지 않는다. 툴바 경로는 글자가 바뀌므로 즉시 반영된다.
- 중첩 `<Text>` 자식을 가진 `TextInput`은 새 아키텍처(Fabric)에서 캐럿 점프 버그 보고가 있던 영역이다. 시뮬레이터에서 캐럿 점프는 보지 못했다(RULE-EDIT-015 manual).
