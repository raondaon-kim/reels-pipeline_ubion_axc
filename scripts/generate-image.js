import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { loadConfig } from './config.js';
import { ensureDir, assertFileExists, delay, runWithConcurrency, parseArgs } from './utils.js';

const DEFAULT_OUTPUT_DIR = './output/reels/default/images';

function buildFilename(sceneId) {
  return `scene_${String(sceneId).padStart(3, '0')}.png`;
}

async function loadCharacterRef(project) {
  const charPath = `./output/reels/${project}/character/character.json`;
  try {
    const raw = await fs.promises.readFile(charPath, 'utf-8');
    return JSON.parse(raw);
  } catch { return null; }
}

async function loadBackgroundRef(project) {
  const bgPath = `./output/reels/${project}/backgrounds/backgrounds.json`;
  try {
    const raw = await fs.promises.readFile(bgPath, 'utf-8');
    return JSON.parse(raw);
  } catch { return null; }
}

async function loadImageAsBase64(filePath) {
  try {
    const buffer = await fs.promises.readFile(filePath);
    return buffer.toString('base64');
  } catch { return null; }
}

function enhancePrompt(prompt, style, characterDesc, bgDesc) {
  const base = 'vertical 9:16 portrait format, 1080x1920 resolution, Instagram Reels style';
  const styleHints = {
    cinematic: 'cinematic lighting, dramatic shadows, film grain',
    bright: 'bright vibrant colors, clean modern aesthetic',
    minimal: 'minimalist design, clean background, simple composition',
    neon: 'neon glow, dark background, cyberpunk aesthetic',
    pastel: 'soft pastel colors, dreamy aesthetic, gentle lighting'
  };
  const hint = styleHints[style] || 'high quality, visually striking';
  const charHint = characterDesc ? `The main character: ${characterDesc}. MUST match the reference photos exactly - same face, same features, same person.` : '';
  const bgHint = bgDesc ? `Background/location: ${bgDesc}.` : '';
  return `${prompt}. ${charHint} ${bgHint} ${base}, ultra realistic photograph, DSLR quality, ${hint}, no watermark, no text unless specified`;
}

function extractImageData(response) {
  const candidates = response?.candidates || response?.response?.candidates;
  const parts = candidates?.[0]?.content?.parts || [];
  const match = parts.find((p) => p.inlineData?.mimeType?.startsWith('image/'));
  if (!match) return null;
  return { data: match.inlineData.data, mimeType: match.inlineData.mimeType };
}

async function generateImage(client, prompt, sceneId, style, outputDir, refs = {}) {
  const enhanced = enhancePrompt(prompt, style, refs.characterDesc, refs.bgDesc);
  const filename = buildFilename(sceneId);
  const filepath = path.join(outputDir, filename);

  try {
    // Build contents with reference images if available
    const contents = [];
    if (refs.characterImages?.length) {
      contents.push({ text: 'Reference photos of the main character. Generate the SAME person with IDENTICAL facial features:' });
      for (const img of refs.characterImages) {
        contents.push({ inlineData: { mimeType: 'image/png', data: img } });
      }
    }
    contents.push({ text: enhanced });

    const response = await client.models.generateContent({
      model: 'gemini-3.1-flash-image-preview',
      contents: [{ role: 'user', parts: contents }],
      config: { responseModalities: ['TEXT', 'IMAGE'] }
    });

    const imageData = extractImageData(response);
    if (!imageData?.data) throw new Error('No image generated');

    const buffer = Buffer.from(imageData.data, 'base64');
    await fs.promises.writeFile(filepath, buffer);

    return { sceneId, filename, path: filepath, prompt: enhanced, resolution: '1080x1920', status: 'success' };
  } catch (error) {
    console.error(`Scene ${sceneId} failed: ${error.message}`);
    return { sceneId, filename, path: filepath, prompt: enhanced, resolution: '1080x1920', status: 'failed', error: error.message };
  }
}

