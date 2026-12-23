# 전체 ID 표

[`README.md`](README.md)의 규약에 따라 발급된 모든 ID다. 숫자는 `node wiki/check.mjs` 실행 시점 기준이며, 이 표와 실제 파일이 어긋나면 **파일이 정본**이다.

## 커버리지

| | 개수 |
|---|---|
| 사용자 정책 `POL` | 13 |
| 도메인 규칙 `RULE` | 89 |
| 계약 `CONTRACT` | 7 |
| 결정 `ADR` | 32 |
| **합계** | **141** |

| 지표 | 값 |
|---|---|
| 자동 증거(test/ci)가 붙은 RULE | **64/89 (72%)** |
| 나머지 25건 | 수동 QA 또는 현상 서술 — 대부분 UI 계층 |
| 근거가 기록으로 남아 있는 항목 | 83 |
| 코드에서 추론한 항목 | 53 |
| **확인 필요 (사용자 답 대기)** | **5** → [`drift.md`](drift.md) E절 |

자동 증거는 규칙에 연결한 테스트나 CI의 유무를 센다. 실제 기기에서의 입력과 배포 동작 등은 각 규칙의 수동 검증 항목도 확인한다.

## POL — 사용자 정책

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`POL-A11Y-001`](policy/POL-ACCESSIBILITY.md) | — | — | 기록됨 | 글자 크기를 4단계로 키울 수 있어야 하고, 모든 조작 대상은 손가락으로 누를 수 있는 크기여야 하며, 색만으로 의미를 전달하지 않는다. |
| [`POL-LICENSE-001`](policy/POL-LICENSE.md) | MUST | 수동 (waiver) | 기록됨 | 앱에 포함된 성경 본문은 Open Bible 한국어판이며 CC BY-SA 4.0을 따른다. 출처와 라이선스를 앱 안에서 확인할 수 있어야 하고, 재배포되는 본문은 동일 라이선스를 유지한다. |
| [`POL-NOTE-001`](policy/POL-NOTE.md) | — | — | 기록됨 | 새 노트는 한 번의 탭으로 즉시 열려 바로 입력 가능해야 하고, 저장은 사용자가 의식하지 않아도 자동으로 이루어져야 한다. |
| [`POL-NOTE-002`](policy/POL-NOTE.md) | — | — | 기록됨 | 노트 상단에 설교 제목·날짜·설교자·장소·생명양식(대표 본문)을 항상 보이는 형태로 기록할 수 있어야 한다. |
| [`POL-NOTE-003`](policy/POL-NOTE.md) | — | — | 코드추론 | 폰과 태블릿에서 노트를 설교자별로 모아 보고, 작성일이나 수정일 최신순으로 읽고, 제목·쓴 본문·인용한 구절로 찾을 수 있어야 한다. |
| [`POL-NOTE-004`](policy/POL-NOTE.md) | — | — | 기록됨 | 노트는 노트북 하나에 넣거나 넣지 않을 수 있고 태그를 여러 개 붙일 수 있어야 하며, 목록에서 그 이름으로 걸러 볼 수 있어야 한다. |
| [`POL-PORT-001`](policy/POL-PORTABILITY.md) | — | — | 기록됨 | 노트 한 개는 언제든 표준 Markdown 파일로 내보낼 수 있어야 하고, 그 파일은 다른 마크다운 앱에서 열려야 하며, 다시 가져와도 내용이 보존되어야 한다. |
| [`POL-PRIVACY-001`](policy/POL-PRIVACY.md) | MUST NOT | waiver | 기록됨 | 앱은 사용자 콘텐츠(노트·인용·설정)와 식별 정보를 외부로 전송하지 않는다. 계정도 서버도 없다. 예외는 Firebase Analytics의 익명 통계(자동 수집 + 화면 조회 screen_view)뿐이다(ADR-0029). |
| [`POL-RELEASE-001`](policy/POL-RELEASE.md) | MUST | 자동 | 기록됨 | OTA 업데이트는 CI(타입체크·린트·테스트)가 통과한 커밋에서만 발행되고, 사용자에게 닿는 production 채널은 release 가지에서만 낸다. 네이티브 변경은 OTA로 전달할 수 없으므로 새 빌드를 낸다. |
| [`POL-RELEASE-002`](policy/POL-RELEASE.md) | MUST | 수동 (waiver) | 코드추론 | 네트워크에 한 번도 닿지 않아도 스토어에서 설치한 앱은 모든 기능이 동작하고, 업데이트 확인의 실패나 지연이 사용을 막지 않는다. |
| [`POL-RELEASE-003`](policy/POL-RELEASE.md) | MUST | 수동 (waiver) | 코드추론 | 업데이트는 진행 중인 작성을 끊지 않고, 그 업데이트를 되돌리더라도 사이에 저장된 노트를 열 수 없거나 내보낼 수 없게 만들지 않는다. |
| [`POL-SCRIPTURE-001`](policy/POL-SCRIPTURE.md) | — | — | 기록됨 | 노트를 쓰다가 성경 참조를 입력하면, 앱을 벗어나지 않고 인터넷도 없이 본문이 인용 블록으로 들어와야 한다. |
| [`POL-SCRIPTURE-002`](policy/POL-SCRIPTURE.md) | — | — | 기록됨 | 노트를 쓰지 않을 때도 성경 자체를 책→장→절로 찾아 읽을 수 있어야 하며, 읽던 자리에서 이어 읽을 수 있어야 한다. |

## RULE — 도메인 규칙

### 성경 참조 해석 — [`rules/scripture-ref.md`](rules/scripture-ref.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-REF-001`](rules/scripture-ref.md) | MUST | 자동 | 코드추론 | 참조는 "책 장:절" 또는 "책 장:절-끝절" 형태만 인식한다. 책과 장 사이 공백은 있어도 없어도 되고, 장·절은 각각 1~3자리 숫자다. |
| [`RULE-REF-002`](rules/scripture-ref.md) | MUST | 자동 | 기록됨 | 66권 각각에 대해 한국어 정식명·한국어 축약·영어 정식명·영어 축약을 모두 같은 책 코드로 해석한다. |
| [`RULE-REF-003`](rules/scripture-ref.md) | MUST | 자동 | 코드추론 | 앱의 기본 본문 조회는 번들된 bible.json을 사용한다. 조회기는 데이터 주입으로 구성할 수 있으며, 범위 중 한 절이라도 없거나 끝 절이 시작 절보다 작으면 부분 결과를 주지 않고 전체를 null로 반환한다. |
| [`RULE-REF-004`](rules/scripture-ref.md) | MUST | 자동 | 코드추론 | 화면에 보이는 참조 라벨은 축약·영어 입력이라도 정식 한국어 책 이름으로 확장한다. 파싱할 수 없는 문자열은 공백만 정리해 그대로 보여준다. |
| [`RULE-REF-005`](rules/scripture-ref.md) | MUST NOT | 자동 | 기록됨 | 본문 조회에 실패한 참조는 힌트 칩을 띄우지 않고, 인용 블록도 만들지 않으며, 오류 메시지도 표시하지 않는다. |

