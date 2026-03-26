import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { loadConfig } from './config.js';
import { ensureDir, assertFileExists, delay, parseArgs } from './utils.js';

const POLL_INTERVAL = 10000;
const MAX_POLL_TIME = 300000;

function buildFilename(sceneId) {
  return `clip_${String(sceneId).padStart(3, '0')}.mp4`;
}

function enhanceVideoPrompt(prompt) {
  return `${prompt}. Vertical 9:16 format, smooth camera movement, cinematic quality, Instagram Reels style video`;
}

async function loadImageAsBase64(filePath) {
  try {
    const buffer = await fs.promises.readFile(filePath);
    return buffer.toString('base64');
  } catch { return null; }
}

async function generateVideoClip(client, prompt, sceneImage, characterRefs, model) {
  const enhanced = enhanceVideoPrompt(prompt);

  const config = {
    aspectRatio: '9:16',
    numberOfVideos: 1,
    personGeneration: 'allow_adult'
  };

  // Use scene image as starting frame OR character refs, not both
  let imageInput;
  if (sceneImage) {
    // Image-to-video: scene image as starting frame (no referenceImages allowed with image)
    imageInput = { imageBytes: sceneImage, mimeType: 'image/png' };
  } else if (characterRefs?.length) {
    // Text-to-video with character reference images
    config.referenceImages = characterRefs.slice(0, 3).map((imgB64) => ({
      image: { imageBytes: imgB64, mimeType: 'image/png' },
      referenceType: 'asset'
    }));
  }

  let operation = await client.models.generateVideos({
    model,
    prompt: enhanced,
    image: imageInput,
    config
  });

  // Poll until done
  const start = Date.now();
  while (!operation.done) {
    if (Date.now() - start > MAX_POLL_TIME) {
      throw new Error('Video generation timed out (5 min)');
    }
    const elapsed = Math.round((Date.now() - start) / 1000);
    console.log(`  Polling... (${elapsed}s)`);
    await delay(POLL_INTERVAL);
    operation = await client.operations.getVideosOperation({ operation });
  }

  if (operation.error) {
    throw new Error(`Veo error: ${JSON.stringify(operation.error)}`);
  }

  return operation.response?.generatedVideos?.[0];
}

async function downloadVideo(client, video, outputPath) {
  await client.files.download({ file: video.video, downloadPath: outputPath });
}

function extractScenes(script) {
  const scenes = [];
  if (script.script?.hook?.visualDescription) {
    scenes.push({ sceneId: 0, prompt: script.script.hook.visualDescription, duration: script.script.hook.duration || 3 });
  }
  if (script.script?.body) {
    for (const scene of script.script.body) {
      scenes.push({ sceneId: scene.sceneId, prompt: scene.visualDescription, duration: scene.duration || 5 });
    }
  }
  if (script.script?.cta?.visualDescription) {
    scenes.push({ sceneId: 99, prompt: script.script.cta.visualDescription, duration: script.script.cta.duration || 3 });
  }
  return scenes;
}

async function generateVideos(options) {
  const {
    input,
    outputDir,
    model = 'veo-3.1-generate-preview',
    scenes: sceneFilter,
    manifest
  } = options;

  if (!input) throw new Error('Required: --input (script.json path)');

  await assertFileExists(input);
  const script = JSON.parse(await fs.promises.readFile(input, 'utf-8'));
  const project = script.metadata?.project || 'default';
  const outDir = outputDir || `./output/reels/${project}/videos`;
  const manifestPath = manifest || path.join(outDir, 'manifest.json');
  const imageDir = `./output/reels/${project}/images`;

  await ensureDir(outDir);
  await ensureDir(path.dirname(manifestPath));

  const { googleApiKey } = loadConfig();
  const client = new GoogleGenAI({ apiKey: googleApiKey });

  let scenes = extractScenes(script);
  if (scenes.length === 0) throw new Error('No scenes found in script');

  if (sceneFilter) {
    const ids = sceneFilter.split(',').map(Number);
    scenes = scenes.filter((s) => ids.includes(s.sceneId));
  }

  // Load character reference images for consistency
  let characterRefs = [];
  try {
    const charManifest = JSON.parse(await fs.promises.readFile(`./output/reels/${project}/character/character.json`, 'utf-8'));
    for (const angle of (charManifest.angles || [])) {
      if (angle.status === 'success' && angle.path) {
        const b64 = await loadImageAsBase64(angle.path);
        if (b64) characterRefs.push(b64);
      }
    }
    if (characterRefs.length) console.log(`Loaded ${characterRefs.length} character reference images`);
  } catch { /* no character refs */ }

  console.log(`Generating ${scenes.length} video clips with ${model}...`);

  const clips = [];
  for (const scene of scenes) {
    const filename = buildFilename(scene.sceneId);
    const filepath = path.join(outDir, filename);

    // Load scene image as starting frame
    const sceneImagePath = path.join(imageDir, `scene_${String(scene.sceneId).padStart(3, '0')}.png`);
    const sceneImage = await loadImageAsBase64(sceneImagePath);
    if (sceneImage) {
      console.log(`\nScene ${scene.sceneId}: using ${sceneImagePath} as starting frame`);
    } else {
      console.log(`\nScene ${scene.sceneId}: text-to-video (no starting frame)`);
    }

    try {
      const video = await generateVideoClip(client, scene.prompt, sceneImage, characterRefs, model);

      if (video?.video) {
        await downloadVideo(client, video, filepath);
        console.log(`Scene ${scene.sceneId}: saved ${filename}`);
        clips.push({
          sceneId: scene.sceneId, filename, path: filepath,
          prompt: enhanceVideoPrompt(scene.prompt), status: 'success'
        });
      } else {
        throw new Error('No video in response');
      }
    } catch (error) {
      console.error(`Scene ${scene.sceneId} failed: ${error.message}`);
      clips.push({
        sceneId: scene.sceneId, filename, path: filepath,
        prompt: scene.prompt, status: 'failed', error: error.message
      });
    }
  }

  const manifestData = {
    generatedAt: new Date().toISOString(),
    model,
    aspectRatio: '9:16',
    clips
  };

  await fs.promises.writeFile(manifestPath, JSON.stringify(manifestData, null, 2));
  console.log(`\nVideo manifest saved: ${manifestPath}`);

  const success = clips.filter((c) => c.status === 'success').length;
  console.log(`Done: ${success}/${clips.length} clips generated`);

  return { manifestPath, total: clips.length, success };
}

if (process.argv[1]?.endsWith('generate-video.js')) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node generate-video.js --input ./script.json [--scenes 0,1,2,3] [--model veo-3.1-generate-preview]');
    process.exit(0);
  }
  generateVideos(args).catch((e) => { console.error(e.message); process.exit(1); });
}

export { generateVideos };