async function generateWithRetry(client, sceneId, prompt, style, outputDir, maxRetries, refs = {}) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const result = await generateImage(client, prompt, sceneId, style, outputDir, refs);
    if (result.status === 'success') return result;
    console.warn(`Scene ${sceneId} attempt ${attempt}/${maxRetries} failed, retrying...`);
    await delay(3000 * attempt);
  }
  return { sceneId, status: 'failed', error: 'Max retries exceeded' };
}

function extractScenes(script) {
  const scenes = [];
  if (script.script?.hook?.visualDescription) {
    scenes.push({ sceneId: 0, prompt: script.script.hook.visualDescription });
  }
  if (script.script?.body) {
    for (const scene of script.script.body) {
      scenes.push({ sceneId: scene.sceneId, prompt: scene.visualDescription });
    }
  }
  if (script.script?.cta?.visualDescription) {
    scenes.push({ sceneId: 99, prompt: script.script.cta.visualDescription });
  }
  return scenes;
}

async function generateImages(options) {
  const { input, outputDir, style = 'bright', concurrency = '3', retryCount = '3', manifest } = options;

  if (!input) throw new Error('Required: --input (script.json path)');

  await assertFileExists(input);
  const script = JSON.parse(await fs.promises.readFile(input, 'utf-8'));
  const project = script.metadata?.project || 'default';
  const outDir = outputDir || `./output/reels/${project}/images`;
  const manifestPath = manifest || path.join(outDir, 'manifest.json');

  await ensureDir(outDir);
  await ensureDir(path.dirname(manifestPath));

  const { googleApiKey } = loadConfig();
  const client = new GoogleGenAI({ apiKey: googleApiKey });

  const scenes = extractScenes(script);
  if (scenes.length === 0) throw new Error('No scenes with visualDescription found in script');

  // Load character & background references
  const charRef = await loadCharacterRef(project);
  const bgRef = await loadBackgroundRef(project);

  let characterImages = [];
  if (charRef) {
    console.log(`Character reference found: "${charRef.name}" (${charRef.description})`);
    for (const angle of (charRef.angles || [])) {
      if (angle.status === 'success' && angle.path) {
        const b64 = await loadImageAsBase64(angle.path);
        if (b64) characterImages.push(b64);
      }
    }
    console.log(`  Loaded ${characterImages.length} reference images`);
  }

  if (bgRef) {
    console.log(`Background references found: ${bgRef.backgrounds?.length || 0} backgrounds`);
  }

  console.log(`Generating ${scenes.length} images (9:16) for "${script.metadata?.title}"...`);

  const images = await runWithConcurrency(scenes, Number(concurrency), async (scene, idx) => {
    // Match background to scene if available
    const sceneBg = bgRef?.backgrounds?.find((b) => b.status === 'success' && scene.prompt?.toLowerCase().includes(b.name?.toLowerCase()));
    const refs = {
      characterDesc: charRef?.description || null,
      characterImages: characterImages.length ? characterImages : null,
      bgDesc: sceneBg?.name || null
    };

    const result = await generateWithRetry(client, scene.sceneId, scene.prompt, style, outDir, Number(retryCount), refs);
    console.log(`Progress: ${idx + 1}/${scenes.length}`);
    return result;
  });

  const manifestData = {
    generatedAt: new Date().toISOString(),
    style,
    resolution: '1080x1920',
    aspectRatio: '9:16',
    images
  };

  await fs.promises.writeFile(manifestPath, JSON.stringify(manifestData, null, 2));
  console.log(`Image manifest saved: ${manifestPath}`);

  const success = images.filter((i) => i.status === 'success').length;
  console.log(`Done: ${success}/${images.length} images generated`);

  return { manifestPath, total: images.length, success };
}

if (process.argv[1]?.endsWith('generate-image.js')) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node generate-image.js --input ./script.json [--output-dir ./images] [--style bright] [--concurrency 3]');
    process.exit(0);
  }
  generateImages(args).catch((e) => { console.error(e.message); process.exit(1); });
}

export { generateImages };
