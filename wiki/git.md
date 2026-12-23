# Git 운용 규칙

이 저장소에서 **커밋·브랜치·PR·이슈·릴리스를 어떻게 다루는가.** 무엇을 만드는가는 [`policy/`](policy/index.md)·[`rules/`](rules/index.md)에 있고, 여기는 그것을 굴리는 방식이다.

각 규칙의 *이유*는 결정 기록에 있다 — 커밋 [`ADR-0017`](decisions/ADR-0017-commit-convention.md).

---

## 1. 커밋

### 형식

```text
<이모지> <타입>(<범위>): <제목>

<본문 — 무엇이 아니라 왜>

<트레일러>
```

예:

```text
🐛 fix(notes): 복원 경쟁 상황에서 최신 undo 유지

같은 노트를 연속으로 지우면 앞선 undo 타이머가 뒤 것을 덮어써
복원 대상이 어긋났다. 캡처한 노트 신원을 undo가 함께 들고 다니게 했다.

Refs #12
```

### 이모지 ↔ 타입 (1:1 고정)

이모지는 **타입에서 기계적으로 결정된다.** 고를 여지가 없다 — 고를 수 있으면 어긋난다.

| 이모지 | 타입 | 쓰는 때 |
|---|---|---|
| ✨ | `feat` | 사용자가 할 수 있는 일이 늘어남 |
| 🐛 | `fix` | 의도한 동작과 실제가 달랐던 것을 고침 |
| 📝 | `docs` | 문서·위키만 바뀜 (`wiki/`, `README.md`, `docs/`) |
| ♻️ | `refactor` | 동작은 그대로, 구조만 바뀜 |
| ✅ | `test` | 테스트만 더하거나 고침 |
| ⚡️ | `perf` | 측정 가능한 성능 개선 |
| 🔧 | `chore` | 빌드·의존성·설정·버전 bump 등 그 외 |
| 👷 | `ci` | `.github/workflows/**` |

이 표에 없는 타입·이모지는 쓰지 않는다. 표를 늘려야 하면 표를 먼저 고친다.

### 범위(scope)

선택이지만 웬만하면 적는다. 앱 모듈 이름 또는 운영 영역을 쓴다.

`notes` · `editor` · `bible` · `parser` · `db` · `share` · `settings` · `theme` · `list` · `workspace` · `search` · `ota` · `eas` · `release` · `deps` · `wiki`

두 영역에 걸치면 범위를 비우거나(`✨ feat: …`) 커밋을 나눈다. 범위 두 개를 쉼표로 잇지 않는다.

### 제목

- **한국어**로 쓴다. 타입·범위·트레일러는 영어 그대로다.
- **명사형으로 끝낸다** — "추가", "수정", "분리". "추가했다"·"추가함"은 쓰지 않는다.
- 마침표를 찍지 않는다. 50자 안쪽을 목표로 한다.
- 무엇을 바꿨는지 한 줄로 읽히게 쓴다. 이유는 본문에 쓴다.

### 본문

한 줄로 자명한 변경이면 생략한다. 그렇지 않으면 **왜 이 변경이 필요했는지**를 적는다. diff를 한국어로 옮긴 본문은 쓰지 않는다 — diff가 이미 그것을 말한다.

### 파괴적 변경

데이터 스키마, 공유 마크다운 포맷, 설정 파일 형식처럼 **이미 나간 앱의 데이터를 못 읽게 만드는 변경**은 반드시 표시한다.

```text
✨ feat(db)!: notes 스키마에서 body_text 컬럼 제거

BREAKING CHANGE: 1.0.x가 만든 DB는 이 버전에서 열리지 않는다. 마이그레이션은 …
```

타입 뒤 `!`와 `BREAKING CHANGE:` 푸터를 **둘 다** 쓴다. 하나만 쓰면 도구와 사람 중 한쪽이 놓친다.

### 트레일러

| 트레일러 | 쓰는 때 |
|---|---|
| `Refs #12` | 관련은 있지만 이 커밋으로 끝나지 않는 이슈 |
| `Closes #12` | 이 변경이 머지되면 닫히는 이슈 |
| `Co-Authored-By: … <…>` | 에이전트·공동 작업자 |
| `BREAKING CHANGE: …` | 위 참조 |

