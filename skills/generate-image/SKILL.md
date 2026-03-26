---
name: generate-image
description: Reels 장면별 9:16 이미지 생성. Gemini로 세로형 이미지 생성. generate image, 이미지 시 사용.
allowed-tools: Bash(node *)
---

# 9:16 이미지 생성

스크립트의 장면별 visualDescription을 기반으로 9:16 세로형 이미지를 생성합니다.

## 실행

```bash
NODE_PATH="${CLAUDE_PLUGIN_DATA}/node_modules" node "${CLAUDE_PLUGIN_ROOT}/scripts/generate-image.js" --input ./output/reels/프로젝트명/script.json --output-dir ./output/reels/프로젝트명/images --style bright
```

## 옵션

| 플래그 | 설명 | 기본값 |
|--------|------|--------|
| `--input` | 스크립트 JSON | (필수) |
| `--output-dir` | 이미지 출력 디렉토리 | `./output/reels/{project}/images` |
| `--style` | 비주얼 스타일 | bright |
| `--concurrency` | 동시 생성 수 | 3 |
| `--retry-count` | 재시도 횟수 | 3 |
| `--manifest` | 매니페스트 경로 | `{output-dir}/manifest.json` |

## 스타일 옵션

| 이름 | 설명 |
|------|------|
| `cinematic` | 시네마틱 조명, 드라마틱 |
| `bright` | 밝고 생생한 컬러 |
| `minimal` | 미니멀 디자인 |
| `neon` | 네온/사이버펑크 |
| `pastel` | 파스텔 톤 |

## 출력
- `scene_001.png` ~ `scene_NNN.png` (1080x1920)
- `manifest.json` (이미지 메타데이터)

## 필수 환경변수
- `GOOGLE_API_KEY`