### 에디터·인용 삽입 — [`rules/editor-insert.md`](rules/editor-insert.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-EDIT-001`](rules/editor-insert.md) | MUST | 자동 | 기록됨 | 유효한 참조 바로 뒤에 공백이나 개행이 입력되면 인용 블록으로 확정한다. 문단 끝뿐 아니라 문단 중간에서도 동작한다. WebView 에디터에서는 문단뿐 아니라 제목·글머리·할 일·인용문 블록 안에서도 확정하고, 인용 카드는 항상 최상위 블록으로 놓인다. |
| [`RULE-EDIT-002`](rules/editor-insert.md) | MUST | 자동 | 코드추론 | 인용 확정 시 원래 문단은 [참조 앞 텍스트] / [인용 블록] / [참조 뒤 텍스트] 세 블록으로 나뉜다. 참조 문자열과 트리거 공백은 사라진다. |
| [`RULE-EDIT-003`](rules/editor-insert.md) | SHOULD | 수동 | 기록됨 | 인용 블록이 삽입되면 캐럿은 그 아래 새 문단으로 이동해, 사용자가 손을 떼지 않고 계속 쓸 수 있어야 한다. |
| [`RULE-EDIT-004`](rules/editor-insert.md) | SHOULD | 수동 | 코드추론 | 인용 블록 바로 아래 문단의 맨 앞에서 backspace를 누르면 인용 블록이 삭제되고, 위·아래 문단이 하나로 합쳐진다. |
| [`RULE-EDIT-005`](rules/editor-insert.md) | SHOULD | 수동 | 기록됨 | 커서 바로 앞이 본문 조회에 성공하는 참조일 때만 화면 하단에 떠 있는 힌트 칩(참조 + space 안내)을 보여준다. |
| [`RULE-EDIT-006`](rules/editor-insert.md) | SHOULD NOT | 수동 | 코드추론 | 인용 블록의 본문은 사용자가 수정할 수 없다. 표시 형태(카드/인용바/접힘)만 설정에 따라 달라진다. 참조를 다른 구절로 바꾸는 것은 본문 수정이 아니다 — RULE-EDIT-014의 시트가 인용 블록을 통째로 다시 만든다. |
| [`RULE-EDIT-007`](rules/editor-insert.md) | MUST | 자동 | 코드추론 | 저장되는 인용 블록의 status는 언제나 "loaded"다. "loading"과 "error"는 타입에는 있으나 어떤 코드 경로에서도 생성되지 않는다. 인용 블록은 makeQuoteBlock으로만 만들고, 예외는 마크다운 파서 하나다. |
| [`RULE-EDIT-008`](rules/editor-insert.md) | SHOULD | 자동 | 코드추론 | WebView 본문은 입력이 멈추고 조합 중이 아니면 500ms 뒤 블록 배열로 반영되고, 노트 전체는 그로부터 500ms 뒤 DB에 저장된다. 성공은 알리지 않고 실패만 상단 배너로 알린다. 에디터 상단에는 완료·키보드 닫기 버튼을 두지 않는다. |
| [`RULE-EDIT-009`](rules/editor-insert.md) | MUST | 자동 | 코드추론 | 노트의 citedRefs는 사용자가 관리하는 값이 아니라, 저장 시점에 body의 quote 블록에서 등장 순서대로 중복 없이 추출한 결과다. |
| [`RULE-EDIT-010`](rules/editor-insert.md) | MUST | 자동 | 기록됨 | 굵게·기울임·밑줄·형광펜은 별도 스팬 모델이 아니라 블록 텍스트 안의 구분자(**굵게**, _기울임_, ++밑줄++, 형광펜 U+2062…U+2064)로 저장한다. |
| [`RULE-EDIT-011`](rules/editor-insert.md) | MUST | 자동 | 기록됨 | 폰과 태블릿에서 설교자는 직접 입력하거나 기존 노트의 이름을 선택한다. Return은 후보를 선택하지 않고 제목 → 날짜 → 설교자 → 장소 → 생명양식 순으로 이동한다. 폰은 마지막 칸에서 본문 시작으로 이동한다. |
| [`RULE-EDIT-012`](rules/editor-insert.md) | MUST | 자동 | 기록됨 | 날짜 입력은 구분자(. - / 공백)를 섞어 쓸 수 있고 연도를 생략하면 올해로 채운다. 저장 형식은 언제나 YYYY-MM-DD 문자열이며, 해석 불가한 입력은 저장하지 않고 직전 값으로 되돌린다. |
| [`RULE-EDIT-013`](rules/editor-insert.md) | MUST | 자동 | 기록됨 | 생명양식 필드는 입력값으로 본문 조회가 성공할 때만 체크 표시를 보여주고 본문 미리보기 버튼을 활성화한다. 실패해도 입력 자체는 그대로 저장된다. |
| [`RULE-EDIT-014`](rules/editor-insert.md) | SHOULD | 자동 | 기록됨 | 편집기의 인용 블록을 누르면 "인용 고치기" 시트가 열린다. 참조를 다시 입력하면 본문 미리보기가 바로 바뀌고, 조회되며 지금과 다른 구절일 때만 [바꾸기]가 켜진다. 바꾸면 그 자리의 인용이 makeQuoteBlock으로 다시 만들어지고 일반 본문 변경과 같은 자동저장 경로로 저장된다. |
| [`RULE-EDIT-015`](rules/editor-insert.md) | MUST | 자동 | 기록됨 | 본문에 포커스가 있고 키보드가 떠 있으면 키보드 위에 굵게·기울임·밑줄·형광펜·제목 1–3·글머리 목록·할 일·인용문·실행 취소·다시 실행·키보드 닫기 버튼이 뜬다. 서식 버튼으로 적용한 것은 모두 저장하고 다시 열어도 그대로다. 저장하지 못하는 서식(링크·취소선·코드·번호 목록·제목 4–6·들여쓰기)의 버튼은 없다. 모든 버튼은 한국어 접근성 라벨과 켜짐·사용 불가 상태를 가진다. |
| [`RULE-EDIT-016`](rules/editor-insert.md) | MUST | 자동 | 기록됨 | 글머리·할 일의 항목은 문단 하나만 담고 들여쓰기가 없다. 항목에서 Return은 다음 항목을 만들고, 빈 항목에서 Return은 목록을 끝내 빈 문단으로 나온다. 항목 맨 앞 backspace는 앞 항목과 글자를 합치고, 첫 항목이면 문단으로 바꾼다. Tab은 들여쓰지 않는다. 항목 안에서 참조가 확정되면 앞부분은 항목으로 남고 뒷부분은 문단이 된다. |
| [`RULE-EDIT-017`](rules/editor-insert.md) | MUST | 자동 | 기록됨 | WebView 에디터가 기한(DOC_READY_TIMEOUT_MS) 안에 doc-ready를 알리지 않으면 스켈레톤 대신 에러 UI와 "다시 시도" 버튼을 보여준다. 다시 시도는 WebView를 다시 마운트해 페이지를 리로드한다. |
| [`RULE-EDIT-018`](rules/editor-insert.md) | MUST | 자동 | 코드추론 | 노트 에디터 화면은 헤더 뒤로 버튼·기기 뒤로·뒤로 제스처 어느 쪽으로 떠나든, 에디터에 들어 있는 마지막 입력까지 저장이 끝난 뒤에 이동한다. 저장이 실패하면 이동하지 않고 에디터에 남아 오류 배너를 보인다. 방금 삭제한 노트는 떠날 때 다시 저장하지 않는다. |
| [`RULE-EDIT-019`](rules/editor-insert.md) | MUST | 자동 | 기록됨 | WebView 에디터의 스키마에는 BlockNode와 인라인 강조로 저장되는 서식만 있다. 저장하지 못하는 서식은 툴바·입력 단축·하드웨어 단축키·붙여넣기 어느 길로도 화면에 나타나지 않으며, 그때 글자는 지우지 않고 지원하는 모양으로 바꿔 남긴다. |