**`[skip ci]`는 쓰지 않는다.** 문서만 고친 커밋도 예외가 아니다. `main`은 CI 통과를 병합 조건으로 걸어 두었고, `dev`는 직접 푸시를 받는 대신 푸시마다 도는 CI가 유일한 신호다. 건너뛰면 깨진 커밋이 `dev`에 조용히 쌓인다.

### 커밋을 나누는 단위

되돌릴 수 있는 가장 작은 단위 하나. 리팩터링과 기능 추가를 한 커밋에 담지 않는다 — 되돌릴 때 둘 중 하나만 되돌릴 수 없다. 동작을 바꿨으면 **관련 `RULE`/`CONTRACT` 수정을 같은 커밋에** 넣는다([`workflow.md`](workflow.md) 5단계).

---

## 2. Pull Request

`main`으로 가는 길은 PR 하나뿐이다. 직접 푸시는 GitHub 브랜치 보호가 막는다([`ADR-0018`](decisions/ADR-0018-pr-gate.md)). `main`에 PR을 여는 가지는 사실상 둘이다 — `dev`(통째 머지)와 릴리스 역머지용 임시 가지(`chore/backmerge-<버전>`).

`dev`는 PR 없이 직접 푸시해도 된다([`ADR-0028`](decisions/ADR-0028-dev-branch.md)). 작업 가지를 PR로 `dev`에 넣을지는 선택이다. 아래 병합 조건은 `main`에만 걸린다.

### 병합 조건

| 조건 | 강제 |
|---|---|
| PR을 거쳤다 | GitHub 브랜치 보호 |
| CI(`Typecheck, lint & test`)가 통과했다 | GitHub 브랜치 보호 — 필수 상태 검사 |
| `main`의 최신 상태 위에서 검사가 돌았다 | GitHub 브랜치 보호 — strict |
| 리뷰 승인 | **요구하지 않는다** — 1인 저장소라 본인 PR을 본인이 승인할 수 없다 |
| 위키가 코드와 맞다 | 사람 — PR 템플릿 체크란 |
| 배포 방식 라벨이 확정됐다 (`deploy:pending`이 아니다) | 사람 — PR 템플릿 체크란 |

관리자도 우회하지 않는다(`enforce_admins`). 급할 때 뚫을 구멍을 남기면 급할 때 반드시 뚫게 되고, 그때가 정확히 검사가 가장 필요한 때다.

### 병합 방식

**merge commit을 쓴다.** squash·rebase 머지는 쓰지 않는다. 개별 커밋이 `main`에 그대로 남는 것이 [`ADR-0017`](decisions/ADR-0017-commit-convention.md)의 전제다.

저장소 설정에서 squash·rebase 버튼은 꺼 두었다. 병합 커밋 제목은 **PR 제목에서 자동으로 만들어지므로**, PR 제목이 컨벤션을 따르면 `git log --first-parent main`이 그대로 변경 이력이 된다.

그 대가로 **푸시 전에 브랜치를 정리한다** — `wip`·`오타 수정`·`리뷰 반영` 같은 커밋은 `git rebase -i`로 접어 넣는다. 되돌릴 수 있는 단위로 남길 커밋만 올린다.

### 제목과 설명

PR 제목은 커밋과 같은 형식으로 쓴다(`✨ feat(notes): …`). 커밋이 하나뿐인 PR은 그 커밋 제목을 그대로 쓴다.

설명은 [`PULL_REQUEST_TEMPLATE`](../.github/PULL_REQUEST_TEMPLATE.md)를 채운다. **무엇을·왜**, **배포 방식**, **검증**, **위키**를 적고, 필요하면 리뷰어가 볼 곳을 덧붙인다. 검증 항목은 돌리지 않았으면 체크하지 않는다. 체크만 하고 안 돌리면 이 템플릿은 없는 것과 같다.

