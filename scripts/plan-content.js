import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { loadConfig } from './config.js';
import { ensureDir, safeParseJson, parseArgs } from './utils.js';

const SYSTEM_PROMPT = `당신은 Instagram Reels 전문 콘텐츠 전략가입니다.
주어진 니치, 타겟 오디언스, 주제를 분석하여 바이럴 가능성이 높은 Reels 콘텐츠 아이디어를 생성합니다.

각 아이디어에 반드시 포함:
- 임팩트 있는 오프닝 훅 (첫 1-2초에 시선을 사로잡는 문장)
- 장면별 구성 (각 장면의 비주얼 설명)
- 예상 길이 (15-60초)
- 트렌드 활용 포인트

출력은 반드시 아래 JSON 형식으로:
\`\`\`json
{
  "ideas": [
    {
      "id": 1,
      "title": "아이디어 제목",
      "concept": "컨셉 설명",
      "hook": "첫 줄 훅 문장",
      "angle": "차별화 포인트",
      "duration": 30,
      "scenes": [
        { "sceneId": 1, "description": "장면 비주얼 설명", "duration": 5, "text": "화면 텍스트" }
      ]
    }
  ]
}
\`\`\``;

async function planContent(options) {
  const { niche, audience, topic, count = '3', project, output } = options;

  if (!niche || !audience || !project) {
    throw new Error('Required: --niche, --audience, --project');
  }

  const outputPath = output || `./output/reels/${project}/content-brief.json`;
  await ensureDir(path.dirname(outputPath));

  const { googleApiKey } = loadConfig();
  const client = new GoogleGenAI({ apiKey: googleApiKey });

  const userPrompt = `니치: ${niche}
타겟 오디언스: ${audience}
${topic ? `주제/키워드: ${topic}` : ''}
생성할 아이디어 수: ${count}

위 조건에 맞는 Instagram Reels 콘텐츠 아이디어를 JSON으로 생성해주세요.`;

  console.log(`Generating ${count} content ideas for "${niche}"...`);

  const response = await client.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: userPrompt,
    config: { systemInstruction: SYSTEM_PROMPT }
  });

  const text = response.text || response.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini');

  const parsed = safeParseJson(text);

  const brief = {
    metadata: {
      project,
      niche,
      audience,
      topic: topic || null,
      createdAt: new Date().toISOString()
    },
    ...parsed
  };

  await fs.promises.writeFile(outputPath, JSON.stringify(brief, null, 2));
  console.log(`Content brief saved: ${outputPath}`);
  console.log(`Generated ${brief.ideas?.length || 0} ideas`);

  return brief;
}

if (process.argv[1]?.endsWith('plan-content.js')) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node plan-content.js --niche "니치" --audience "타겟" --project "이름" [--topic "주제"] [--count 3]');
    process.exit(0);
  }
  planContent(args).catch((e) => { console.error(e.message); process.exit(1); });
}

export { planContent };