### 노트 저장 — [`rules/note-persistence.md`](rules/note-persistence.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-NOTE-001`](rules/note-persistence.md) | MUST | 수동 (waiver) | 기록됨 | 모든 노트는 앱 문서 디렉터리의 ch-life.db 한 파일에 저장되며, 어떤 경로로도 자동 전송·동기화·백업되지 않는다. |
| [`RULE-NOTE-002`](rules/note-persistence.md) | MUST | 자동 | 기록됨 | 노트 부분 수정 시 null을 넘기면 해당 필드를 비우고, undefined(생략)면 기존 값을 유지한다. 존재하지 않는 id에 대한 수정은 예외를 던진다. |
| [`RULE-NOTE-003`](rules/note-persistence.md) | MUST | 자동 | 코드추론 | 노트 id는 36진수 타임스탬프 10자 + 36진수 난수 10자를 대문자로 이어붙인 20자 문자열이다. ULID가 아니다. |
| [`RULE-NOTE-004`](rules/note-persistence.md) | MUST | 자동 | 코드추론 | 목록과 검색은 작성일 최신순이 기본이고 수정일 최신순으로 바꿀 수 있다. 설교자 한 명을 선택하거나 전체로 해제할 수 있다. 전체 로컬 노트에 조건과 정렬을 적용한 뒤 최대 200건을 표시한다. |
| [`RULE-NOTE-005`](rules/note-persistence.md) | MUST | 자동 | 기록됨 | 스키마 변경은 버전 번호나 마이그레이션 이력 테이블 없이, 매 실행마다 PRAGMA table_info로 누락 컬럼만 찾아 ALTER 한다. 몇 번을 실행해도 결과가 같아야 한다. |
| [`RULE-NOTE-006`](rules/note-persistence.md) | MAY | 수동 | 기록됨 | 새 노트 버튼을 누르면 빈 문단 하나를 가진 노트가 즉시 DB에 생성된다. 사용자가 아무것도 쓰지 않고 나가도 그 빈 노트는 남는다. |
| [`RULE-NOTE-007`](rules/note-persistence.md) | MUST | 자동 | 기록됨 | 노트는 목록 스와이프·에디터·태블릿 세 경로에서 삭제할 수 있다. 에디터 삭제는 확인 후 실행하고 기존 목록 화면으로 돌아간다. delete는 지우기 전에 노트 전체를 스냅샷으로 반환하고, 그 스냅샷으로 되돌리는 undo 경로가 제공된다. "실행 취소" 배너는 10초 유지된다. 되돌리기는 id와 created_at까지 원본 그대로 복원한다. |
| [`RULE-NOTE-008`](rules/note-persistence.md) | MUST | 자동 | 코드추론 | 목록은 선택한 작성일 또는 수정일의 로컬 날짜로 묶는다. 그룹과 그룹 안의 노트 모두 최신순이며 카드의 시각도 같은 필드를 쓴다. |
| [`RULE-NOTE-009`](rules/note-persistence.md) | MUST | 자동 | 기록됨 | 노트북은 notes.notebook의 이름 하나(없으면 NULL), 태그는 notes.tags의 JSON 문자열 배열이다. 이름은 앞뒤 공백을 없애고 연속 공백을 한 칸으로 줄여 저장하며 빈 값과 중복 태그는 버린다. update에서 생략하면 유지하고, 삭제 되돌리기는 분류까지 복원한다. 목록·검색은 설교자·노트북·태그 조건을 모두 만족하는 노트만 돌려준다. |

### 검색 — [`rules/search.md`](rules/search.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-SEARCH-001`](rules/search.md) | MUST | 자동 | 기록됨 | 노트 검색은 title, 사용자가 쓴 본문의 평문(body_text), cited_refs를 대상으로 하며 폰과 태블릿이 같다. 강조 구분자는 색인하지 않고, 성경 인용 블록의 절 본문도 색인하지 않는다. |
| [`RULE-SEARCH-002`](rules/search.md) | MUST | 자동 | 코드추론 | 검색어는 FTS 접두 질의(query*)로 변환된다. 토큰의 앞부분과만 일치하며, 단어 중간 일치는 되지 않는다. |
| [`RULE-SEARCH-003`](rules/search.md) | MUST | 자동 | 코드추론 | 검색어는 띄어쓰기로 나눈 단어마다 앞뒤 문장부호를 떼고 큰따옴표로 감싸 질의한다. 콜론·하이픈·괄호·별표나 AND 같은 FTS5 질의 문법이 들어 있어도 오류가 나지 않는다. 남는 단어가 없으면 빈 결과를 반환한다. |
| [`RULE-SEARCH-004`](rules/search.md) | SHOULD | 자동 | 코드추론 | 검색창 입력이 멈춘 뒤 200ms에 질의하고, 입력이 비면 설교자와 정렬을 유지한 목록으로 되돌아간다. 결과가 없으면 "검색 결과 없음"을 보여준다. |
| [`RULE-SEARCH-005`](rules/search.md) | 현상 서술 | 자동 | 코드추론 | cited_refs에는 인용을 만든 경로에 따라 서로 다른 표기가 저장된다. 따라서 같은 절이라도 검색어 형태에 따라 찾히기도 하고 찾히지 않기도 한다. |
| [`RULE-SEARCH-006`](rules/search.md) | MUST | 자동 | 코드추론 | 검색어와 설교자 조건을 모두 만족하는 노트를 작성일(기본) 또는 수정일 최신순으로 보여 준다. 설교자 이름은 FTS 검색 대상에 추가하지 않는다. |
| [`RULE-SEARCH-007`](rules/search.md) | 현상 서술 | 자동 | 코드추론 | 전체 로컬 노트에 검색·설교자 조건과 정렬을 적용한 뒤 최대 200건만 반환한다. 추가 페이지는 없다. |
| [`RULE-SEARCH-008`](rules/search.md) | MUST | 자동 | 기록됨 | 노트를 만들거나 본문을 고치거나 복원하거나 가져오면 body_text가 그 본문으로 바뀌고, 지우면 색인도 사라진다. 매 실행의 마이그레이션은 body_text가 빈 노트만 재색인한다. 업그레이드 전에 쓴 노트와 이전 번들로 되돌아간 동안 바뀐 노트도 여기서 채워진다. 색인이나 재색인이 실패해도 노트 저장과 앱 실행은 막지 않으며, 재색인은 notes를 고치지 않는다. |
| [`RULE-SEARCH-009`](rules/search.md) | MUST | 자동 | 기록됨 | 본문이 일치한 결과에는 일치한 단어 주변 글을 최대 두 줄로 보여준다. 제목이나 인용만 일치했으면 보여주지 않는다. |

