# 문한나 기여 기록

## 담당 역할

어르신용 AI 아바타 복약·일정 알람 앱에서 **캐릭터 5명(나비·서윤·지은·준호·도윤)**의 이미지(자세·표정), 대사와 음성, AI 대화 설정을 맡았고, 설정 화면 디자인과 앱 포스터·로고 마무리를 맡았다.
홈 화면에서 시간·날씨·일정에 맞춰 캐릭터 자세와 대사·음성이 바뀌는 부분을 만들었다.
날씨·서버·일정·계정 코드(허소윤 담당)는 수정하지 않고 값만 읽어서 썼다.

- 작업 브랜치: `문한나/members` → `문한나/design-refinement`
- 주요 파일: `src/weather-schedule-app/src/features/avatar/`, `src/weather-schedule-app/src/features/settings/`(설정 화면), `src/weather-schedule-app/src/components/home/`(캐릭터 표시), `src/weather-schedule-app/assets/characters/`, `src/weather-schedule-app/assets/voices/`
- 자세한 구조: [캐릭터 시스템 리포트](Expo%20README.md)

## 작업 내용과 증빙

### 1. 기획·디자인 자료 (4~10주차)
| 날짜 | 작업 | 커밋 |
| --- | --- | --- |
| 10/02 | 와이어프레임·디자인 이미지 업로드 | [`569bac4`](https://github.com/soyun-h/senior-app/commit/569bac4) |
| 10/07 | 5주차 회고와 프로젝트 스펙 정리 | [`eab6638`](https://github.com/soyun-h/senior-app/commit/eab6638) |
| 10/13, 10/20 | 디자인 자료·화면 PDF 업로드 | [`e92fd39`](https://github.com/soyun-h/senior-app/commit/e92fd39), [`9ba9a48`](https://github.com/soyun-h/senior-app/commit/9ba9a48) |
| 10/07~11/19 | 주차별 개인 회고 작성 | [`933b14f`](https://github.com/soyun-h/senior-app/commit/933b14f), [`c4cf6eb`](https://github.com/soyun-h/senior-app/commit/c4cf6eb), [`a1ee342`](https://github.com/soyun-h/senior-app/commit/a1ee342), [`771307b`](https://github.com/soyun-h/senior-app/commit/771307b), [`f48272e`](https://github.com/soyun-h/senior-app/commit/f48272e) |

### 2. 캐릭터 이미지와 입 모양 (11주차)
| 날짜 | 작업 | 커밋 |
| --- | --- | --- |
| 11/18 | 남은 캐릭터 입 모양·격려 이미지 추가 | [`9e18683`](https://github.com/soyun-h/senior-app/commit/9e18683) |
| 11/19 | 나비 '아'·'이'·'오' 입 모양 반영, 5명 입 모양 에셋 지원 | [`9feab1c`](https://github.com/soyun-h/senior-app/commit/9feab1c), [`ec28dff`](https://github.com/soyun-h/senior-app/commit/ec28dff), [`fb61933`](https://github.com/soyun-h/senior-app/commit/fb61933) |
| 11/19 | 입 모양 잔상 제거, 도윤 잘린 어깨 보완 | [`0066d52`](https://github.com/soyun-h/senior-app/commit/0066d52), [`f701472`](https://github.com/soyun-h/senior-app/commit/f701472) |
| 11/22 | 보완된 자세 이미지 반영, 입 모양 이미지 제거(고정 이미지로 결정) | [`e7914f0`](https://github.com/soyun-h/senior-app/commit/e7914f0) |

### 3. 홈 화면 캐릭터 대사·자세·음성 연동 (12주차)
| 날짜 | 작업 | 커밋 |
| --- | --- | --- |
| 11/19 | 홈 캐릭터 선택과 자세 미리보기 연결 | [`f9c9a0a`](https://github.com/soyun-h/senior-app/commit/f9c9a0a) |
| 11/19 | 상황별(인사·밤·일정·비·눈·번개) 대사 35줄·자세·음성 35개 연동 | [`dfec666`](https://github.com/soyun-h/senior-app/commit/dfec666) |
| 11/19 | 날씨 데모에서 캐릭터 5명 순환, 자세 여백·음성 동기화 개선 | [`4de401d`](https://github.com/soyun-h/senior-app/commit/4de401d), [`3a6f86d`](https://github.com/soyun-h/senior-app/commit/3a6f86d) |
| 11/19 | 입 모양 전환 조정과 캐릭터 레이아웃·날씨 안내 배치 개선 | [`cac3987`](https://github.com/soyun-h/senior-app/commit/cac3987), [`af34c90`](https://github.com/soyun-h/senior-app/commit/af34c90), [`c8ff8f4`](https://github.com/soyun-h/senior-app/commit/c8ff8f4), [`517cea7`](https://github.com/soyun-h/senior-app/commit/517cea7), [`9e7fb4d`](https://github.com/soyun-h/senior-app/commit/9e7fb4d), [`faffe5a`](https://github.com/soyun-h/senior-app/commit/faffe5a) |
| 11/23 | 캐릭터 제스처와 대사 출력 정리, 공용 날씨 안내·내비게이션 반영 | [`ac9aeec`](https://github.com/soyun-h/senior-app/commit/ac9aeec) |
| 11/24 | 동작 줄이기 설정 확인과 실제 일정 연결 테스트 추가 | [`0b57d94`](https://github.com/soyun-h/senior-app/commit/0b57d94) |
| 11/25 | 캐릭터를 움직임 없는 고정 이미지로 표시, 변경 과정·결정 문서화, 안 쓰는 영상 코드 정리 | [`78d2570`](https://github.com/soyun-h/senior-app/commit/78d2570), [`4754e9e`](https://github.com/soyun-h/senior-app/commit/4754e9e), [`63a8e60`](https://github.com/soyun-h/senior-app/commit/63a8e60) |

### 4. 캐릭터 성격 유지와 AI 대화 가이드 (13주차)
| 날짜 | 작업 | 커밋 |
| --- | --- | --- |
| 11/28 | 캐릭터 5개 설정 카드&대화 가이드: 캐릭터별 말투·자주 쓰는 말·피할 말·예시 대사, 공통 규칙 7개 영역, 사용자 기억 요약(최대 10줄), 테스트 대본 30개 | [`a68d4b1`](https://github.com/soyun-h/senior-app/commit/a68d4b1) |

### 5. 표정·이벤트 이미지 (13주차)
| 날짜 | 작업 | 커밋 |
| --- | --- | --- |
| 11/28 | 속상한 표정(worry) 이미지 5장, 배경 윤곽선, 배경 없는 PNG, 가장자리 수정 | [`6ef56c0`](https://github.com/soyun-h/senior-app/commit/6ef56c0), [`6d3a110`](https://github.com/soyun-h/senior-app/commit/6d3a110), [`a1ac886`](https://github.com/soyun-h/senior-app/commit/a1ac886), [`28c36d1`](https://github.com/soyun-h/senior-app/commit/28c36d1) |
| 11/29 | 생일 축하 이미지 5장(케이크·생일모자)과 캐릭터별 축하 대사 | [`e1c2340`](https://github.com/soyun-h/senior-app/commit/e1c2340) |
| 11/29 | 설날·추석용 한복 이미지 5장, 크기 맞춤과 소매 잘림 수정 | [`5b18009`](https://github.com/soyun-h/senior-app/commit/5b18009), [`5d26629`](https://github.com/soyun-h/senior-app/commit/5d26629), [`df1fa38`](https://github.com/soyun-h/senior-app/commit/df1fa38) |

### 6. 생일·명절 홈 이벤트 (13주차)
| 날짜 | 작업 | 커밋 |
| --- | --- | --- |
| 11/29 | 날씨·인사 대사가 끝나면 생일·설날·추석 인사와 이벤트 이미지를 6초 보여 주고 기본 이미지로 돌아가는 기능(하루 한 번), 2027~2030 명절 날짜, 테스트 | [`f3d34bb`](https://github.com/soyun-h/senior-app/commit/f3d34bb) |
| 11/29 | 생년월일 저장과 생일 이벤트 연결: 프로필 생년월일 칸(DB 마이그레이션, 미래 날짜 차단), 처음 프로필 입력·설정 화면의 년/월/일 입력과 안내 문구, 홈 화면에 생일 전달, 테스트 | [`99fd626`](https://github.com/soyun-h/senior-app/commit/99fd626) |

### 7. 설정 화면 디자인 (13주차)
피그마 12주차 '설정' 디자인으로 설정 화면을 다시 만들었다. 기존 기능(사진 인증 기록, 알람 설정, 동기화, 개인정보 처리방침, 회원 탈퇴 등)은 지우지 않고 같은 모양으로 이어 붙였다.

| 날짜 | 작업 | 커밋 |
| --- | --- | --- |
| 11/30 | 설정 메뉴·회원정보(이름·부를 이름·생년월일 휠)·캐릭터 고르기·가족정보·문의사항 화면을 피그마 디자인으로, 기존 기능 유지 | [`9487550`](https://github.com/soyun-h/senior-app/commit/9487550) |
| 11/30 | 설정 메뉴의 '말벗' 버튼을 '캐릭터' 메뉴로 합침, 화면 글자 '말벗'·'아바타'를 '캐릭터'로 통일 | [`0f52f10`](https://github.com/soyun-h/senior-app/commit/0f52f10), [`2ce359e`](https://github.com/soyun-h/senior-app/commit/2ce359e) |
| 11/30 | 캐릭터 고르기 카드 크기(3열)와 안내 문구 수정 | [`d454dda`](https://github.com/soyun-h/senior-app/commit/d454dda) |
| 11/30 | 보기·듣기 설정 추가: 글자 크기(보통·크게·아주 크게), 캐릭터 목소리 빠르기·크기, 목소리 미리 듣기. 휴대폰에만 저장하고 홈 대사창·녹음 대사에 바로 적용 | [`a64e7b5`](https://github.com/soyun-h/senior-app/commit/a64e7b5) |
| 12/01 | 대화 기억 설정 화면: 피그마 12주차에 '대화기억1~4'(켜짐·끄기 확인·꺼짐·확인 실패) 디자인을 이용약관 화면 그리드와 스타일에 맞춰 추가하고, 같은 디자인으로 앱 설정 메뉴에 연결. 동의 상태 다섯 가지는 허소윤 님 대화 기억 모듈과 같게 맞췄고, 기능 연결 전에는 '준비 중'으로 표시 | [`e52d262`](https://github.com/soyun-h/senior-app/commit/e52d262) |
| 12/01 | 생년월일 DB를 김가은 님 마이그레이션 하나로 정리: 중복 DB 파일 삭제, 생년월일을 프로필에 바로 저장 | [`09bd166`](https://github.com/soyun-h/senior-app/commit/09bd166) |

### 8. 포스터·로고 마무리
| 작업 | 증빙 |
| --- | --- |
| 앱 홍보 포스터 최종 디자인 마무리 | 최종 포스터 파일(추가 예정) |
| 앱 로고 최종 디자인 마무리 | 최종 로고 파일(추가 예정) |

통합 PR: [#4 문한나: 개인 회고·기여 기록 + 캐릭터 작업](https://github.com/soyun-h/senior-app/pull/4) (`문한나/design-refinement` → `integration`)

통합 PR: [#7 김가은 님 디자인 보강(#5)을 integration에 맞춰 병합](https://github.com/soyun-h/senior-app/pull/7) — 겹친 6개 파일을 문한나 브랜치에서 맞춰 병합

전체 커밋 목록: [문한나/design-refinement 커밋 기록](https://github.com/soyun-h/senior-app/commits/%EB%AC%B8%ED%95%9C%EB%82%98/design-refinement)

## 최종 결과

- 캐릭터 5명 × 자세 이미지(기본·인사·OK·응원·프로필)와 표정·이벤트 이미지(속상함·생일·한복)를 배경 없이 윤곽선으로 잘라 홈 화면에 표시한다.
- 시간·날씨·일정 상황 7가지에 맞춰 캐릭터별 대사 35줄과 녹음 음성 35개가 자세와 함께 바뀐다. 대사가 끝나면 기본 자세로 돌아간다.
- 캐릭터별 설정 카드와 공통 대화 규칙을 AI 대화 프롬프트에 넣어, 모델을 따로 학습시키지 않고도 5명의 말투와 성격이 유지되도록 했다. 테스트 대본 30개로 확인할 수 있다.
- 생일·설날·추석에는 첫 대사 뒤에 이벤트 인사와 이미지(케이크·한복)가 잠깐 나온다. 생일은 어르신이 입력한 생년월일의 월·일로 판단한다.
- 설정 화면은 피그마 디자인(회원정보·캐릭터·보기·듣기·대화 기억·가족정보·문의사항)으로 정리했고, 어르신이 글자 크기와 캐릭터 목소리 빠르기·크기를 직접 고를 수 있다.
- 앱 포스터와 로고의 최종 디자인을 마무리했다.
- 웹(브라우저)에서도 시연할 수 있게, 사진 인증은 갤러리에서 고르기(1MB 이하로 줄여 서버 저장), 알람은 화면을 열어 둔 동안 정각에 캐릭터 영상통화 화면, 가족 공유는 공유하기 창으로 연결했다. Android 앱은 기존 기능을 그대로 쓴다 (`src/features/web/webDevice.ts`).

## 남은 일

- 생년월일 DB(김가은 님 마이그레이션 `202611300001_profile_birth_date.sql`)를 실제 서버(Supabase)에 적용
- 대화 기억 화면을 허소윤 님 동의·철회 기능과 연결 (그 작업이 integration에 들어온 뒤)
- 이벤트 대사 녹음, 계절별 옷 이미지, 속상함 자세 대사 연결
- 글자 크기 설정을 일정·달력 화면에도 적용, 알람 소리·진동 방식 설정 (통합 때 담당자와 협의)