**본문 첫 칸에 `Closes #12`를 적는다.** 템플릿이 그 줄을 미리 깔아 두는 것은 **이슈를 손으로 닫지 않기 위해서다** — 병합과 동시에 닫히지 않는 이슈는 곧 열린 채로 잊힌다([3절](#3-이슈)). 이 PR로 끝나지 않는 이슈면 `Refs #12`로 바꿔 쓰고, 닿는 이슈가 없으면 줄을 지운다. **`Refs`가 기본값이 아니다** — 이슈를 끝내는 PR인데 `Refs`로 적으면 아무 일도 일어나지 않는다.

⚠️ **`gh pr create --body`로 열면 템플릿이 적용되지 않는다.** 본문을 직접 쓸 때도 `Closes #12` 한 줄은 같이 넣는다. 백틱으로 감싼 `` `#12` ``는 링크도 트리거도 아니다.

### 크기

한 PR에 목적 하나. 리팩터링과 기능 추가를 섞지 않는다. 리뷰어가 없더라도 **되돌릴 때 단위가 된다** — 이 저장소에서 PR은 리뷰 도구가 아니라 롤백 단위이자 CI 게이트다.

---

## 3. 이슈

**이 저장소의 작업 항목은 GitHub Issues에 산다**([`ADR-0019`](decisions/ADR-0019-issue-tracking.md)). 코드·PR·CI와 같은 곳에 두어 `Closes #12` 한 줄로 이어지게 하는 것이 목적이다.

### 무엇을 이슈로 만드는가

- 사용자에게 보이는 문제, 하기로 한 기능, 갚기로 한 부채 — **나중의 내가 다시 찾아야 하는 것.**
- 지금 바로 고쳐서 PR로 나가는 것은 이슈 없이 진행해도 된다. 이슈는 서식이 아니라 기억 장치다.
- 개인 일정·우선순위 메모는 여기 두지 않는다.

### 템플릿

빈 이슈는 막혀 있다. 둘 중 하나로 연다.

- **버그 신고** — 기대/실제, 재현 순서, 플랫폼이 필수다. 재현 순서 없는 버그는 몇 주 뒤에 아무도 못 고친다.
- **기능 제안** — **해결책이 아니라 문제**를 적는 칸이 먼저다.

그 외 문의는 템플릿 선택 화면의 링크로 메일·지원 문서를 안내한다.

### 라벨 — `type:` · `area:` · `deploy:` 세 축

| 축 | 값 |
|---|---|
| `type:` | `bug` · `feat` · `docs` · `chore` — **커밋 타입과 같은 단어** |
| `area:` | `editor` · `bible` · `notes` · `db` · `share` · `settings` · `theme` · `workspace` · `search` · `ota` · `ci` · `wiki` — **커밋 scope와 같은 단어** |
| `deploy:` | `ota` · `native` · `none` · `pending` — 이슈와 PR의 [배포 방식](#배포-방식) |

`type:`은 템플릿이 자동으로 붙인다. `area:`는 손으로 붙인다. 없는 영역이면 라벨을 새로 만들되, **커밋 scope 목록과 같은 단어를 쓴다** — 두 목록이 갈라지면 둘 다 못 믿게 된다.

**진행 상태는 라벨로 관리하지 않는다.** 열려 있으면 안 된 것이고 닫혀 있으면 된 것이다. 그 사이를 손으로 옮기는 라벨은 1인 저장소에서 곧 거짓말이 된다.

`eas-build`는 사람이 분류하는 라벨이 아니다 — PR에 붙이면 EAS가 빌드를 만드는 동작 트리거다. 건드리지 않는다.

### 배포 방식

**모든 이슈와 PR에는 `deploy:` 라벨을 정확히 하나 붙인다.** 이슈는 필요한 작업 전체, PR은 실제 diff를 기준으로 분류한다. 라벨은 앱 배포 방식만 나타내며, 배포 실행이나 승인을 뜻하지 않는다.

| 라벨 | 기준 |
|---|---|
| `deploy:ota` | JS·번들 에셋만 바뀌고, 대상 설치본의 네이티브 코드·설정과 호환된다. [OTA 데이터 호환 규칙](rules/release.md#그래서-번들에-담을-수-없는-것)도 충족한다. |
| `deploy:native` | 새 네이티브 빌드가 필요하다. 네이티브 의존성·Expo SDK·config plugin·권한·네이티브 설정·앱 `version` 변경, OTA로 허용하지 않는 데이터 변경 등이 해당한다. |
| `deploy:none` | 앱 배포가 필요 없다. 문서·테스트·CI·웹사이트만 바뀌는 경우 등이 해당한다. 웹사이트 배포 등 별도 작업은 본문에 적는다. |
| `deploy:pending` | 구현 방법이나 대상 설치본을 확인하지 않아 아직 판단할 수 없다. |

- 이슈 템플릿은 `deploy:pending`을 기본으로 붙인다. 작업 방법이 정해지면 담당자가 확정 라벨로 교체한다. CLI로 이슈·PR을 열 때도 라벨을 직접 지정한다.
- PR 본문의 **배포 방식**에 라벨과 판단 근거를 적는다. OTA는 대상 앱 버전·채널과 기존 네이티브 코드와의 호환성을, native는 새 빌드가 필요한 변경을 적는다. OTA 대상 버전이 정해지지 않았으면 `deploy:pending`을 유지한다.
- PR 병합 전에는 실제 diff를 다시 확인해 `deploy:pending`을 제거하고, 관련 이슈도 갱신한다. 이슈에 여러 PR이 연결되어 있으면 작업 전체를 다시 판정한다. native가 하나라도 필요하면 이슈는 `deploy:native`, 그 외에는 OTA 필요 여부에 따라 `deploy:ota` 또는 `deploy:none`이다. 미확인 작업이 남으면 `deploy:pending`을 유지하되, 이미 native 필요성이 확인됐으면 `deploy:native`로 둔다.
- JS 변경과 네이티브 변경이 함께 있으면 `deploy:native`다. 파일 확장자나 변경 디렉터리만으로 OTA 가능 여부를 판단하지 않는다. 예를 들어 `firebase.json`의 자동 화면 기록 설정은 JSON이어도 네이티브 빌드에 반영되므로 `deploy:native`다([React Native Firebase 설정](https://rnfirebase.io/analytics/usage#disable-screenview-tracking)).
- `deploy:ota`도 모든 설치본에 전달된다는 뜻은 아니다. `updateStrategy: appVersion`과 채널을 확인하고, 발행 직전 [5절의 OTA 발행](#ota-발행) 절차로 재검증한다. 배포 방식 라벨은 `eas-build` 트리거와 별개다.

### 닫기

이슈는 **PR 병합으로 닫는다.** 커밋이나 PR 본문에 `Closes #12`를 적으면 GitHub이 닫는다. 열 때가 아니라 **`main`에 병합되는 순간**에 닫힌다. 그래서 base가 `dev`인 PR은 `dev` → `main` 병합 때 닫히고, base가 `release/**`인 PR은 [역머지](#4-브랜치)가 `main`에 닿을 때 닫힌다. 손으로 닫을 때는 왜 닫는지 한 줄 남긴다 — "재현 안 됨"과 "안 하기로 함"은 다른 결말이고, 6개월 뒤에는 구분이 안 된다.

---

## 4. 브랜치

가지는 네 종류뿐이다([`ADR-0020`](decisions/ADR-0020-branch-strategy.md), [`ADR-0028`](decisions/ADR-0028-dev-branch.md)).

```text
feat/note-search ─┐
fix/editor-crash ─┼─► dev ──► main ──┬─► release/1.0.2 ──► 태그 v1.0.2 ──► 스토어 · OTA
docs/git-rules   ─┘    ▲             │        │
                       │             └────────┘  역머지 (버전 bump·핫픽스를 main으로)
                       └── main을 다시 dev로
```

- **`dev`** — 통합 가지. 작업이 모이는 곳이다. 직접 푸시를 허용하고, 푸시마다 CI가 돈다. 지우지 않는다.
- **`main`** — **실제로 나갈 것만** 들어가는 가지. `dev`를 통째로 머지해서만 받는다. 언제나 초록이고, 여기 있는 것이 다음 릴리스 후보다. 병합해도 아무것도 발행되지 않는다.
- **작업 가지** — `dev`에서 잘라 `dev`로 돌아간다. 짧게 살고 병합되면 사라진다. **나갈지 정하지 않은 작업(스파이크·실험)은 `dev`에 넣지 않고 작업 가지에 둔다.** `dev`는 통째로 `main`에 가기 때문이다.
- **`release/<버전>`** — 출시된 버전 하나의 유지보수 선. 오래 산다.

### 이름

접두는 **커밋 타입과 같은 단어**를 쓴다 — `feat/` · `fix/` · `docs/` · `chore/` · `refactor/` · `test/` · `perf/` · `ci/`. 뒤에는 짧은 kebab-case 영문 slug를 붙인다: `feat/note-search`.

`release/`만 예외다. 타입이 아니라 **구조**를 나타내며, 버전 번호를 그대로 쓴다 — `release/1.0.2`는 `app.config.ts`의 `version`과 같고, 거기 붙는 태그는 `v1.0.2`다.

`feature/`는 쓰지 않는다(옛 표기다).

### 작업 가지

워크트리 안에서 만든다([`ADR-0014`](decisions/ADR-0014-worktree-workflow.md)). 기준은 **무엇을 고치는가**로 정한다.

| 고치는 대상 | 분기 기준 | 돌아가는 곳 |
|---|---|---|
| 다음 버전 | `origin/dev` | `dev` |
| **이미 나간 버전** | `origin/release/<버전>` | `release/<버전>` → 뒤에 `main`으로 역머지 |

병합되면 브랜치는 자동으로 지워진다. 커밋은 `main`에 남으므로 잃는 것은 없다.

### dev → main

`dev`에서 곧장 `main`으로 PR을 연다(head `dev`, base `main`). 병합 방식은 merge commit이고, PR 제목은 이번에 들여보내는 내용을 한 줄로 쓴다.

`main`은 strict라 `dev`가 `main` 최신을 포함해야 한다. 이 방향(`main` → `dev`)의 머지는 허용된다 — 금지된 것은 `main` → `release`뿐이다.

```bash
git switch dev && git pull
git merge origin/main        # 역머지 등으로 main이 앞서 있으면
git push
gh pr create --base main --head dev
```

`dev`는 룰셋으로 삭제를 막아 두었다. 병합 시 자동 삭제가 켜져 있어서, 막지 않으면 이 PR이 병합되는 순간 `dev`가 사라진다.

### 릴리스 가지

`main`에서 잘라 만들고, **지우지 않는다.** hot-updater OTA는 설치본의 앱 버전을 겨냥해 나가므로(`--target-app-version`), 1.0.2 사용자에게 무언가를 보내려면 **1.0.2 코드 선이 살아 있어야 한다.** `main`은 이미 1.1.0을 향해 가 있을 수 있다.

- 버전 bump(`🔧 chore(release):`)와 스토어 제출은 이 가지에서 한다.
- 출시 시점 커밋에 `v<버전>` 태그를 붙인다. 되돌릴 손잡이이자 가지를 잃었을 때의 복원점이다.
- 그 버전에 나가는 모든 OTA는 이 가지에서 발행한다.
- GitHub 룰셋이 `release/**`의 삭제·강제 푸시를 막고, PR과 CI 통과를 요구한다.

### 합치는 방향

**방향마다 방법이 다르다. 바꿔 쓰면 릴리스 선이 오염된다.**

| 방향 | 방법 |
|---|---|
| `release/x.y.z` → `main` | **역머지.** 버전 bump와 핫픽스를 `main`이 받는다 |
| `main` → `release/x.y.z` | **cherry-pick만.** 필요한 커밋 하나씩. 절대 머지하지 않는다 |

`main`을 릴리스 가지에 머지하면, 그 버전에 넣기로 한 적 없는 기능이 딸려 들어오고 **다음 OTA로 사용자에게 나간다.** 스토어 심사를 통과한 것과 다른 코드가 나가는 길이 여기다.

### 역머지는 임시 가지로 한다

`main`은 "브랜치가 최신 상태일 것"(strict)을 요구한다. `release/1.0.2`를 PR의 head로 쓰면 GitHub이 **`main`을 릴리스 가지에 병합하라고 요구한다** — 위에서 금지한 바로 그 방향이다.

```bash
git switch -c chore/backmerge-1.0.2 origin/release/1.0.2
git merge origin/main        # 충돌은 여기서 푼다. 릴리스 가지는 그대로다
git push -u origin chore/backmerge-1.0.2   # 이 가지로 main에 PR
```

임시 가지는 병합되면 자동으로 지워지고, `release/1.0.2`는 그대로 남는다.

역머지가 `main`에 병합되면 **이어서 `main`을 `dev`에 머지한다**(`git switch dev && git merge origin/main && git push`). 빠뜨리면 다음 `dev` → `main` PR에서 버전 bump가 충돌한다.

---

## 5. 버전과 배포

이 앱은 서버가 없다. **릴리스가 곧 배포의 전부**이고, 경로를 잘못 고르면 수정이 사용자에게 아예 닿지 않는다([`POL-RELEASE-001`](policy/POL-RELEASE.md), [`ADR-0021`](decisions/ADR-0021-release-strategy.md)).

### 버전 올리는 기준

| 자리 | 올리는 때 |
|---|---|
| `1`.0.0 — major | 기능적으로 많은 것이 바뀐다 |
| 1.`1`.0 — minor | 기능은 같지만 큰 변화가 있다 |
| 1.0.`1` — patch | 사소한 네이티브 업데이트 |
| 1.0.0`+3` — OTA 발행 번호 | 그 버전에 OTA를 낼 때마다 +1 |

앞 세 자리는 `app.config.ts`의 `version`이고 **새 스토어 빌드가 필요하다.** 네 번째는 다르다 — `src/shared/config/version.ts`의 `OTA_RELEASE` 상수이고, 설정 화면에 `1.0.2+3`으로 보인다. 스토어 버전이 올라가면 0으로 되돌린다.

⚠️ **OTA 번호를 `version` 문자열에 넣지 않는다.** iOS `CFBundleShortVersionString`은 숫자와 점만 받고, hot-updater가 겨냥하는 `--target-app-version`도 그 값에서 나온다. `version`을 `1.0.2+3`으로 만들면 그 번들은 **1.0.2 설치본에 닿지 않는다.** 번호는 JS 상수로만 올린다 — 그래야 OTA로 배달된다.

### 릴리스 절차

스토어 제출마다 릴리스 가지를 하나 만든다. **가지는 `main`의 커밋 그대로 만들고, 버전 bump는 PR로 넣는다** — 룰셋이 `release/**`에 PR과 CI를 요구하므로, 직접 푸시한 bump 커밋은 검사를 건너뛴 채 배포 대상이 된다.

```bash
# 1. 가지를 main 지점에 그대로 연다 (새 커밋 없음)
git push origin origin/main:refs/heads/release/1.0.2

# 2. 버전 bump는 PR로
git switch -c chore/release-1.0.2 origin/release/1.0.2
#    app.config.ts version → 1.0.2,  src/shared/config/version.ts OTA_RELEASE → 0
git commit -am "🔧 chore(release): 앱 버전 1.0.2로 올림"
git push -u origin chore/release-1.0.2
gh pr create --base release/1.0.2      # CI 통과 후 병합
```

이후 GitHub Actions에서 릴리스 가지를 선택해 **EAS Submit**을 수동 실행한다. 같은 커밋의 CI와 대상 플랫폼의 production 빌드가 모두 성공하면 해당 ID로만 제출한다. Android는 `production`(기본)이면 Google 검토 뒤 공개될 수 있고 `alpha`는 콘솔에서 승격한다. iOS는 업로드 후 사람이 App Store Connect에서 심사를 요청한다. 빌드만 필요하면 **EAS Build**를 사용한다. 일부 제출만 실패하면 먼저 스토어 상태를 확인하고 같은 커밋·플랫폼의 누락된 ID만 `eas submit --id <build-id>`로 제출한다(`--latest` 금지). 심사 중 수정이 필요하면 수정도 릴리스 가지로 PR을 거쳐 넣고 다시 빌드한다.

**이번 릴리스 대상 플랫폼이 모두 동일한 최종 커밋으로 스토어에 공개된 뒤**, 그 커밋에 태그를 붙인다. 한 플랫폼의 심사 수정으로 릴리스 가지가 바뀌면 다른 대상 플랫폼도 최종 커밋으로 맞춘 뒤 태그한다. 현재 작업 가지가 아니라 원격 릴리스 가지를 명시해, 버전 bump PR의 head나 심사 반려 전 커밋을 잘못 태그하지 않는다.

```bash
git fetch origin release/1.0.2
git tag v1.0.2 origin/release/1.0.2
git push origin v1.0.2
```

태그 뒤에는 **배포를 완료 처리하기 전에** [4절의 임시 가지 방식](#역머지는-임시-가지로-한다)으로 릴리스 가지를 `main`에 역머지한다. `main` 직접 커밋·푸시는 브랜치 보호가 막으므로 반드시 PR을 거친다. **릴리스 완료 조건은 스토어 공개와 태그뿐 아니라 이 역머지 PR의 병합까지다.** 그래야 `app.config.ts`의 버전 bump와 심사 중 들어간 수정이 `main`에 남는다.

스토어 버전 안내 JSON은 GitHub Pages 배포 때 각 공개 스토어에서 자동으로 읽고, 6시간마다 다시 동기화한다([`RULE-OTA-010`](rules/release.md), [`ADR-0022`](decisions/ADR-0022-store-update-notice.md)). 공개 스토어에 올라오기 전에는 값이 바뀌지 않는다. Google Play 조회 형식이 바뀌거나 네트워크가 실패하면 기존 JSON을 유지한다.

### OTA 발행

| 채널 | 언제 | 어디서 | 방식 |
|---|---|---|---|
| `preview` | 사용자가 agent에 요청할 때 | 아무 가지(보통 `dev`) | agent가 수동 실행 |
| `production` | 사용자가 agent에 요청할 때 | **`release/<버전>`에서만** | agent가 수동 실행 |

`main`·`dev` 병합은 발행하지 않는다([`ADR-0028`](decisions/ADR-0028-dev-branch.md)). production OTA는 사용자가 배포를 요청하면 agent가 발행 워크플로를 실행한다. 워크플로는 번들을 만들기 전에 **같은 커밋으로 CI를 다시 돌린다.** 그래서 직접 푸시된 `dev` 커밋을 쏘더라도 CI를 통과한 커밋만 나간다.

`production`을 `main`에서 쏘려 하면 **워크플로도 로컬 `pnpm deploy:ota`도 거부한다** — 스토어에 올린 것과 다른 코드가 기존 설치본으로 나가는 것을 막는다.

발행 전에 **번들에 담아도 되는 변경인지** 확인한다 — 스키마를 파괴적으로 바꾸거나 새 블록 타입을 쓰는 번들은 OTA로 내보내지 않는다([`rules/release.md`](rules/release.md)의 RULE-OTA-007 ~ RULE-OTA-009). 기기는 중간 번들을 건너뛰고 최신 하나만 받으며, 되돌아갈 수 있는 곳은 한 칸뿐이다.

`OTA_RELEASE` 증가도 같은 방식이다 — 릴리스 가지로 PR을 열어 CI를 통과시킨 뒤 병합하고, 그 커밋을 발행한다. **발행되는 커밋은 예외 없이 CI를 통과한 커밋이다.** 발행 뒤 그 커밋에 태그를 붙인다: `v1.0.2+3`. 되돌릴 지점이자, D1을 열지 않고도 몇 번째 번들인지 아는 유일한 수단이다.

production 발행이 성공하면 그때 추가된 `OTA_RELEASE`와 핫픽스도 [임시 가지 방식](#역머지는-임시-가지로-한다)으로 다시 `main`에 역머지한다. **릴리스 가지에 새 PR이 병합될 때마다 역머지 의무가 다시 생기며, 해당 배포나 핫픽스는 역머지 PR이 병합되어야 끝난다.**

### 나가기 전에 통과해야 하는 것

- CI(타입체크·린트·테스트) — 브랜치 보호와 룰셋이 병합 단계에서 막는다.
- 배포 워크플로의 **자격증명 형식 검사** — 값이 있는지가 아니라 모양이 맞는지 본다. 틀리면 번들을 만들기 전에 멈춘다.
- `production` 채널이면 `release/**` 가지인지.

### 현재 OTA 지원 범위 (2026-10-09)

- **1.0.3+1과 1.0.4+1의 production OTA 발행이 성공했다.** 이전 R2 자격증명 오류는 해소 상태를 확인했다([`drift.md`](drift.md) B19). 발행 성공과 실제 기기 적용 검증은 구분한다.
- **스토어의 1.0.1은 `expo-updates` 바이너리다.** hot-updater는 네이티브 모듈이라 OTA로 배달할 수 없다 — **1.0.1 사용자는 어떤 OTA도 받지 못한다.** 그들에게 무언가를 보내려면 1.0.2 스토어 빌드를 내는 수밖에 없다([`CONTRACT-RELEASE`](contracts/CONTRACT-RELEASE.md)).
