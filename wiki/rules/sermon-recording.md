# RULE-AUDIO — 설교 녹음과 문단 연결

상위 정책: [`POL-NOTE-001`](../policy/POL-NOTE.md) · [`POL-PRIVACY-001`](../policy/POL-PRIVACY.md) · [`POL-RELEASE-003`](../policy/POL-RELEASE.md). 결정은 [`ADR-0032`](../decisions/ADR-0032-sermon-recording.md).

---

## RULE-AUDIO-001 · 네이티브 모듈이 없으면 녹음 UI가 없고 앱은 그대로 동작한다

```yaml
id: RULE-AUDIO-001
policy: POL-RELEASE-003
requirement: MUST
statement: expo-audio 네이티브 모듈이 없는 설치본(이전 바이너리, 웹)에서는 녹음 조작과 재생 UI를 숨기고 expo-audio를 불러오지 않는다.
implemented_by:
  - apps/ch-life/src/features/note/record/model/native.ts
  - apps/ch-life/src/widgets/note-editor/ui/RichNoteEditor.tsx
verified_by:
  - manual: 녹음 이전 네이티브 빌드에 이 번들을 올려 노트 화면이 열리는지 확인
waiver: 이전 바이너리와 실제 발행이 있어야 재현된다.
confidence: 코드추론
```

## RULE-AUDIO-002 · 녹음 중에는 항상 표시가 보이고 녹음이 끊기지 않는다

```yaml
id: RULE-AUDIO-002
policy: POL-NOTE-001
requirement: MUST
statement: 녹음 중에는 폰과 태블릿의 헤더에 작은 상태 표시(녹음 중은 점, 일시정지는 일시정지 기호)가 보이고, 표시를 눌러 경과 시간·일시정지·종료를 조작한다. 화면 낭독기는 표시에서 경과 시간을 읽는다. 녹음 중 표시는 움직임 줄이기 설정을 존중한다. 화면 이동과 화면 잠금에도 녹음이 이어지고, 녹음 중에는 재생을 할 수 없다. 사용자가 일시정지한 녹음은 전화가 끝나도 스스로 재개하지 않는다.
implemented_by:
  - apps/ch-life/src/features/note/record/model/recorder.ts
  - apps/ch-life/src/features/note/record/ui/NoteAudioPanel.tsx
  - apps/ch-life/src/features/note/record/ui/RecordingFrame.tsx
  - apps/ch-life/src/shared/ui/HeaderStatus.tsx
  - apps/ch-life/app.config.ts
verified_by:
  - test: apps/ch-life/src/features/note/record/ui/__tests__/RecordingFrame.test.tsx
  - test: apps/ch-life/src/features/note/record/ui/__tests__/NoteAudioPanel.test.tsx
  - test: apps/ch-life/src/features/note/record/model/__tests__/recorder.test.ts#시스템이 멈춘 녹음은 일시정지로 보이고 이어서 녹음할 수 있다
  - test: apps/ch-life/src/features/note/record/model/__tests__/recorder.test.ts#사용자가 일시정지한 녹음은 시스템이 다시 돌려도 멈춘다
  - manual: 실기기에서 녹음 중 화면 잠금·다른 화면 이동·전화 수신 뒤 파일 확인
waiver: 화면 잠금과 전화 인터럽션 자체는 실기기에서만 재현된다. 테스트는 모듈의 동작을 흉내 낸다.
confidence: 코드추론
```

녹음 재생 패널을 접으면 현재 재생 요청을 닫는다. 다시 펼칠 때 이전 요청이 자동 재생되지 않으며, 재생 준비 중 접어도 재생을 시작하지 않는다. 녹음 중에 들어온 재생 요청은 버린다.

## RULE-AUDIO-003 · 녹음 중 새로 쓴 문단에만 시점을 남긴다

