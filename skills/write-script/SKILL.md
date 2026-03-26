---
name: write-script
description: Reels 대본 생성. 훅/본문/CTA/캡션을 포함한 스크립트 작성. write script, 대본 시 사용.
allowed-tools: Bash(node *)
---

# 릴스 대본 생성

콘텐츠 브리프의 아이디어를 바탕으로 릴스 대본 (훅, 본문, CTA, 캡션)을 생성합니다.

## 캡션 규칙
- 200~300자, 첫 줄 임팩트 훅, 줄바꿈 활용, 이모지 3~5개, 해시태그 10개

## 실행

```bash
NODE_PATH="${CLAUDE_PLUGIN_DATA}/node_modules" node "${CLAUDE_PLUGIN_ROOT}/scripts/write-script.js" --input ./output/reels/프로젝트명/content-brief.json --idea-id 1 --output ./output/reels/프로젝트명/script.json
```

## 옵션

| 플래그 | 설명 | 기본값 |
|--------|------|--------|
| `--input` | 콘텐츠 브리프 JSON | (필수) |
| `--idea-id` | 사용할 아이디어 ID | 1 |
| `--tone` | 톤 (funny/serious/educational/engaging) | engaging |
| `--duration` | 목표 길이 (초) | 30 |
| `--output` | 출력 JSON 경로 | `./output/reels/{project}/script.json` |

## 출력
- 스크립트 JSON (hook, body, cta, caption, hashtags + 장면별 visualDescription)

## 필수 환경변수
- `GOOGLE_API_KEY`
