import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { loadConfig } from './config.js';
import { ensureDir, delay, runWithConcurrency, parseArgs } from './utils.js';

function buildBackgroundPrompt(description) {
  return [
    `Photorealistic photograph of ${description}`,
    'vertical 9:16 format, 1080x1920 resolution',
    'DSLR quality, natural lighting, wide angle establishing shot',
    'ultra realistic photograph, not illustration',
    'empty scene with no people, suitable as background plate',
    'Instagram Reels style, visually appealing',
    'no watermark, no text, no logos'
  ].join(', ');
}

function extractImageData(response) {
  const candidates = response?.candidates || response?.response?.candidates;
  const parts = candidates?.[0]?.content?.parts || [];
  const match = parts.find((p) => p.inlineData?.mimeType?.startsWith('image/'));
  if (!match) return null;
  return { data: match.inlineData.data, mimeType: match.inlineData.mimeType };
}

async function generateBackground(client, bg, outputDir, retries = 3) {
  const prompt = buildBackgroundPrompt(bg.description);
  const filename = `bg_${bg.id}.png`;
  const filepath = path.join(outputDir, filename);

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await client.models.generateContent({
        model: 'gemini-3.1-flash-image-preview',
        contents: prompt,
        config: { responseModalities: ['TEXT', 'IMAGE'] }
      });

      const imageData = extractImageData(response);
      if (!imageData?.data) throw new Error('No image generated');

      const buffer = Buffer.from(imageData.data, 'base64');
      await fs.promises.writeFile(filepath, buffer);

      console.log(`  ${bg.id}: saved`);
      return { id: bg.id, name: bg.name, filename, path: filepath, prompt, status: 'success' };
    } catch (error) {
      console.warn(`  ${bg.id} attempt ${attempt}/${retries} failed: ${error.message}`);
      if (attempt < retries) await delay(3000 * attempt);
    }
  }

  return { id: bg.id, name: bg.name, filename, path: filepath, status: 'failed', error: 'Max retries' };
}

async function createBackgrounds(options) {
  const { input, project, output, concurrency = '2' } = options;

  if (!project) throw new Error('Required: --project');

  const outDir = output || `./output/reels/${project}/backgrounds`;
  await ensureDir(outDir);

  const { googleApiKey } = loadConfig();
  const client = new GoogleGenAI({ apiKey: googleApiKey });

  // input이 있으면 JSON에서 배경 목록 읽기, 없으면 CLI에서 직접 지정
  let backgrounds;
  if (input) {
    const raw = JSON.parse(await fs.promises.readFile(input, 'utf-8'));
    backgrounds = raw.backgrounds || raw;
  } else {
    // --bg-1 "카페 인테리어" --bg-2 "해수욕장" 형식 지원
    backgrounds = [];
    for (const [key, value] of Object.entries(options)) {
      const match = key.match(/^bg(\d+)$/);
      if (match) {
        backgrounds.push({ id: `bg_${match[1]}`, name: value, description: value });
      }
    }
  }

  if (!backgrounds.length) {
    throw new Error('No backgrounds specified. Use --input (JSON) or --bg-1 "설명" --bg-2 "설명"');
  }

  console.log(`Generating ${backgrounds.length} background images...`);

  const results = await runWithConcurrency(backgrounds, Number(concurrency), async (bg, idx) => {
    console.log(`\n[${idx + 1}/${backgrounds.length}] ${bg.name || bg.id}...`);
    return generateBackground(client, bg, outDir);
  });

  const manifest = {
    createdAt: new Date().toISOString(),
    backgrounds: results
  };

  const manifestPath = path.join(outDir, 'backgrounds.json');
  await fs.promises.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nBackground manifest saved: ${manifestPath}`);

  const success = results.filter((r) => r.status === 'success').length;
  console.log(`Done: ${success}/${results.length} backgrounds generated`);

  return { manifestPath, total: results.length, success };
}

if (process.argv[1]?.endsWith('create-background.js')) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node create-background.js --project "이름" --bg-1 "카페 인테리어" --bg-2 "해수욕장"');
    console.log('  or:  node create-background.js --project "이름" --input backgrounds.json');
    process.exit(0);
  }
  createBackgrounds(args).catch((e) => { console.error(e.message); process.exit(1); });
}

export { createBackgrounds };
