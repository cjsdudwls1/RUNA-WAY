# 러너웨이 (RunAway)

- 공포 러닝 앱. 휘파람 부는 남자(추격자)가 사용자가 정한 페이스로 뒤에서 쫓아온다. 가끔 돌진한다
- 말 없음. 추격자 발소리, 숨, 휘파람, 웃음, 내 심장. 잡히면 붙잡힘 + 비명 + '잡았다~'
- 운동 종류: 일반런(거리, 페이스), 빌드업(시작·종료 페이스, 거리), 인터벌(페이스, 세트 거리, 세트 수, 회복)

## 상태

- 2026-10-05 개편. 동물 추격자, 동물별 소리·대사, 관제 음성 팩, 지도 삭제. 명세는 docs/prd/17-modes.md
- 2026-10-08 경주 모드 삭제. 공포 모드만. 첫 화면에서 바로 설정하고 출발
- 2026-10-09 디자인 E(호러 스포츠) 적용, 밀어서 출발, 점진적 과부하(잡힌 횟수 기록과 단계 올리기 제안)
- 2026-12-14 출시 정비. 추격자 v2(무작위 돌진, 매 사이클 근접, 따돌림·회피·아슬아슬), 도플러 거리로 반응 지연 단축, 길게 눌러 종료, 새 아이콘·OG·스토어 문구, 개인정보처리방침 갱신. 빌드는 node(web/build.mjs)
- 2026-10-21 추격자를 사람으로. 동물·괴물 소리 삭제, 휘파람·웃음 추가. 거리감 다시 맞춤(가까울수록 크고 또렷하게, 긴 잔향 삭제), 돌진
- 공포 소리: CC0 녹음(freesound, OpenGameArt) + 합성음. 검수표 docs/prd/18-horror-sounds.md

## 문서

| 파일 | 내용 |
|---|---|
| docs/prd/17-modes.md | 개편 명세. 공포 모드, 일반런/빌드업/인터벌, 규칙 |
| docs/prd/18-horror-sounds.md | 공포 모드 소리 목록과 검수표 |
| web/sounds/README.md | 녹음 규격과 지금 들어 있는 녹음 |
| docs/prd/03-prd.md | PRD 핵심 (v0.6) |
| docs/prd/05-appendix.md | PRD 부록. 지표, 안전, 법률, 소셜, 비용 등 상세 |
| docs/prd/06-tts-research.md | TTS 공급자 조사 |
| docs/prd/07-art-directions.md | 아트·프론트엔드 방향 초안 5종 |
| docs/prd/08-m0-findings.md | M0 시뮬 결과와 티어 재배치 제안 |
| docs/prd/09-feedback.md | 사용자 피드백 로그와 조치 |
| docs/prd/15-voice-pack.md | 신경망 음성 팩. TTS 선택, 굽기, ASR 역검증 |
| docs/prd/16-ios.md | 아이폰 대응. 무음 스위치, 나침반, 다크 지도 |
| docs/app/index.html | 웹 앱 (GitHub Pages용 사본) |
| sim/ | (이전 버전) 동물 추격 GPX 시뮬레이터. 보관 |
| core/ | (이전 버전) 동물 추격 Kotlin 코어. 보관. 웹은 GPS 거리 계산만 같은 규칙을 쓴다 |
| android/ | (이전 버전) 네이티브 앱 스캐폴드. 미빌드 |
| docs/prd/04-animal-data.md | (이전 버전) 추격자 동물 실측 데이터 |
| docs/prd/02-decisions.md | 결정 로그 |
| docs/prd/00-questionnaire.md | PRD 질문지 336개 |
| docs/prd/01-research.md | 경쟁사, 기술, 법률 리서치 |
| docs/prd/00-idea.md | 원본 아이디어 |
| docs/ideas/ | 이 레포의 이전 아이디어 보관 |

## 핵심 규칙

- 추격자 속도 = 설정 페이스. 지도 없음. 내 이동 거리 대 추격자 이동 거리
- 돌진: 60초마다 15초 1.6배로 따라붙고 나머지는 0.8배. 평균은 설정 페이스. 거리가 약 33~58m로 출렁인다
- 40m 뒤에서 출발. 평균은 설정 페이스, 사이클마다 무작위로 처졌다 돌진한다. 0m면 잡힘(+1회), 55m 뒤로. 주행은 계속
- 75m를 3초 넘게 벌리면 따돌림. 15초 뒤 30m에서 다시 찾아낸다. 돌진 중 1.15배로 4초 버티면 회피
- 3초 넘게 멈추거나 GPS가 약하면 추격자도 멈춘다. 멈추기 직전 다가온 거리도 되돌린다
- 인터벌 회복 중에는 추격자 없음
- 점진적 과부하: 같은 설정의 잡힌 횟수를 기록. 0회가 되면 페이스나 거리를 올리자고 제안

## 이전 버전

- 2026-09까지는 실측 동물 25종이 지도 위에서 추격하는 게임이었다. 문서 00~16, sim/, core/, android/에 남아 있다

## 주소

- 저장소: https://github.com/cjsdudwls1/RUNA-WAY (원래 `my-girlfriend-is-two`에서 이름 변경)
- 웹 앱: https://cjsdudwls1.github.io/RUNA-WAY/ (경로 대소문자 구분)
- 배포: `gh-pages` 브랜치 루트의 index.html = `docs/app/index.html` (`node web/build.mjs` 산출물). `web/deploy.sh "메시지"`
