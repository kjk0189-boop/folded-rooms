# 공개 배포

[위키 목차](index.md) · [검증 기록](verification.md)

- 게임 코드와 위키는 Studio KWONYC 계정의 공개 저장소에 있다. [folded-rooms](https://github.com/kjk0189-boop/folded-rooms)
- 게임은 GitHub Pages 프로젝트 경로로 제공한다. [겹겹의 방](https://kjk0189-boop.github.io/folded-rooms/)
- Studio KWONYC의 홈과 작업 목록에 게임 카드가 공개되어 있다. 카드의 플레이 버튼은 같은 GitHub Pages 주소를 연다. [Studio KWONYC 게임 카드](https://studiokwonyc.com/work/#folded-rooms)

## GitHub Pages 갱신

게임 파일은 `public/`에 두고 HTML과 모듈에서 상대 주소를 사용한다. 개발 시에는 `npm run dev`로 실행하고 `npm test`로 스테이지, 이동 규칙, 별 기준을 검증한다.

`main`을 갱신하면 GitHub Actions가 검증을 거쳐 `public/`을 Pages에 배포한다. Actions 실행 결과와 공개 주소에서 실제 플레이를 확인한 뒤 검증 기록에 남긴다. 오프라인으로 제공하는 파일을 변경할 때는 서비스 워커의 캐시 버전과 파일 목록을 함께 갱신한다.

Studio 홈페이지의 소개 카드 변경은 홈페이지 저장소와 기존 Oracle VM 배포 절차를 따른다. [홈페이지 배포 안내](https://github.com/kjk0189-boop/Studio_KwonyC/blob/main/wiki/deployment.md)
