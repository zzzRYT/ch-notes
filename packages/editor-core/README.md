# @ch-life/editor-core

에디터 순수 로직을 이식하기 위한 Phase 1 스캐폴드다. 현재 공개 API는
스모크 검사에 쓰는 `EDITOR_CORE_VERSION`뿐이며 앱은 이 패키지를 사용하지 않는다.

## 검증

`packages/`에서 Node 22 이상, pnpm 10.15.0으로 실행한다.

```sh
pnpm install --frozen-lockfile
pnpm -F @ch-life/editor-core build
pnpm -F @ch-life/editor-core typecheck
pnpm -F @ch-life/editor-core test
```

빌드는 `dist/index.js`(ESM), `dist/index.cjs`(CJS), 타입 선언을 만든다.
`exports`는 import에 `.d.ts`, require에 `.d.cts` 타입 선언을 연결한다.
스모크 테스트는 빌드 후 실행한다. 생성된 패키지를 Node의 import·require로
불러오고 Node16 방식의 ESM·CJS 소비자 타입 검사를 수행한다.

## 앱과의 경계

워크스페이스와 잠금 파일은 `packages/` 안에 둔다. 앱은 기존대로
`apps/ch-life/`에서 `pnpm install --frozen-lockfile`로 독립 설치한다.
앱의 Metro·CI·EAS Build·OTA에는 패키지 설치나 빌드가 필요 없다.

RN·Expo·성경 데이터 의존성은 넣지 않는다. 패키지는 `private: true`이며,
라이선스와 배포처는 버저닝·배포 단계에서 결정한다.
