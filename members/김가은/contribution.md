# 김가은 개인 기여 기록

- **프로젝트** 오느른 · 노년층 AI 아바타 기반 일정 관리 서비스
- **담당 역할** UX 리서치와 서비스 기획, 화면·브랜드 디자인, 개인 기능 프로토타입 구현과 QA
- **작업 브랜치** `integration`의 [분기 기준 커밋 `8f7c389`](https://github.com/soyun-h/senior-app/commit/8f7c389c8b93502f6276a99c12ae9c7d1b329316)에서 분기한 [`김가은/design-refinement`](https://github.com/soyun-h/senior-app/tree/%EA%B9%80%EA%B0%80%EC%9D%80/design-refinement)

## 1. 사용자 조사와 서비스 흐름 설계

**작업** PRD에 기능과 화면 간 이동 순서를 정리하고, 로그인·설정·캐릭터 선택을 포함한 주요 화면의 와이어프레임을 제작했다. 노년층 사용자에게 프로토타입을 직접 조작하도록 하고, 기능을 찾거나 누르는 과정에서 망설인 지점과 인터뷰 내용을 기록했다. 경로당 추가 인터뷰를 바탕으로 일정 관리에 집중하고 일기 작성·공유 흐름을 덜어내는 방향을 제안했다.

**결과** 팀이 화면 구조를 논의할 수 있도록 초기 와이어프레임과 사용성 테스트 자료를 저장소에 남겼다. 8주차 개인 시안에는 일정 확인, 알림·통화, 아바타 대화, 서비스 시작 화면을 정리했다.

**증빙** [와이어프레임 원본 업로드 `7d7feaf`](https://github.com/soyun-h/senior-app/commit/7d7feaf0930f9a58e484df0a458b2be894fe9a8a) · [개인 사용성 테스트 템플릿 `4747313`](https://github.com/soyun-h/senior-app/commit/47473132954e856ca9fec1bfe46374b5d43b386e) · [8주차 개인 디자인 시안 `b9113f2`](https://github.com/soyun-h/senior-app/commit/b9113f20aaef83017dc1782e2fbfe1bee507bb70)

## 2. 로고와 화면 디자인

**작업** 오느른 서비스명과 체크 표시를 결합한 로고의 색상, 비율, 조형을 다듬었다. 서비스 시작과 로그인, 홈, 일정, 일정 전화, 음성 대화 화면의 정보 배치와 버튼 위치를 설계했다. 개발 단계에서는 스크린샷과 이미지 에셋을 기준으로 구현 결과를 비교했다.

**결과** 화면별 디자인을 팀 저장소에 전달했다. 최종 시작·회원가입 원본 이미지는 앱 에셋으로 추가해 360×780 화면의 배치와 문구를 유지했다.

**증빙** [시작·로그인·홈·일정 시안 `b9113f2`](https://github.com/soyun-h/senior-app/commit/b9113f20aaef83017dc1782e2fbfe1bee507bb70) · [시작·회원가입 이미지와 화면 연결 `13b8179`](https://github.com/soyun-h/senior-app/commit/13b8179a6d2e9d1371887519f4286c7513e97584) · [현재 개인 디자인 자료](../../design/individual/김가은/)

## 3. 음성인식 프로토타입

**작업** 홈 화면에서 마이크로 받은 한국어 발화를 인식하고 아바타 응답을 재생하는 흐름을 HTML로 시험한 뒤 Expo로 옮겼다. 모바일 녹음과 재생, 개발 PC의 Whisper 음성 변환, Expo Go QR 실행 절차를 연결했다.

**결과** 팀 일정 앱과 같은 Expo SDK를 쓰는 독립 실행용 `expo-voice` 프로토타입과 실행 문서를 남겼다. 음성 변환은 개발 PC에서 처리하는 구성이며, 운영 환경에서의 배포와 발음·주변 소음에 따른 인식 편차 검증이 남아 있다.

**증빙** [웹 음성인식 구현 `f00f949`](https://github.com/soyun-h/senior-app/commit/f00f949b4a21f57fbd3c45fb408c9dd59fba17f1) · [Expo 음성인식 구현과 실행 가이드 `6dc41a8`](https://github.com/soyun-h/senior-app/commit/6dc41a8de9de1126ac5dd3f7a1a262a3a2c3fe91)

## 4. 사진 기록과 날짜별 달력

**작업** 사진 촬영, 미리보기·재촬영, 미션 선택, 기록 완료, 가족 공유를 웹 프로토타입에서 구현하고 Expo 버전으로 옮겼다. 별도로 달력에서 날짜를 선택해 해당 날짜의 사진을 보고, 오늘 날짜의 기록 카드를 통해 사진을 찍을 수 있도록 구현했다.

**결과** 사진 기록 앱과 달력 앱을 각각 실행해 볼 수 있는 Expo 프로토타입을 남겼다. 양쪽에서 날짜별 사진 저장 형식을 맞췄다. 독립 앱의 저장소를 사용하므로 통합 앱 하나에서 기록이 이어지는지는 추가 검증이 필요하다.

**증빙** [웹 사진 미션 인증 구현 `456a28b`](https://github.com/soyun-h/senior-app/commit/456a28b6c7366533e0068ecd1ba89d8ab2388b17) · [사진 기록 화면 최종 웹 시안 `b4efa45`](https://github.com/soyun-h/senior-app/commit/b4efa457a52e43af0caabc403b788ff7cbdb734f) · [Expo 사진 기록 구현 `669c0d9`](https://github.com/soyun-h/senior-app/commit/669c0d90b1001b938c4a3504d5f21f705acdec67) · [달력과 날짜별 사진 기록 구현 `96aec18`](https://github.com/soyun-h/senior-app/commit/96aec181c94220465359c178746da77d27c2788a)

## 5. 가입 온보딩 구현과 검수

**작업** `김가은/members`에서 서비스 시작 흐름을 독립 Expo 프로젝트로 만든 뒤, `integration`에서 분기한 `김가은/design-refinement`의 앱에 연결했다. 시작 로고를 2.8초 표시한 뒤 페이드로 회원가입 화면을 열고, 구글·카카오 로그인, 권한 요청 안내, 가족 연락처 저장, 캐릭터 5명 중 스와이프 선택, 아바타 준비와 완료 안내 순서로 구성했다. 친구 사진은 문한나의 캐릭터 에셋을 재사용했다.

**결과** 시작·회원가입·마무리 화면의 360×780 브라우저 캡처를 원본 이미지와 비교했다. 웹 미리보기와 자동화 검증에서 연락처 저장, 가운데에 놓인 캐릭터 저장, 완료 안내까지 확인했다. 두 소셜 버튼의 OAuth 요청 시작을 검증했으며, 실제 계정으로 가입하는 과정과 실제 운영 권한 요청, 메인 홈 연결은 후속 작업이다.

**증빙** [독립 Expo 서비스 시작 프로토타입 `570a4be`](https://github.com/soyun-h/senior-app/commit/570a4bec02593082fa479c1d9e3658928e86efe2) · [통합 앱에 온보딩을 연결한 커밋 `13b8179`](https://github.com/soyun-h/senior-app/commit/13b8179a6d2e9d1371887519f4286c7513e97584) · [온보딩 구현 파일](../../src/weather-schedule-app/src/features/account/오느론%20시작.tsx) · [실제 요청과 시행착오를 정리한 회고 `dc6be19`](https://github.com/soyun-h/senior-app/commit/dc6be1930b4c835724135a1188f053792af5eee1)

## PR·이슈 확인

개인 작업의 직접 증빙은 위 작성 커밋과 결과물 경로다. [팀 사용자 테스트 PR #1](https://github.com/soyun-h/senior-app/pull/1)은 팀 테스트 자료 참고 링크이며, 개인 템플릿의 업로드는 [본인 커밋 `4747313`](https://github.com/soyun-h/senior-app/commit/47473132954e856ca9fec1bfe46374b5d43b386e)에서 확인할 수 있다. 2026년 11월 29일 기준으로 해당 기여를 직접 제출한 개인 PR이나 연결 이슈는 확인되지 않았다.