```yaml
id: RULE-AUDIO-003
policy: POL-NOTE-001
requirement: MUST
statement: 녹음 중(일시정지 제외) 이 노트의 빈 문단·제목·목록 항목에 첫 글자를 쓰면 그 블록에 at { rec, ms }를 남긴다. 이미 쓴 글을 고치거나 본문을 불러오는 것은 남기지 않는다. at이 있고 녹음 파일이 남아 있는 블록 위에만, 녹음 중이 아닐 때 듣기 버튼을 띄운다.
implemented_by:
  - apps/ch-life/src/widgets/note-editor/lib/audio-bridge.ts
  - apps/ch-life/src/widgets/note-editor/lib/rich-doc.ts
verified_by:
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/audio-bridge.test.ts#녹음 중 새로 쓴 문단에만 그때의 위치를 남긴다
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/audio-bridge.test.ts#저장했다 열어도 위치가 남고, 남아 있는 녹음에만 듣기 버튼이 뜬다
  - manual: 실기기 한글 자판으로 녹음 중에 받아 적기 — 자모가 끊기지 않는지 확인
confidence: 기록됨
source:
  - wiki/decisions/ADR-0032-sermon-recording.md
```

## RULE-AUDIO-004 · 녹음은 중단·노트 삭제로 잃지 않고 고아로 남지 않는다

```yaml
id: RULE-AUDIO-004
policy: POL-NOTE-001
requirement: MUST
statement: 녹음을 시작하기 전에 임시 파일 위치를 적고, 중단된 녹음은 다음 실행에 문서 디렉터리로 거둔다. 노트를 삭제해도 녹음은 바로 지우지 않으며(녹음 중이었으면 저장한다), 앱 시작 때 노트가 없는 녹음만 지운다. 노트 조회가 실패하면 지우지 않는다.
implemented_by:
  - apps/ch-life/src/features/note/record/model/files.ts
  - apps/ch-life/src/features/note/record/model/adts-to-m4a.ts
  - apps/ch-life/src/app/_layout.tsx
verified_by:
  - test: apps/ch-life/src/features/note/record/model/__tests__/files.test.ts#앱을 켜면 중단된 녹음을 거두고, 노트가 없는 녹음만 지운다
  - test: apps/ch-life/src/features/note/record/model/__tests__/files.test.ts#노트 조회가 실패하면 지우지 않고, 녹음 중인 것은 건드리지 않는다
  - test: apps/ch-life/src/features/note/record/model/__tests__/adts-to-m4a.test.ts#중간에 끊긴 녹음은 온전한 프레임까지만 담는다
confidence: 기록됨
source:
  - wiki/decisions/ADR-0032-sermon-recording.md
```

## RULE-AUDIO-005 · 녹음은 기기 밖으로 나가지 않는다

```yaml
id: RULE-AUDIO-005
policy: POL-PRIVACY-001
requirement: MUST NOT
statement: 녹음 파일을 전송하거나 마크다운 내보내기에 넣지 않는다. Android 클라우드 백업에서 recordings/를 제외한다. iOS는 Documents/recordings에만 백업 제외 속성을 설정한다.
implemented_by:
  - apps/ch-life/app.config.ts (withoutRecordingBackup)
  - apps/ch-life/modules/recording-backup/ios/RecordingBackupModule.swift
  - apps/ch-life/src/features/note/record/model/files.ts
  - apps/ch-life/src/entities/note/api/markdown-serialize.ts
verified_by:
  - test: apps/ch-life/src/features/note/record/model/__tests__/files.test.ts#iOS는 기존 녹음이 있는 앱 시작과 폴더 재생성, 저장 때마다 백업 제외를 확인한다
  - test: apps/ch-life/src/features/note/record/model/__tests__/files.test.ts#백업 제외 실패 시 새 녹음을 막고 임시 파일과 표시를 보존해 재시작 때 복구한다
  - test: apps/ch-life/src/widgets/note-editor/lib/__tests__/audio-bridge.test.ts#마크다운 내보내기에는 녹음 위치가 들어가지 않는다
confidence: 기록됨
source:
  - wiki/decisions/ADR-0032-sermon-recording.md
```

iOS는 실행 시 기존 폴더가 있으면 복구·정리 전에, 녹음 시작 때는 폴더 생성 직후, 저장·복구 때는 파일을 쓰기 전에 `isExcludedFromBackup`을 설정하고 다시 읽는다. 기존 파일과 새 파일 모두 폴더 단위로 제외한다. Expo Audio 임시 파일은 운영체제가 백업하지 않는 `Library/Caches/ExpoAudio`에 있다.

속성 설정·확인에 실패하면 해당 작업을 중단한다. 저장 중이었다면 임시 파일과 `.pending`을 남겨 다음 실행 때 재시도한다. 모듈이 없는 이전 설치본에서는 기존 동작을 유지하며 백업 제외를 보장할 수 없다. Android 기기 간 직접 전송 규칙은 유지한다.
