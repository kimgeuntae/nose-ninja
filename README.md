# NOSE NINJA

버스 승객과 기사의 시선을 피해 코를 파는 1인칭 웹 게임입니다.

[GitHub Pages에서 플레이](https://kimgeuntae.github.io/nose-ninja/)

## 로컬 실행

Node.js 24와 pnpm을 사용합니다.

```bash
pnpm install
pnpm dev
```

터미널에 표시되는 주소를 PC 브라우저에서 엽니다. WebGL을 지원하는 브라우저가 필요합니다.

## 조작

- Space 또는 마우스 왼쪽 버튼을 누르고 있으면 코를 팝니다.
- 두 입력을 모두 놓으면 손을 내립니다.
- 마우스 오른쪽 버튼은 긴급 손 내리기입니다. 누르고 있던 입력을 모두 놓은 뒤 다시 시작할 수 있습니다.
- 승객이나 기사가 룸미러로 코 파는 모습을 보면 즉시 게임이 종료됩니다. 누적 코 파기 시간과 개인 최고 기록을 확인할 수 있습니다.

승객은 서서 탑승하고 빈 좌석이 있으면 앉습니다. 좌석이 가득 차면 서서 이동하며, 자리가 나면 앉습니다. 시간이 지나면 승객 수와 시선 빈도가 늘고 하차도 진행됩니다.

## 테스트와 GitHub Pages

```bash
pnpm test
pnpm build
pnpm preview
```

빌드하면 `dist/`와 GitHub Pages용 루트 `index.html`, `assets/`가 생성됩니다. 루트 배포 파일은 저장소에 함께 커밋합니다. 현재 Pages는 `main` 브랜치의 루트에서 제공하는 구성을 사용합니다. 새 저장소에 적용할 경우 Pages의 배포 소스로 해당 브랜치와 루트를 선택합니다.

개인 최고 기록은 브라우저 LocalStorage에 저장됩니다.
