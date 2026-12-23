# ADR-0031 · 작성일 정렬을 기본으로 두고 설교자와 수정일로도 찾는다

```yaml
id: ADR-0031
status: accepted
supersedes: ADR-0008
statement: 작성일 최신순을 기본으로 유지하고 수정일 최신순과 설교자 필터를 목록·검색에 함께 적용한다. 날짜 그룹과 시각도 같은 기준을 쓴다.
confidence: 기록됨
source:
  - apps/ch-life/src/entities/note/api/sqlite-note-repo.ts (listRows · preacherGroups)
  - apps/ch-life/src/features/note/search/model/useNoteSearch.ts
```

작성한 순서를 기억하는 사람은 기존 목록을 그대로 쓸 수 있다. 오래된 노트를 다시 손본 사람은 수정일로 바꾸고, 설교자만 기억하는 사람은 이름별 편수를 보고 좁힐 수 있다.

화면에 있는 200건에서 고르면 그보다 오래된 노트를 놓친다. 저장소에서 이름별로 묶은 원문 표기를 조건으로 쓰고 정렬한 뒤 개수를 제한한다. 이름의 공백 차이를 합치기 위해 기존 데이터를 고칠 필요가 없다. 수정일은 기존 `updated_at`을 그대로 써서 자동저장도 반영한다. 별도 인덱스가 없어 수정일 정렬에는 추가 정렬 비용이 든다.

태블릿의 편집 상태는 표시 결과와 분리한다. 필터를 바꿀 때마다 다른 노트를 자동으로 열면 대기 중인 자동저장이 취소될 수 있다.
