import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { loadConfig } from './config.js';
import { ensureDir, delay, parseArgs } from './utils.js';

const FRONT = { id: 'front', label: '정면', prompt: 'front-facing portrait, looking directly at camera, eye-level shot' };
const DERIVED_ANGLES = [
  { id: 'side', label: '측면', prompt: 'side profile portrait, 90 degree side view, clean profile shot' },
  { id: 'full', label: '풀샷', prompt: 'full body shot from head to toe, standing pose, slight angle' }
];

function buildFrontPrompt(description, style) {
  return [
    `Photorealistic portrait photograph of: ${description}`,
    FRONT.prompt,
    'vertical 9:16 portrait format, 1080x1920 resolution',
    'DSLR quality, shallow depth of field',
    'solid neutral gray background for character reference sheet',
    'ultra realistic photograph, not illustration, not AI-looking',
    style === 'studio' ? 'studio lighting, professional headshot quality' : 'natural outdoor lighting',
    'no watermark, no text, no logos'
  ].join(', ');
}

function buildDerivedPrompt(description, angle) {
  return [
    `This is a reference photo of a specific person. Generate the EXACT SAME person in a different angle.`,
    `Person: ${description}`,
    `Required angle: ${angle.prompt}`,
    'MUST be the identical person - same face, same facial features, same hairstyle, same clothing, same body type',
    'vertical 9:16 portrait format, 1080x1920 resolution',
    'solid neutral gray background, DSLR quality, ultra realistic photograph',
    'no watermark, no text, no logos'
  ].join('. ');
}

function extractImageData(response) {
  const candidates = response?.candidates || response?.response?.candidates;
  const parts = candidates?.[0]?.content?.parts || [];
  const match = parts.find((p) => p.inlineData?.mimeType?.startsWith('image/'));
  if (!match) return null;
  return { data: match.inlineData.data, mimeType: match.inlineData.mimeType };
}

async function generateFront(client, description, outputDir, style, retries = 3) {
  const prompt = buildFrontPrompt(description, style);
  const filename = 'character_front.png';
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

      console.log(`  정면 (front): saved`);
      return { angle: 'front', label: '정면', filename, path: filepath, prompt, status: 'success', base64: imageData.data };
    } catch (error) {
      console.warn(`  정면 attempt ${attempt}/${retries} failed: ${error.message}`);
      if (attempt < retries) await delay(3000 * attempt);
    }
  }
  return { angle: 'front', label: '정면', filename, path: filepath, status: 'failed', error: 'Max retries' };
}

async function generateDerived(client, description, angle, frontBase64, outputDir, retries = 3) {
  const prompt = buildDerivedPrompt(description, angle);
  const filename = `character_${angle.id}.png`;
  const filepath = path.join(outputDir, filename);

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await client.models.generateContent({
        model: 'gemini-3.1-flash-image-preview',
        contents: [{
          role: 'user',
          parts: [
            { text: 'Here is the reference photo of the person. Generate the EXACT SAME person:' },
            { inlineData: { mimeType: 'image/png', data: frontBase64 } },
            { text: prompt }
          ]
        }],
        config: { responseModalities: ['TEXT', 'IMAGE'] }
      });

      const imageData = extractImageData(response);
      if (!imageData?.data) throw new Error('No image generated');

      const buffer = Buffer.from(imageData.data, 'base64');
      await fs.promises.writeFile(filepath, buffer);

      console.log(`  ${angle.label} (${angle.id}): saved`);
      return { angle: angle.id, label: angle.label, filename, path: filepath, prompt, status: 'success' };
    } catch (error) {
      console.warn(`  ${angle.label} attempt ${attempt}/${retries} failed: ${error.message}`);
      if (attempt < retries) await delay(3000 * attempt);
    }
  }
  return { angle: angle.id, label: angle.label, filename, path: filepath, status: 'failed', error: 'Max retries' };
}

async function createCharacter(options) {
  const { description, name = 'main', project, output, style = 'natural' } = options;

  if (!description) throw new Error('Required: --description (캐릭터 외형 묘사)');
  if (!project) throw new Error('Required: --project');

  const outDir = output || `./output/reels/${project}/character`;
  await ensureDir(outDir);

  const { googleApiKey } = loadConfig();
  const client = new GoogleGenAI({ apiKey: googleApiKey });

  console.log(`Creating character "${name}" reference sheet...`);
  console.log(`Description: ${description}`);

  // Step 1: 정면 먼저 생성 (기준 이미지)
  console.log(`\n[1/3] 정면 생성 (기준 이미지)...`);
  const frontResult = await generateFront(client, description, outDir, style);

  if (frontResult.status !== 'success') {
    console.error('정면 이미지 생성 실패 — 중단합니다.');
    return { manifestPath: null, total: 3, success: 0 };
  }

  const results = [frontResult];

  // Step 2: 정면을 레퍼런스로 측면/풀샷 생성
  for (const angle of DERIVED_ANGLES) {
    console.log(`\n[${results.length + 1}/3] ${angle.label} 생성 (정면 레퍼런스 기반)...`);
    const result = await generateDerived(client, description, angle, frontResult.base64, outDir);
    results.push(result);
    await delay(2000);
  }

  // base64는 manifest에 저장하지 않음
  const cleanResults = results.map(({ base64, ...rest }) => rest);

  const manifest = {
    name,
    description,
    style,
    createdAt: new Date().toISOString(),
    angles: cleanResults
  };

  const manifestPath = path.join(outDir, 'character.json');
  await fs.promises.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nCharacter manifest saved: ${manifestPath}`);

  const success = cleanResults.filter((r) => r.status === 'success').length;
  console.log(`Done: ${success}/${cleanResults.length} angles generated`);

  return { manifestPath, total: cleanResults.length, success };
}

if (process.argv[1]?.endsWith('create-character.js')) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node create-character.js --description "외형 묘사" --project "이름" [--name main] [--style natural]');
    process.exit(0);
  }
  createCharacter(args).catch((e) => { console.error(e.message); process.exit(1); });
}

export { createCharacter };
