/*
 * Render a handful of comparison stills from one shared bundle.
 *
 * Usage: node scripts/render-frames.cjs 0 90 120 150 239
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {bundle} = require('@remotion/bundler');
const {renderStill, selectComposition} = require('@remotion/renderer');

const root = path.resolve(__dirname, '..');

const findBrowser = () => {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  return candidates.find((candidate) => fs.existsSync(candidate));
};

const main = async () => {
  const requested = process.argv.slice(2).map(Number).filter(Number.isFinite);
  const frames = requested.length > 0 ? requested : [0, 60, 90, 105, 120, 150, 180, 239];
  const outDir = path.join(root, 'out', 'stills');
  fs.mkdirSync(outDir, {recursive: true});

  const serveUrl = await bundle({
    entryPoint: path.join(root, 'src', 'index.ts'),
    outDir: path.join(os.tmpdir(), `gravity-light-swarm-bundle-${process.pid}`),
  });
  const browserExecutable = findBrowser();
  const composition = await selectComposition({
    serveUrl,
    id: 'GravityLightSwarm',
    browserExecutable,
    logLevel: 'error',
  });

  for (const frame of frames) {
    const output = path.join(outDir, `frame_${String(frame).padStart(3, '0')}.jpg`);
    await renderStill({
      composition,
      serveUrl,
      output,
      frame,
      imageFormat: 'jpeg',
      jpegQuality: 94,
      browserExecutable,
      logLevel: 'error',
    });
    process.stdout.write(`rendered frame ${frame} -> ${path.relative(root, output)}\n`);
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
