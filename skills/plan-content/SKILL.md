---
name: plan-content
description: Reels 콘텐츠 아이디어 기획. 니치, 타겟, 트렌드 기반 콘텐츠 브리프 생성. content plan, 기획 시 사용.
allowed-tools: Bash(node *)
---

# 콘텐츠 기획

니치, 타겟 오디언스, 트렌드를 기반으로 Instagram Reels 콘텐츠 브리프를 생성합니다.

## 실행

```bash
NODE_PATH="${CLAUDE_PLUGIN_DATA}/node_modules" node "${CLAUDE_PLUGIN_ROOT}/scripts/plan-content.js" --niche "니치" --audience "타겟" --project "프로젝트명" --topic "주제" --count 3 --output ./output/reels/프로젝트명/content-brief.json
```

## 옵션

| 플래그 | 설명 | 기본값 |
|--------|------|--------|
| `--niche` | 콘텐츠 니치/분야 | (필수) |
| `--audience` | 타겟 오디언스 | (필수) |
| `--project` | 프로젝트 이름 | (필수) |
| `--topic` | 주제 키워드 | (선택) |
| `--count` | 아이디어 생성 수 | 3 |
| `--output` | 출력 JSON 경로 | `./output/reels/{project}/content-brief.json` |

## 출력
- 콘텐츠 브리프 JSON (아이디어, 훅, 장면 구성 포함)

## 필수 환경변수
- `GOOGLE_API_KEY`
