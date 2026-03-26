import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { loadConfig } from './config.js';
import { ensureDir, safeParseJson, assertFileExists, parseArgs } from './utils.js';

const SYSTEM_PROMPT = `당신은 Instagram Reels 바이럴 대본 작가입니다.

## 릴스 캡션 규칙 (필수)
- 길이: 200~300자
- 첫 줄에 임팩트 있는 훅 (스크롤 멈추게 하는 한 줄)
- 줄바꿈 적극 활용 (가독성)
- 이모지 3~5개 (과하지 않게)
- 해시태그 10개 (캡션 마지막에)

## 대본 구성
- hook: 첫 1-3초, 시선을 사로잡는 오프닝
- body: 3-5개 장면, 각 장면에 나레이션 + 비주얼 설명
- cta: 마지막 2-3초, 행동 유도

각 장면의 visualDescription은 9:16 세로형 이미지/영상 생성에 사용됩니다.
구체적이고 시각적인 묘사를 작성하세요.

## 캐릭터 & 배경 활용 규칙
- 캐릭터 정보가 제공되면 visualDescription에 주인공의 외형을 구체적으로 포함
- 배경 정보가 제공되면 장면에 적합한 배경을 활용
- 모든 비주얼은 실사 사진 스타일 (photorealistic photograph, DSLR quality)

출력 JSON:
\`\`\`json
{
  "script": {
    "hook": { "text": "훅 텍스트", "duration": 3, "onScreenText": "화면 텍스트", "visualDescription": "비주얼 설명" },
    "body": [
      {
        "sceneId": 1,
        "narration": "나레이션",
        "visualDescription": "9:16 이미지 프롬프트용 비주얼 설명",
        "duration": 5,
        "onScreenText": "화면 오버레이 텍스트"
      }
    ],
    "cta": { "text": "CTA 텍스트", "duration": 3, "onScreenText": "화면 텍스트", "visualDescription": "비주얼 설명" }
  },
  "caption": "릴스 캡션 (200-300자, 훅+줄바꿈+이모지+해시태그)",
  "hashtags": ["#해시태그1", "#해시태그2"]
}
\`\`\``;

async function writeScript(options) {
  const { input, ideaId = '1', tone = 'engaging', duration = '30', output } = options;

  if (!input) throw new Error('Required: --input (content-brief.json path)');

  await assertFileExists(input);
  const brief = JSON.parse(await fs.promises.readFile(input, 'utf-8'));
  const project = brief.metadata?.project || 'default';
  const outputPath = output || `./output/reels/${project}/script.json`;
  await ensureDir(path.dirname(outputPath));

  const idea = brief.ideas?.find((i) => i.id === Number(ideaId));
  if (!idea) throw new Error(`Idea ID ${ideaId} not found in brief`);

  // Load character & background references if available
  let charDesc = '';
  let bgList = '';
  try {
    const charRaw = await fs.promises.readFile(`./output/reels/${project}/character/character.json`, 'utf-8');
    const charRef = JSON.parse(charRaw);
    charDesc = `\n\n주인공 캐릭터: ${charRef.description}\n(모든 장면의 visualDescription에 이 외형을 반영하세요)`;
  } catch { /* no character yet */ }
  try {
    const bgRaw = await fs.promises.readFile(`./output/reels/${project}/backgrounds/backgrounds.json`, 'utf-8');
    const bgRef = JSON.parse(bgRaw);
    const bgs = bgRef.backgrounds?.filter((b) => b.status === 'success').map((b) => b.name) || [];
    if (bgs.length) bgList = `\n\n사용 가능한 배경: ${bgs.join(', ')}\n(장면에 적합한 배경을 visualDescription에 포함하세요)`;
  } catch { /* no backgrounds yet */ }

  const { googleApiKey } = loadConfig();
  const client = new GoogleGenAI({ apiKey: googleApiKey });

  const userPrompt = `콘텐츠 아이디어:
제목: ${idea.title}
컨셉: ${idea.concept}
훅: ${idea.hook}
톤: ${tone}
목표 길이: ${duration}초

장면 구성:
${idea.scenes?.map((s) => `- 장면 ${s.sceneId}: ${s.description} (${s.duration}초)`).join('\n') || '자유 구성'}

이 아이디어를 바탕으로 Instagram Reels 대본을 JSON으로 작성해주세요.
캡션은 반드시 200~300자, 첫 줄 훅, 이모지 3~5개, 해시태그 10개를 포함하세요.${charDesc}${bgList}`;

  console.log(`Writing script for idea "${idea.title}"...`);

  const response = await client.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: userPrompt,
    config: { systemInstruction: SYSTEM_PROMPT }
  });

  const text = response.text || response.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini');

  const parsed = safeParseJson(text);

  const result = {
    metadata: {
      project,
      ideaId: Number(ideaId),
      title: idea.title,
      duration: Number(duration),
      tone,
      createdAt: new Date().toISOString()
    },
    ...parsed
  };

  await fs.promises.writeFile(outputPath, JSON.stringify(result, null, 2));
  console.log(`Script saved: ${outputPath}`);

  return result;
}

if (process.argv[1]?.endsWith('write-script.js')) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node write-script.js --input ./content-brief.json [--idea-id 1] [--tone engaging] [--duration 30]');
    process.exit(0);
  }
  writeScript(args).catch((e) => { console.error(e.message); process.exit(1); });
}

export { writeScript };