### 공유 파일 — [`rules/share-markdown.md`](rules/share-markdown.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-MD-001`](rules/share-markdown.md) | MUST | 자동 | 코드추론 | 내보내기는 현재 노트 하나를 YYYY-MM-DD-{제목슬러그 또는 id뒷자리}.md 파일로 만들어 OS 공유 시트에 넘긴다. |
| [`RULE-MD-002`](rules/share-markdown.md) | MUST | 자동 | 코드추론 | id/createdAt/updatedAt/citedRefs/schemaVersion은 항상 쓰고, title·sermonDate·preacher·location·scripture·notebook·tags는 값이 있을 때만 키를 만든다. |
| [`RULE-MD-003`](rules/share-markdown.md) | MUST | 자동 | 코드추론 | 성경 인용 블록은 첫 줄이 "> **{참조}** (KRV)"인 blockquote로 직렬화한다. 이 머리줄이 없는 blockquote는 사용자가 쓴 일반 인용으로 복원한다. |
| [`RULE-MD-004`](rules/share-markdown.md) | MUST | 자동 | 코드추론 | DB → 마크다운 → DB 왕복 후 id·제목·설교 메타·노트북·태그·블록 구조·인용 참조가 보존된다. 분류가 없는 파일도 읽으며, 그런 파일로 덮어써도 지금 분류는 남는다. |
| [`RULE-MD-005`](rules/share-markdown.md) | MUST | 자동 | 코드추론 | frontmatter가 없거나 일부만 있는 파일도 노트로 받는다. id가 없으면 새로 발급하고, citedRefs가 없으면 본문 인용 블록에서 추출하며, 따옴표 없는 날짜(YAML Date)는 달력 문자열로 정규화한다. |
| [`RULE-MD-006`](rules/share-markdown.md) | MUST | 자동 | 코드추론 | 가져오는 노트의 id가 기존 노트와 같을 때만 덮어쓰기 / 새 id로 추가 / 건너뛰기를 묻는다. 겹치지 않으면 묻지 않고 그대로 삽입한다. |
| [`RULE-MD-007`](rules/share-markdown.md) | 현상 서술 | — | 코드추론 | 내보낼 때 schemaVersion: 1을 기록하지만, 가져올 때 그 값을 검사하지 않는다. 버전이 달라도 거부하지 않는다. |
| [`RULE-MD-008`](rules/share-markdown.md) | 현상 서술 | — | 코드추론 | 노트 전체를 zip으로 묶는 백업, 그리고 다른 앱에서 .md 파일을 씀씀으로 "공유"해 여는 흐름은 구현되어 있지 않다. |

### 성경 리더 — [`rules/bible-reader.md`](rules/bible-reader.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-BIBLE-001`](rules/bible-reader.md) | SHOULD | 자동 | 기록됨 | 성경은 책 목록 → 장 그리드 → 절 목록 3단으로 탐색한다. 책 목록은 구약/신약 세그먼트로 나뉘고, 리더 안의 "뒤로"는 한 단계씩 거슬러 올라간다. |
| [`RULE-BIBLE-002`](rules/bible-reader.md) | MUST | 자동 | 코드추론 | 성경 검색창은 "골"(책) / "골 3"(장) / "골 3:20"(절) 세 가지를 구분해 해당 단계로 바로 이동한다. 영어 책 이름도 같게 동작한다. |
| [`RULE-BIBLE-003`](rules/bible-reader.md) | MUST | 자동 | 기록됨 | 에디터 모달·태블릿 패널은 마지막으로 본 책과 장을 settings.lastBibleRef에 "Gen 1" 형태로 저장하고 다음 진입 때 그 장부터 시작한다. 홈 성경은 매번 책 목록부터 연다. 절 스크롤 위치는 저장하지 않는다. |
| [`RULE-BIBLE-004`](rules/bible-reader.md) | SHOULD | 자동 | 기록됨 | 홈에서 연 성경은 읽기 전용이라 삽입 버튼을 렌더하지 않는다. 에디터 모달과 태블릿 패널에서만 절 옆 ＋ 버튼으로 현재 노트에 인용을 넣는다. |
| [`RULE-BIBLE-005`](rules/bible-reader.md) | MUST | 자동 | 코드추론 | 이전/다음 장 버튼은 1장과 마지막 장에서 비활성화된다. 장 수는 bible.json에서 계산한다. |
| [`RULE-BIBLE-006`](rules/bible-reader.md) | SHOULD | 자동 | 코드추론 | 절 옆 ＋로 넣는 인용의 참조 문자열은 "{정식한국어책명} {장}:{절}" 이며 언제나 한 절이다. 범위 인용은 이 경로로 만들 수 없다. |
| [`RULE-BIBLE-007`](rules/bible-reader.md) | SHOULD | 수동 | 기록됨 | 절을 노트에 담아도 시트·사이드바·패널은 열린 상태를 유지해 연속으로 여러 절을 담을 수 있다. |
| [`RULE-BIBLE-008`](rules/bible-reader.md) | MUST | 자동 | 기록됨 | 홈 성경·에디터 성경·태블릿 성경에서 절 본문을 누르면 선택한 절과 인용 노트 수·목록을 표시하고, 0건도 명시한다. 모든 로컬 노트의 본문 quote.verses 중 책 코드·장·절이 모두 일치하는 노트만 한 번씩 센다. 목록에서 기존 노트를 열고 같은 절로 돌아올 수 있다. |

