# Reels Pipeline - Claude Code Plugin

Instagram Reels 콘텐츠를 기획부터 영상 생성까지 자동화하는 Claude Code 플러그인입니다.

## 파이프라인 6단계

```
1. plan-content      → 콘텐츠 브리프 생성 (Gemini)
2. create-character  → 캐릭터 레퍼런스 시트 - 정면/측면/풀샷 (Gemini Image)
3. create-background → 배경 이미지 생성 (Gemini Image)
4. write-script      → 릴스 대본 생성 (Gemini)
5. generate-image    → 장면별 이미지 생성 (Gemini Image)
6. generate-video    → 영상 클립 생성 (Google Veo 3.1)
```

### 순서가 중요합니다

- 캐릭터 & 배경은 **대본 작성 전에** 먼저 생성
- 대본 작성 시 캐릭터/배경 정보가 자동 반영됨
- 이미지 생성 시 캐릭터 레퍼런스 사진이 자동 참조됨
- 영상 생성 시 장면 이미지가 시작 프레임으로 사용됨

## 사용 기술

| 기술 | 용도 | 모델 |
|------|------|------|
| Google Gemini | 텍스트 생성 (브리프, 대본) | `gemini-2.5-flash` |
| Google Gemini | 이미지 생성 | `gemini-3.1-flash-image-preview` |
| Google Veo | 영상 생성 | `veo-3.1-generate-preview` |
| Claude Code | Agent & Skill 오케스트레이션 | - |

## 설치

### 1. 저장소 클론

```bash
git clone https://github.com/raondaon-kim/claude-reels-pipeline.git
cd claude-reels-pipeline
```

### 2. 의존성 설치

```bash
npm install
```

### 3. 환경변수 설정

프로젝트 루트 (플러그인을 사용할 디렉토리)에 `.env` 파일 생성:

```env
GOOGLE_API_KEY=your_google_api_key_here
```

Google AI Studio (https://aistudio.google.com/apikey)에서 API 키를 발급받으세요.

### 4. Claude Code에 플러그인 등록

Claude Code 설정에서 마켓플레이스 등록 후 플러그인을 활성화합니다.

## 프로젝트 구조

```
reels-pipeline/
├── .claude-plugin/
│   ├── plugin.json          # 플러그인 메타데이터
│   └── marketplace.json     # 마켓플레이스 등록 정보
├── agents/                  # AI 에이전트 정의
│   ├── content-planner.md   # 메인 기획 에이전트 (6개 스킬 연결)
│   ├── script-writer.md     # 대본 전문 에이전트
│   ├── image-creator.md     # 이미지 전문 에이전트
│   └── video-creator.md     # 영상 전문 에이전트
├── skills/                  # 스킬 정의
│   ├── plan-content/SKILL.md
│   ├── create-character/SKILL.md
│   ├── create-background/SKILL.md
│   ├── write-script/SKILL.md
│   ├── generate-image/SKILL.md
│   └── generate-video/SKILL.md
├── scripts/                 # 실행 스크립트
│   ├── config.js            # 환경변수 로딩
│   ├── utils.js             # 유틸리티 함수
│   ├── plan-content.js
│   ├── create-character.js
│   ├── create-background.js
│   ├── write-script.js
│   ├── generate-image.js
│   └── generate-video.js
├── hooks/hooks.json         # 세션 시작 시 npm install 자동 실행
├── package.json
└── settings.json            # 기본 에이전트: content-planner
```

### 출력 구조

```
output/reels/{project-name}/
├── content-brief.json       # 콘텐츠 브리프
├── character/
│   ├── character_front.png  # 정면 (기준 이미지)
│   ├── character_side.png   # 측면 (정면 기반 파생)
│   ├── character_full.png   # 풀샷 (정면 기반 파생)
│   └── character.json
├── backgrounds/
│   ├── bg_bg_1.png ~ bg_bg_N.png
│   └── backgrounds.json
├── script.json              # 릴스 대본
├── images/
│   ├── scene_000.png ~ scene_NNN.png
│   └── manifest.json
└── videos/
    ├── clip_000.mp4 ~ clip_NNN.mp4
    └── manifest.json
```

## Agent & Skill

### Agent (에이전트)

전체 워크플로우를 관리하는 AI. 사용자와 대화하며 판단을 내립니다.

| Agent | 역할 | 연결 Skill |
|-------|------|-----------|
| `content-planner` | 메인 기획 (전체 파이프라인 관리) | 6개 전체 |
| `script-writer` | 대본 작성 전문 | write-script |
| `image-creator` | 이미지 생성 전문 | create-character, create-background, generate-image |
| `video-creator` | 영상 생성 전문 | generate-video |

### Skill (스킬)

단일 작업을 수행하는 실행 단위. `/스킬이름`으로 호출 가능.

| Skill | 역할 |
|-------|------|
| `plan-content` | 니치/타겟/트렌드 기반 콘텐츠 브리프 생성 |
| `create-character` | 캐릭터 정면/측면/풀샷 레퍼런스 시트 생성 |
| `create-background` | 장면별 배경 이미지 생성 |
| `write-script` | 릴스 대본 생성 (훅/본문/CTA/캡션) |
| `generate-image` | 장면별 9:16 이미지 생성 |
| `generate-video` | Veo 3.1로 영상 클립 생성 |

## 사용 예시

### 실사 스타일 (여행 콘텐츠)

```bash
# 1. 콘텐츠 기획
node scripts/plan-content.js --niche "제주도 여행" --audience "20대 여성" --project "jeju-trip"

# 2. 캐릭터 생성
node scripts/create-character.js \
  --description "20대 초반 한국인 여성, 긴 검정 생머리, 노란 원피스, 은은한 미소" \
  --project "jeju-trip" --style natural

# 3. 배경 생성
node scripts/create-background.js --project "jeju-trip" --input backgrounds.json

# 4. 대본 생성 (캐릭터/배경 자동 반영)
node scripts/write-script.js --input ./output/reels/jeju-trip/content-brief.json --idea-id 2

# 5. 이미지 생성 (캐릭터 레퍼런스 자동 참조)
node scripts/generate-image.js --input ./output/reels/jeju-trip/script.json --style bright

# 6. 영상 생성 (장면 이미지가 시작 프레임)
node scripts/generate-video.js --input ./output/reels/jeju-trip/script.json --scenes "0,1,2,3"
```

### 픽사풍 애니메이션 스타일

```bash
node scripts/create-character.js \
  --description "Pixar-style 3D animated donkey, Superman suit, golden G emblem on chest, red cape, big expressive eyes" \
  --project "donkey-gym" --style studio
```

## 캐릭터 일관성

캐릭터 생성 시 **정면을 먼저 생성**하고, 정면 이미지를 레퍼런스로 첨부하여 측면/풀샷을 파생합니다.

```
정면 생성 (독립) → 정면 이미지를 API에 첨부 → 측면 생성 → 풀샷 생성
```

이미지/영상 생성 시에도 캐릭터 레퍼런스 3장이 자동으로 API에 첨부되어 동일 인물을 유지합니다.

## Veo 3.1 주의사항

| 항목 | 내용 |
|------|------|
| 영상 길이 | 8초 고정 (`durationSeconds` 미지원) |
| 사람 생성 | `personGeneration: 'allow_adult'` 필요 |
| `enhancePrompt` | 미지원 (제거 필요) |
| image + referenceImages | 동시 사용 불가 |
| 시작 프레임 | 장면 이미지를 `image`로 전달하면 image-to-video |

## 라이선스

MIT
