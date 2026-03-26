---
name: create-character
description: 릴스 주인공 캐릭터 레퍼런스 시트 생성. 정면/측면/풀샷 실사 이미지. character, 캐릭터 시 사용.
allowed-tools: Bash(node *)
---

# 캐릭터 레퍼런스 시트 생성

릴스 주인공의 정면, 측면, 풀샷 실사 레퍼런스 이미지를 생성합니다.
장면 이미지/영상 생성 전에 반드시 먼저 실행해야 합니다.

## 실행

```bash
NODE_PATH="${CLAUDE_PLUGIN_DATA}/node_modules" node "${CLAUDE_PLUGIN_ROOT}/scripts/create-character.js" --description "외형 묘사" --project "프로젝트명" --name main --style natural
```

## 옵션

| 플래그 | 설명 | 기본값 |
|--------|------|--------|
| `--description` | 캐릭터 외형 묘사 (상세할수록 좋음) | (필수) |
| `--project` | 프로젝트 이름 | (필수) |
| `--name` | 캐릭터 이름/ID | main |
| `--style` | 촬영 스타일 (natural/studio) | natural |

## 외형 묘사 예시

좋은 묘사: "20대 후반 한국 여성, 긴 생머리, 자연스러운 메이크업, 캐주얼한 흰색 티셔츠, 밝은 미소"
나쁜 묘사: "예쁜 여자" (너무 모호함)

## 출력

```
./output/reels/{project}/character/
├── character_front.png   # 정면
├── character_side.png    # 측면
├── character_full.png    # 풀샷
└── character.json        # 메타데이터
```

## 필수 환경변수
- `GOOGLE_API_KEY`
