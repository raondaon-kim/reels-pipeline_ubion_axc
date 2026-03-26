---
name: generate-video
description: Google Veo로 Reels 영상 클립 생성. 9:16 세로형 영상 생성. generate video, 영상 시 사용.
allowed-tools: Bash(node *)
---

# Veo 영상 생성

스크립트의 장면별 visualDescription을 기반으로 Google Veo API로 9:16 영상 클립을 생성합니다.

## 실행

```bash
NODE_PATH="${CLAUDE_PLUGIN_DATA}/node_modules" node "${CLAUDE_PLUGIN_ROOT}/scripts/generate-video.js" --input ./output/reels/프로젝트명/script.json --output-dir ./output/reels/프로젝트명/videos --model veo-3.0-generate-001
```

## 옵션

| 플래그 | 설명 | 기본값 |
|--------|------|--------|
| `--input` | 스크립트 JSON | (필수) |
| `--output-dir` | 영상 출력 디렉토리 | `./output/reels/{project}/videos` |
| `--model` | Veo 모델 | `veo-3.0-generate-001` |
| `--duration` | 클립 길이 (초) | 5 |
| `--manifest` | 매니페스트 경로 | `{output-dir}/manifest.json` |

## 모델 옵션

| 모델 | 설명 |
|------|------|
| `veo-3.0-generate-001` | 최고 품질 (기본) |
| `veo-3.0-fast-generate-001` | 빠른 생성, 낮은 품질 |

## 출력
- `clip_001.mp4` ~ `clip_NNN.mp4` (1080x1920)
- `manifest.json` (영상 메타데이터)

## 참고
- 클립당 생성 시간: 30초~2분 소요
- 5분 타임아웃 적용

## 필수 환경변수
- `GOOGLE_API_KEY`
