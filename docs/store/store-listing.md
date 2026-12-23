# 스토어 등록 정보 (Store Listing Draft)

> App Store Connect / Google Play Console에 입력할 메타데이터 초안입니다.
> 확정 후 각 콘솔에 복사해 사용하세요.

## 공통 기본 정보

| 항목 | 값 |
|---|---|
| 런처 표시명 (아이콘 라벨) | 씀씀 |
| 스토어 등록명 (제목) | 씀씀: 쉽게 쓰는 설교 노트 |
| 버전 | 1.0.0 |
| iOS Bundle ID | com.leejaejin.chlife |
| Android Package | com.leejaejin.chlife |
| 카테고리 | 라이프스타일 / 도서 (Reference) |
| 개인정보처리방침 URL | https://zzzryt.github.io/ch-notes/privacy-policy.html |
| 지원 이메일 | jinjinstar3@gmail.com |
| 가격 | 무료 |
| 광고 포함 | 아니오 |

---

## 한국어 (기본)

### 제목 (30자 이내)
씀씀: 쉽게 쓰는 설교 노트

### 부제 / 짧은 설명 (App Store 30자 / Play 80자)
- App Store 부제: `설교 노트 · 성경 · 찬송을 한 곳에`
- Play 짧은 설명: `설교를 들으며 바로 적고, 말씀을 자동으로 끼워 넣는 설교 노트 앱`

### 전체 설명
```
씀씀은 예배와 설교 시간에 누구나 쉽게 노트를 적을 수 있도록 만든 앱입니다.

■ 설교를 들으며 바로 기록
복잡한 기능 없이, 떠오르는 은혜를 그대로 적어 내려가세요.

■ 성경 구절 자동 삽입
"요한복음 3장 16절"처럼 구절을 입력하면 본문이 자동으로 인용 블록으로 들어갑니다. 인터넷 없이도 작동합니다.

■ 한 곳에 모으는 신앙 생활
설교 노트, 성경, 찬송, 묵상, 일정을 하나의 앱에서.

■ 큰 글씨와 편안한 화면
어르신도 부담 없이 사용할 수 있도록 디자인했습니다.

■ 내 데이터는 내 기기에
모든 노트는 기기에 저장되며 외부로 전송되지 않습니다. 필요하면 노트를 파일로 내보내 백업할 수 있습니다.

성경 본문은 Open Bible 한국어판(CC BY-SA 4.0)을 사용합니다.
```

### 키워드 (App Store, 쉼표구분 100자)
```
설교노트,성경,큐티,묵상,교회,찬송,예배,말씀,설교,노트,성경읽기,주보
```

### 프로모션 텍스트 (App Store 170자, 선택)
```
설교를 들으며 바로 적고, 말씀은 자동으로. 큰 글씨로 어르신도 편하게 쓰는 설교 노트.
```

---

## English (선택 / 글로벌)

### Title
씀씀 — Simple Sermon Notes

### Subtitle / Short description
`Sermon notes, Bible & hymns in one place`

### Full description
```
씀씀 (Sseum-Sseum) is a simple note app for worship and sermons.

■ Write while you listen
No clutter—just capture what speaks to you.

■ Auto-insert Bible verses
Type a reference like "John 3:16" and the verse is inserted as a quote block. Works fully offline.

■ Your faith life in one place
Sermon notes, Bible, hymns, devotionals, and schedule together.

■ Large, comfortable text
Designed to be easy for everyone, including older users.

■ Your data stays on your device
All notes are stored locally and never sent anywhere. Export to a file anytime to back up.

Bible text from the Open Bible Korean edition (CC BY-SA 4.0).
```

---

## 스크린샷 규격 체크리스트

### App Store (필수)
- [ ] 6.7" iPhone (1290 × 2796) — **필수**, 최소 1장 (최대 10장)
- [ ] 6.5" / 6.9" 대응 (자동 스케일 가능하나 별도 권장)
- [ ] 12.9" iPad (2048 × 2732) — `supportsTablet: true`이므로 **필수**
- 권장 장면: 노트 작성 화면, 성경 자동삽입, 성경 보기, 노트 목록

### Google Play (필수)
- [ ] 폰 스크린샷 최소 2장 (16:9 또는 9:16, 1080px 이상)
- [ ] 앱 아이콘 512 × 512 (PNG, 32비트)
- [ ] 피처 그래픽 1024 × 500 (필수)
- [ ] 태블릿 스크린샷 (선택, 권장)

---

## 콘텐츠 등급 / 데이터 안전

> 1.0.3부터 Firebase Analytics(GA4)를 넣어 아래로 바뀌었다(ADR-0029). 광고 ID(IDFA·AAID)는 쓰지 않는다.

### Google Play — Data Safety 양식 (1.0.3, 2026-09-27 갱신)
- 데이터 수집: **예** — Firebase Analytics 자동 수집 이벤트만(ADR-0029)
  - 대략적인 위치 · 앱 상호작용 · 기기 또는 기타 ID — 수집됨, 공유 안 됨, 일시적 처리 아님, 필수, 목적 = 애널리틱스
- 데이터 공유: **없음**
- 보안: 전송 중 암호화 **예**
- 계정 생성: 허용하지 않음
- 데이터 삭제 요청: 미응답(선택 항목). 노트는 앱 삭제 시 전체 삭제
- 광고 ID 선언: **사용 안 함** (Android `AD_ID` 권한을 `blockedPermissions`로 제거)

### App Store — App Privacy (1.0.3, 2026-09-27 갱신)
- "데이터 수집함" — 사용자와 연결되지 않은 데이터
  - 사용 데이터 > 제품 상호작용 · 식별자 > 기기 ID · 위치 > 대략적인 위치 — 목적 = 분석
- 추적(App Tracking) 사용 안 함

### 마이크 · 설교 녹음 (녹음이 들어간 네이티브 빌드 제출 때 적용)
- 데이터 안전/App Privacy의 "오디오" 항목은 **수집 안 함** — 녹음은 기기에만 저장되고 전송되지 않는다(POL-PRIVACY-001). 수집·공유 신고 대상이 아니다.
- iOS 마이크 권한 문구(`app.config.ts`): "설교를 녹음해 노트와 함께 다시 들을 수 있도록 마이크를 사용합니다. 녹음은 이 기기에만 저장됩니다."
- iOS 백그라운드 모드 `audio` — 심사 메모: 사용자가 시작한 설교 녹음이 화면 잠금 중에도 이어지기 위해서만 쓴다.
- Play Console "포그라운드 서비스 권한" 선언: `FOREGROUND_SERVICE_MICROPHONE` — 사용자가 시작한 설교 녹음. 시연 영상이 필요하다. 미디어 재생 권한은 `blockedPermissions`로 뺐다.

### 콘텐츠 등급 설문
- 폭력/성적 콘텐츠/도박 없음 → 전체 이용가 / 4+ 예상