### 설정·테마 — [`rules/settings-theme.md`](rules/settings-theme.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-SET-001`](rules/settings-theme.md) | MUST | 자동 | 코드추론 | 설정은 문서 디렉터리의 settings.json에 저장한다. 읽기·파싱에 실패하면 예외를 올리지 않고 기본값으로 시작한다. |
| [`RULE-SET-002`](rules/settings-theme.md) | MUST | 자동 | 기록됨 | fontScale과 themePreference가 허용값이 아니면 설정 파일 전체를 버리고 기본값으로 시작한다. 그 밖의 필드는 값이 틀려도 파일을 버리지 않고 개별 폴백한다. |
| [`RULE-SET-003`](rules/settings-theme.md) | MUST | 자동 | 기록됨 | 화면 색은 variation(minimal/paper/focus/dark) 하나로 결정된다. isDark는 variation === "dark"이며 themePreference나 OS 다크모드와 무관하다. |
| [`RULE-SET-004`](rules/settings-theme.md) | SHOULD | 자동 | 코드추론 | blockStyle과 accentChoice가 "default"면 현재 변형의 기본값을 쓰고, 사용자가 고른 값이 있으면 그것이 이긴다. |
| [`RULE-SET-005`](rules/settings-theme.md) | MUST | 자동 | 코드추론 | 글꼴 크기는 1.0 / 1.2 / 1.4 / 1.6 네 값만 허용하며, 화면의 글자 크기는 기준값 × 배율을 반올림해 계산한다. |
| [`RULE-SET-006`](rules/settings-theme.md) | SHOULD | 자동 | 코드추론 | 설정 객체가 바뀔 때마다 파일에 저장하되, 앱 시작 시 파일을 다 읽기 전에는 저장하지 않는다. 이 배선은 useSettingsPersistence 훅 하나에 모여 있고 루트 레이아웃은 그것을 부르기만 한다. |

### 레이아웃·접근성 — [`rules/layout-a11y.md`](rules/layout-a11y.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-UI-001`](rules/layout-a11y.md) | SHOULD | 수동 | 기록됨 | 화면 너비 900px 이상이면 3-pane 태블릿 작업공간을, 미만이면 폰 목록·에디터 흐름을 쓴다. 같은 기준으로 성경이 사이드바가 되거나 하단 시트가 된다. |
| [`RULE-UI-002`](rules/layout-a11y.md) | SHOULD | 수동 | 기록됨 | 태블릿 화면은 노트 목록(280px) / 에디터(가변) / 성경 패널(340px) 세 칸이며, 양쪽 패널은 접어서 얇은 레일로 만들 수 있다. |
| [`RULE-UI-003`](rules/layout-a11y.md) | SHOULD | 수동 | 기록됨 | 폰에서 에디터의 성경은 화면 높이 70% 하단 시트로 열린다. 어두워지는 배경은 시트와 분리된 레이어로 화면 전체에 균일하게 페이드한다(진입 240ms / 종료 190ms). |
| [`RULE-UI-004`](rules/layout-a11y.md) | SHOULD | 수동 | 기록됨 | 모든 조작 요소는 44~48px 이상의 터치 영역을 갖고, 한국어 accessibilityLabel과 적절한 accessibilityRole을 가진다. |
| [`RULE-UI-005`](rules/layout-a11y.md) | SHOULD | 수동 | 기록됨 | 인용 블록은 색 막대나 배경만이 아니라 참조 라벨을 항상 함께 표시한다. 선택 상태도 색과 함께 체크 표시나 accessibilityState로 전달한다. |
| [`RULE-UI-006`](rules/layout-a11y.md) | SHOULD | 수동 | 코드추론 | 네이티브 스택 헤더는 앱 전체에서 숨기고, 화면마다 공통 AppHeader 컴포넌트로 직접 그린다. |
| [`RULE-UI-007`](rules/layout-a11y.md) | SHOULD | 자동 | 코드추론 | 설교 날짜 달력은 기기 로컬 날짜를 기준으로 일요일부터 토요일까지 7열·6주를 고정하고, 열 때마다 현재 선택값 또는 오늘이 속한 달을 표시한다. |
| [`RULE-UI-008`](rules/layout-a11y.md) | SHOULD | 수동 | 기록됨 | 소프트 키보드는 물리 키보드가 연결되어 있어도 평소대로 뜬다. 물리 키보드의 키 입력이 실제로 들어오면 입력 포커스는 유지한 채 소프트 키보드만 내린다. 연결 여부만으로 소프트 키보드를 막지 않는다. |

