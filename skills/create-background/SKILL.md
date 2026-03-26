---
name: create-background
description: 릴스 장면별 배경 이미지 생성. 카페, 해수욕장, 관광지 등 실사 배경. background, 배경 시 사용.
allowed-tools: Bash(node *)
---

# 배경 이미지 생성

릴스 장면에 사용할 배경 이미지를 실사 사진 스타일로 생성합니다.
장면 이미지 생성 전에 필요한 배경을 미리 만들어둡니다.

## 실행 (직접 지정)

```bash
NODE_PATH="${CLAUDE_PLUGIN_DATA}/node_modules" node "${CLAUDE_PLUGIN_ROOT}/scripts/create-background.js" --project "프로젝트명" --bg-1 "트렌디한 카페 인테리어" --bg-2 "부산 해운대 해수욕장" --bg-3 "서울 경복궁"
```

## 실행 (JSON 파일)

```bash
NODE_PATH="${CLAUDE_PLUGIN_DATA}/node_modules" node "${CLAUDE_PLUGIN_ROOT}/scripts/create-background.js" --project "프로젝트명" --input backgrounds.json
```

## 옵션

| 플래그 | 설명 | 기본값 |
|--------|------|--------|
| `--project` | 프로젝트 이름 | (필수) |
| `--bg-N` | N번째 배경 설명 | (직접 지정 시) |
| `--input` | 배경 목록 JSON | (파일 입력 시) |
| `--output` | 출력 디렉토리 | `./output/reels/{project}/backgrounds` |
| `--concurrency` | 동시 생성 수 | 2 |

## 출력

```
./output/reels/{project}/backgrounds/
├── bg_1.png
├── bg_2.png
├── bg_3.png
└── backgrounds.json    # 메타데이터
```

## 필수 환경변수
- `GOOGLE_API_KEY`
