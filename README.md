# 오느른

오느른은 어르신이 오늘의 일정과 복약 시간을 확인하고, 아바타의 안내를 받아 일상을 관리하는 서비스입니다.

- [웹 시연](https://soyun-h.github.io/senior-app/) · [개인정보 처리방침](https://soyun-h.github.io/senior-app/privacy.html) · [계정 삭제 안내](https://soyun-h.github.io/senior-app/delete-account.html)
- [통합 앱 코드](src/weather-schedule-app/) · [Android 네이티브 프로젝트](src/weather-schedule-app/capacitor-android/) · Google Play 패키지 `com.oneureun.app`

## 주요 기능

- 아바타가 안내하는 오늘의 일정과 날씨
- 일정 등록·수정, 반복 일정, 완료 기록
- Android 일반 알람과 대본 기반 영상통화형 알람
- 사진으로 일정 완료 기록, 기존 메시지 앱을 통한 보호자 공유
- Google·카카오 로그인과 계정별 데이터 관리

Android 알람, 네이티브 카메라, 음성 인식·합성은 설치형 앱에서 확인할 수 있습니다. 웹 시연에서 확인 가능한 범위는 [Android 개발 및 실행](docs/ANDROID_DEVELOPMENT.md)을 참고하세요.

## 팀원별 자료

| 팀원 | 디자인 | 와이어프레임 | 회고 및 기여 기록 |
| --- | --- | --- | --- |
| 김가은 | [개인 디자인](design/individual/김가은/) | [와이어프레임](wireframes/김가은/) | [회고](members/김가은/README.md) · [기여](members/김가은/contribution.md) |
| 문한나 | [개인 디자인](design/individual/문한나/) | [와이어프레임](wireframes/문한나/) | [회고](members/문한나/README.md) · [기여](members/문한나/contribution.md) |
| 허소윤 | [개인 디자인](design/individual/허소윤/) | [와이어프레임](wireframes/허소윤/) | [회고](members/허소윤/README.md) · [기여](members/허소윤/contribution.md) |

[팀 디자인](design/team/) · [제품 요구사항(PRD)](docs/PRD.md) · [6주차 사용자 테스트 자료](docs/user-tests/week-6/)

## 개발·배포 문서

- [Android 실행과 로컬 테스트](docs/ANDROID_DEVELOPMENT.md)
- [현재 운영 설정과 출시 절차](docs/RELEASE_GUIDE.md) · [OAuth 설정](docs/AUTH_SETUP.md) · [Supabase 설정](docs/SUPABASE_SETUP.md)
- [개발 인계 기록](docs/HANDOFF.md) · [통합 검증 기록](docs/INTEGRATION_TEST_REPORT.md) · [네이티브 검증 기록](docs/NATIVE_TEST_REPORT.md)

루트의 웹 프로토타입은 팀의 초기 개발 자료입니다. 로컬에서 `node serve.mjs`로 실행할 수 있으며, 공개 웹 시연은 통합 앱의 Pages 빌드를 사용합니다.