### OTA 배포 — [`rules/release.md`](rules/release.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-OTA-001`](rules/release.md) | MUST | 수동 (waiver) | 코드추론 | 스토어 빌드에 들어간 임베디드 번들은 OTA가 한 번도 도착하지 않아도 모든 기능이 동작해야 한다. 기능·자산·데이터를 OTA 번들에만 두지 않는다. |
| [`RULE-OTA-002`](rules/release.md) | MUST | 수동 (waiver) | 코드추론 | 네트워크가 없거나 OTA 서버가 응답하지 않아도 앱은 즉시 렌더되고, 확인 실패는 경고 로그 한 줄로 끝난다. 로딩 화면이나 오류 화면을 띄우지 않는다. |
| [`RULE-OTA-010`](rules/release.md) | MUST | 자동 | 기록됨 | 스토어 최신 버전은 website/app-version.json에서 플랫폼별로 읽어 설치본과 자리별 숫자로 비교하고, 높을 때만 닫을 수 있는 다이어로그를 한 번 띄운다. Pages 배포와 6시간 주기 동기화가 공개 스토어 목록에서 값을 만든다. 확인은 첫 렌더 뒤 콜드 런치마다 한 번이며, 네트워크 실패·형식 오류·노트 편집 중에는 아무것도 띄우지 않는다. |
| [`RULE-OTA-003`](rules/release.md) | MUST | 수동 (waiver) | 기록됨 | reloadOnForceUpdate가 false이므로 서버가 강제 업데이트나 롤백을 지시해도 실행 중인 화면을 갈아치우지 않고 다음 콜드 런치까지 기다린다. |
| [`RULE-OTA-004`](rules/release.md) | 현상 서술 | — | 코드추론 | 업데이트 확인은 (platform, appVersion, channel, minBundleId, bundleId)로 한 번 질의해 목표 번들 하나를 받는다. 오래 오프라인이던 기기는 그 사이 발행된 번들을 순서대로 밟지 않고 최신 하나로 바로 건너뛴다. |
| [`RULE-OTA-005`](rules/release.md) | 현상 서술 | — | 코드추론 | 기기는 임베디드 번들, 마지막으로 정상 기동한 stable 번들, 검증 중인 staging 번들만 가진다. 자동 롤백의 착지점은 stable 하나이고 그것이 없으면 임베디드다. 두 칸 전 번들로는 돌아갈 수 없다. |
| [`RULE-OTA-006`](rules/release.md) | 현상 서술 | — | 코드추론 | hot-updater bundle disable은 서버 상태만 바꾼다. 오프라인 기기는 다음 확인에 성공할 때까지 나쁜 번들을 계속 실행하고, 확인에 성공한 뒤에도 적용은 그다음 콜드 런치다. |
| [`RULE-OTA-007`](rules/release.md) | MUST | 자동 | 코드추론 | 스키마 변경은 PRAGMA table_info로 현재 상태를 읽어 없는 컬럼만 추가하는 방식이어야 한다. 버전 카운터가 아니라 상태에서 유도되므로 번들을 몇 개 건너뛰어도 결과가 같다. |
| [`RULE-OTA-008`](rules/release.md) | MUST NOT | 수동 (waiver) | 코드추론 | OTA로 내보내는 번들은 기존 컬럼을 삭제·개명·타입변경하지 않는다. 마이그레이션에 되돌리는 경로가 없어, 번들을 되돌려도 스키마는 되돌아가지 않고 이전 번들이 바뀐 DB를 그대로 읽는다. |
| [`RULE-OTA-009`](rules/release.md) | MUST NOT | 수동 (waiver) | 코드추론 | body_json에 새 BlockNode type을 기록하는 번들은 OTA로 발행하지 않는다. 되돌아간 이전 번들에서 그 노트를 열면, text 필드가 없는 블록은 에디터와 목록 미리보기를 즉시 깨뜨리고 있더라도 Markdown 내보내기에서 조용히 사라진다. |

### 말씀 지도 — [`rules/scripture-map.md`](rules/scripture-map.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-MAP-001`](rules/scripture-map.md) | MUST | 자동 | 코드추론 | 노트의 설교 본문과 인용 참조는 파싱되고 번들 본문 조회에 성공한 것만 사건 범위와 대조한다. 같은 책·장에서 절 구간이 겹치는 사건에만 연결하고, 장 전체나 책 분류로 장소를 퍼뜨리지 않는다. 역방향 범위·없는 절·자유 문장·연결표에 없는 본문은 조용히 건너뛰며 표식을 만들지 않는다. 한 노트의 여러 참조가 같은 사건에 닿으면 (노트, 장소) 한 쌍으로 합친다. |
| [`RULE-MAP-004`](rules/scripture-map.md) | MUST | 자동 | 코드추론 | 말씀 지도의 조회는 최근 목록의 200편 제한 없이 저장된 모든 노트를 대상으로 한다. 훅은 화면에 들어올 때와 삭제·복원(`noteRevision`) 뒤에 다시 읽고, 늦게 끝난 이전 조회는 버린다. 조회 중(`loading`)과 조회 실패(`error`)는 빈 결과(`ready`, 연결 0건)와 구분되는 상태로 돌려준다. |

### 설교 녹음 — [`rules/sermon-recording.md`](rules/sermon-recording.md)

| ID | 요구 | 증거 | 근거 | 내용 |
|---|---|---|---|---|
| [`RULE-AUDIO-001`](rules/sermon-recording.md) | MUST | 수동 (waiver) | 코드추론 | expo-audio 네이티브 모듈이 없는 설치본(이전 바이너리, 웹)에서는 녹음 조작과 재생 UI를 숨기고 expo-audio를 불러오지 않는다. |
| [`RULE-AUDIO-002`](rules/sermon-recording.md) | MUST | 자동 | 코드추론 | 녹음 중에는 어느 화면에서든 상단 막대(상태·경과 시간·일시정지·종료)가 보인다. 화면 이동과 화면 잠금에도 녹음이 이어지고, 녹음 중에는 재생을 할 수 없다. 사용자가 일시정지한 녹음은 전화가 끝나도 스스로 재개하지 않는다. |
| [`RULE-AUDIO-003`](rules/sermon-recording.md) | MUST | 자동 | 기록됨 | 녹음 중(일시정지 제외) 이 노트의 빈 문단·제목·목록 항목에 첫 글자를 쓰면 그 블록에 at { rec, ms }를 남긴다. 이미 쓴 글을 고치거나 본문을 불러오는 것은 남기지 않는다. at이 있고 녹음 파일이 남아 있는 블록 위에만, 녹음 중이 아닐 때 듣기 버튼을 띄운다. |
| [`RULE-AUDIO-004`](rules/sermon-recording.md) | MUST | 자동 | 기록됨 | 녹음을 시작하기 전에 임시 파일 위치를 적고, 중단된 녹음은 다음 실행에 문서 디렉터리로 거둔다. 노트를 삭제해도 녹음은 바로 지우지 않으며(녹음 중이었으면 저장한다), 앱 시작 때 노트가 없는 녹음만 지운다. 노트 조회가 실패하면 지우지 않는다. |
| [`RULE-AUDIO-005`](rules/sermon-recording.md) | MUST NOT | 자동 | 기록됨 | 녹음 파일을 전송하거나 마크다운 내보내기에 넣지 않는다. Android 클라우드 백업에서 recordings/를 제외한다. |

## CONTRACT — 계약

| ID | 근거 | 내용 |
|---|---|---|
| [`CONTRACT-BIBLE-JSON`](contracts/CONTRACT-BIBLE-JSON.md) | 기록됨 | 성경 본문은 assets/bible.json 하나로 앱에 번들되며, 책코드 → 장 → 절 → 본문의 3단 중첩 객체다. 출처는 Open Bible 한국어판, 라이선스는 CC BY-SA 4.0이다. |
| [`CONTRACT-DB-NOTES`](contracts/CONTRACT-DB-NOTES.md) | 기록됨 | 노트는 ch-life.db의 notes 테이블에 저장되고, 검색은 notes_fts 가상 테이블에 트리거로 동기화된다. 이 DDL은 두 파일에 중복 기록되어 있으며 항상 함께 바뀌어야 한다. |
| [`CONTRACT-DOMAIN-NOTE`](contracts/CONTRACT-DOMAIN-NOTE.md) | 코드추론 | 노트 엔티티가 소유하는 Note / BlockNode / CitationVerse 타입 정의. DB 행, 마크다운 파일, 화면 상태가 모두 이 모양으로 수렴한다. 인용 스냅샷은 성경 엔티티를 참조하지 않고 본문·참조·판본(editionId)을 스스로 든다. |
| [`CONTRACT-MD-NOTE`](contracts/CONTRACT-MD-NOTE.md) | 기록됨 | 노트 하나는 YAML frontmatter + 표준 Markdown 본문을 가진 .md 파일 하나로 표현된다. 이 형식은 앱 밖으로 나가므로 하위 호환을 깨면 이미 내보낸 파일을 다시 읽을 수 없다. |
| [`CONTRACT-NOTE-REPO`](contracts/CONTRACT-NOTE-REPO.md) | 코드추론 | 화면은 SQL을 직접 쓰지 않고 NoteRepo 인터페이스만 사용한다. 인터페이스는 entities/note/model에, SQLite 구현은 entities/note/api에 있고, 구현 인스턴스는 app/_layout.tsx(Composition Root)가 만들어 NoteRepoProvider로 넘긴다. 구현은 DbAdapter에만 의존해 프로덕션(expo-sqlite)과 테스트(better-sqlite3)에서 같은 코드로 동작한다. |
| [`CONTRACT-RELEASE`](contracts/CONTRACT-RELEASE.md) | 기록됨 | 앱은 Hot Updater(OTA)와 EAS Build 두 경로로만 사용자에게 닿는다. OTA 번들은 앱 버전(updateStrategy appVersion)과 채널에 묶이므로 version을 올리면 기존 설치본에는 전달되지 않는다. |
| [`CONTRACT-SETTINGS-FILE`](contracts/CONTRACT-SETTINGS-FILE.md) | 기록됨 | 앱 설정은 문서 디렉터리의 settings.json 하나에 객체 그대로 직렬화된다. fontScale과 themePreference는 필수이며, 나머지 필드는 없거나 잘못돼도 개별 폴백한다. |

## ADR — 결정 기록

| ID | 근거 | 결정 |
|---|---|---|
| [`ADR-0001`](decisions/ADR-0001-native-block-editor.md) | 기록됨 | 노트 에디터는 WebView 기반 리치 에디터(@10play/tentap-editor)를 쓰지 않고, 블록 배열을 직접 렌더하는 순수 React Native 구현으로 만든다. |
| [`ADR-0002`](decisions/ADR-0002-space-trigger.md) | 기록됨 | 유효한 성경 참조는 Tab이 아니라 뒤이어 입력되는 공백 또는 개행으로 인용 블록으로 확정한다. |
| [`ADR-0003`](decisions/ADR-0003-sqlite-markdown-hybrid.md) | 기록됨 | 노트의 정본 저장은 SQLite(+FTS5)로 하고, 외부와 주고받는 형식은 노트 하나당 Markdown 파일 하나로 한다. |
| [`ADR-0004`](decisions/ADR-0004-settings-file.md) | 확인필요 | 앱 설정은 react-native-mmkv가 아니라 expo-file-system으로 쓰는 JSON 파일 한 개에 저장한다. |
| [`ADR-0005`](decisions/ADR-0005-idempotent-migration.md) | 기록됨 | 스키마 마이그레이션은 버전 번호나 이력 테이블 없이, 매 실행마다 현재 스키마를 조회해 누락된 컬럼만 추가하는 방식으로 한다. |
| [`ADR-0006`](decisions/ADR-0006-duplicated-schema.md) | 확인필요 | 같은 DDL이 db/index.ts의 인라인 문자열(프로덕션 실행)과 db/schema.sql 파일(테스트 로드)에 중복 기록되어 있으며, 이 상태를 수용하고 규율로 관리한다. |
| [`ADR-0007`](decisions/ADR-0007-fts-scope.md) | 확인필요 | FTS 색인에는 title과 cited_refs만 채우고, body_text 컬럼은 구조만 남긴 채 빈 문자열로 둔다. |
| [`ADR-0008`](decisions/ADR-0008-created-at-ordering.md) | 확인필요 | 노트 목록·그룹핑·검색 결과는 모두 created_at 기준으로 정렬한다. updated_at은 저장 시각 기록으로만 남는다. |
| [`ADR-0009`](decisions/ADR-0009-bible-source.md) | 확인필요 | 번들되는 성경 본문은 개역한글 1961이 아니라 Open Bible 한국어판이며, 라이선스는 공공도메인이 아니라 CC BY-SA 4.0이다. |
| [`ADR-0010`](decisions/ADR-0010-variation-theming.md) | 기록됨 | 화면 색은 minimal·paper·focus·dark 네 가지 변형 중 하나로 결정된다. OS 다크모드를 따라가지 않고, themePreference 필드는 색에 관여하지 않는다. |
| [`ADR-0011`](decisions/ADR-0011-bible-entrypoints.md) | 기록됨 | 노트 목록에서 여는 성경은 삽입 버튼이 없는 전체화면 읽기 전용 라우트이고, 인용 삽입은 에디터에서 연 성경(모달/패널)에서만 한다. |
| [`ADR-0012`](decisions/ADR-0012-local-only.md) | 기록됨 | 백엔드·계정·동기화·애널리틱스를 두지 않는다. 그 결과 운영 관측(trace/metric)으로 회귀를 잡는 증거 계층이 존재하지 않는다. |
| [`ADR-0013`](decisions/ADR-0013-release-path.md) | 기록됨 | main의 CI가 성공한 커밋만 OTA로 자동 발행하고, EAS Build는 수동 실행으로만 큐에 넣는다. 이 자동 발행의 대상은 preview 채널이며, 사용자에게 닿는 production 발행은 ADR-0021이 정한다. |
| [`ADR-0014`](decisions/ADR-0014-worktree-workflow.md) | 기록됨 | 모든 기능·수정 작업은 .worktrees/ 아래의 별도 git worktree와 브랜치에서 하고, 검증도 그 안에서 실행한다. main 체크아웃에서 직접 작업하지 않는다. |
| [`ADR-0015`](decisions/ADR-0015-no-keyboard-shortcuts.md) | 기록됨 | ⌘/Ctrl 조합 단축키를 구현하지 않는다. 키보드 상호작용은 필드 간 Return 이동과 인용 확정 공백까지로 한정한다. |
| [`ADR-0016`](decisions/ADR-0016-cold-launch-apply.md) | 기록됨 | reloadOnForceUpdate를 false로 두어, 서버가 강제 업데이트나 롤백을 지시해도 실행 중인 앱을 즉시 리로드하지 않고 다음 콜드 런치까지 기다린다. |
| [`ADR-0017`](decisions/ADR-0017-commit-convention.md) | 기록됨 | 커밋 제목은 "<이모지> <타입>(<범위>): <한국어 제목>" 형식으로 쓰고, 이모지는 타입에서 1:1로 결정된다. 파괴적 변경은 `!`와 BREAKING CHANGE 푸터를 함께 쓰고, [skip ci]는 쓰지 않는다. |
| [`ADR-0018`](decisions/ADR-0018-pr-gate.md) | 기록됨 | main 브랜치를 보호해 직접 푸시를 막고, PR과 CI 통과를 병합 조건으로 강제한다. 리뷰 승인은 요구하지 않고, 관리자도 우회하지 않는다. 병합은 merge commit으로 한다. |
| [`ADR-0019`](decisions/ADR-0019-issue-tracking.md) | 기록됨 | 이 저장소의 할 일과 버그는 GitHub Issues를 정본으로 삼는다. 라벨은 type과 area 두 축만 쓰고 진행 상태 라벨은 두지 않는다. 이슈는 버그·기능 두 템플릿으로만 열 수 있다. |
| [`ADR-0020`](decisions/ADR-0020-branch-strategy.md) | 기록됨 | 작업 가지는 main에서 나서 main으로 돌아가고, 출시된 버전마다 release/<버전> 가지를 남겨 그 버전의 OTA와 핫픽스를 거기서 낸다. release에서 main으로는 역머지, main에서 release로는 cherry-pick만 한다. 브랜치 접두는 커밋 타입과 같은 단어를 쓴다. |
| [`ADR-0021`](decisions/ADR-0021-release-strategy.md) | 기록됨 | 스토어 버전은 major.minor.patch로 올리고 그 위에 OTA 발행 번호를 네 번째 자리로 표시한다. OTA 번호는 app.config.ts의 version이 아니라 JS 상수로 올린다. production 채널 OTA는 release/<버전> 가지에서 수동 실행으로만 발행하고, 배포 워크플로는 자격증명의 형식까지 검사한다. |
| [`ADR-0022`](decisions/ADR-0022-store-update-notice.md) | 기록됨 | 스토어의 최신 버전은 GitHub Pages로 이미 발행 중인 website/app-version.json에 플랫폼별로 적고, 앱은 콜드 런치 뒤 한 번 읽어 설치본보다 높을 때만 닫을 수 있는 다이어로그를 띄운다. 강제 업데이트는 두지 않고, 같은 버전은 한 번만 안내한다. |
| [`ADR-0023`](decisions/ADR-0023-figma-design-system-structure.md) | 기록됨 | Figma 디자인 시스템 파일은 페이지 하나에 토큰·컴포넌트·아이콘 보드 셋을 두고, 컴포넌트 보드는 Atoms/Molecules/Organisms 세 층위로 나눈다. 근거의 세기(코드에 있음/제안/예정)는 층위가 아니라 이름 접두사와 변형 단위 플래그로 표시한다. |
| [`ADR-0024`](decisions/ADR-0024-fsd-ddd-architecture.md) | 기록됨 | 앱 구조는 FSD의 단방향 레이어와 Slice 공개 인터페이스를 따르고, note와 scripture에만 필요한 만큼 DDD를 적용한다. Expo Router의 src/app은 Route 전용 Composition Root로 유지한다. |
| [`ADR-0025`](decisions/ADR-0025-tailwind-uniwind-tokens.md) | 기록됨 | 앱 화면은 className으로 디자인 토큰을 쓴다(2026-09-20 전면 적용). Tailwind 바인딩은 uniwind이고, uniwind 테마 이름은 Variation(minimal/paper/focus/dark) 그대로이며, 색 클래스 이름은 Figma 변수 이름(minimal/ink-2 → text-ink-2)과 같다. 팔레트의 원본은 여전히 ThemeProvider.tsx 하나이고 CSS는 거기서 생성한다. |
| [`ADR-0026`](decisions/ADR-0026-visible-inline-delimiters.md) | 기록됨 | 본문 입력칸은 강조 구분자(**, _, ++)를 지우거나 숨기지 않고 그대로 보여주며, 여는 구분자는 그 강조를 입고 닫는 구분자는 입지 않는다. 화면 문자열과 저장 문자열이 글자 단위로 같게 유지된다. |
| [`ADR-0027`](decisions/ADR-0027-webview-rich-editor.md) | 기록됨 | 노트 본문 에디터를 @10play/tentap-editor(WebView + TipTap/ProseMirror)로 바꾸고, 저장 모델(BlockNode[] + 텍스트 속 경량 마크다운)은 그대로 둔다. 채택되면 ADR-0001과 ADR-0015를 뒤집는다. |
| [`ADR-0028`](decisions/ADR-0028-dev-branch.md) | 기록됨 | 작업 가지는 dev에서 나서 dev로 돌아가고, main에는 실제로 출시할 내용만 dev→main 머지로 들인다. dev는 직접 푸시를 허용한다. main·dev 병합은 아무것도 발행하지 않으며, preview OTA도 수동 실행으로만 낸다. |
| [`ADR-0029`](decisions/ADR-0029-firebase-analytics.md) | 기록됨 | 네이티브 빌드에 Firebase Analytics(GA4)를 넣어 익명 사용 통계를 수집한다. 노트·성경 인용 등 사용자 콘텐츠는 보내지 않고, 광고 식별자(IDFA)는 쓰지 않는다. 계정·서버·동기화가 없다는 나머지 ADR-0012는 그대로다. |
| [`ADR-0030`](decisions/ADR-0030-note-body-index.md) | 기록됨 | 사용자가 쓴 본문의 평문을 notes_fts.body_text에 채워 검색한다. 평문은 앱 코드가 쓰고, 트리거는 본문이 바뀔 때 body_text를 빈 문자열로 되돌린다. 매 실행의 마이그레이션은 body_text가 빈 노트만 골라 채운다. 폰과 태블릿은 같은 저장소 검색을 쓴다. |
| [`ADR-0031`](decisions/ADR-0031-note-list-options.md) | 기록됨 | 작성일 최신순을 기본으로 유지하고 수정일 최신순과 설교자 필터를 목록·검색에 함께 적용한다. 날짜 그룹과 시각도 같은 기준을 쓴다. |
| [`ADR-0032`](decisions/ADR-0032-sermon-recording.md) | 기록됨 | 설교 녹음은 기기 문서 디렉터리의 recordings/<노트 id>/에만 저장하고 DB를 바꾸지 않는다. 녹음은 ADTS AAC로 받아 끝날 때 앱 코드가 m4a로 다시 담는다. 문단과의 연결은 BlockNode의 선택 필드 at 하나다. |

## 정본이 아닌 것

- [`drift.md`](drift.md) — 계획 문서와의 차이, 구현 내부 모순, 오라클 문제, 공개 문서와의 충돌, 확인 필요 질문
- `DESIGN.md`, `docs/plans/**` — 역사 기록. 근거 출처로 인용하되 합격 기준으로 쓰지 않는다.
