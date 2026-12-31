#!/usr/bin/env node
/**
 * Old Alex Hockey Club — Coach-Ready Drill Library PDF Exporter & Google Drive Sync
 *
 * Generates:
 *   - 52 individual 1-page A4 coach field cards (light theme, vector pitch diagram,
 *     plain-English steps, coaching cues, Easier/Harder scaling, verified source)
 *   - 7 combined category booklets (one per Technical Focus Group)
 *   - 1 Master Index PDF at the library root
 *
 * Usage:
 *   node scripts/exportDrillsToDrive.mjs --local-only   # Render all 60 PDFs under exports/drill-library/
 *   node scripts/exportDrillsToDrive.mjs --sync-drive   # Render PDFs + sync to Google Drive "Old Alex Drill Library"
 */

import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'vite';

const execFileAsync = promisify(execFile);

const ROOT_DIR = process.cwd();
const EXPORT_ROOT = path.join(ROOT_DIR, 'exports', 'drill-library');
const HTML_STAGING_DIR = path.join(EXPORT_ROOT, '_html');
const DRIVE_LIBRARY_ROOT_NAME = 'Old Alex Drill Library';

const args = new Set(process.argv.slice(2));
const shouldSyncDrive = args.has('--sync-drive');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeFileName(name) {
  return String(name)
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function findBrowserExecutable() {
  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        ]
      : [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/usr/bin/google-chrome',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
        ];

  for (const candidate of candidates) {
    if (fsSync.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    'Headless Chrome/Edge not found. Install Chrome or Edge to render Drill Library PDFs.'
  );
}

async function renderHtmlFileToPdf(browserPath, htmlPath, pdfPath) {
  const fileUrl = pathToFileURL(htmlPath).href;
  await execFileAsync(
    browserPath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--no-pdf-header-footer',
      `--print-to-pdf=${pdfPath}`,
      fileUrl,
    ],
    { timeout: 30000 }
  );

  const stat = await fs.stat(pdfPath);
  if (stat.size < 2000) {
    throw new Error(`Rendered PDF looks unexpectedly small (${stat.size} bytes): ${pdfPath}`);
  }
}

async function renderBatch(tasks, concurrency = 4) {
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const current = tasks[idx++];
      await current();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker()));
}

function quoteWinArg(arg) {
  const s = String(arg);
  if (!/[\s"&()^<>|]/.test(s)) return s;
  return `"${s.replace(/"/g, '\\"')}"`;
}

function runGdriveCommand(cmdArgs) {
  return new Promise((resolve, reject) => {
    const isWin = process.platform === 'win32';
    const child = isWin
      ? spawn('gdrive', cmdArgs.map(quoteWinArg), { shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
      : spawn('gdrive', cmdArgs, { shell: false, stdio: ['ignore', 'pipe', 'pipe'] });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        reject(new Error(`gdrive ${cmdArgs.join(' ')} failed (${code}): ${stderr || stdout}`));
      }
    });
  });
}

function extractDriveId(output) {
  const trimmed = String(output || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed[0]?.id || null;
      return parsed?.id || null;
    } catch {
      // fall through to regex extraction
    }
  }
  const match = trimmed.match(/\((?:ID:\s*)?([A-Za-z0-9_-]{15,})\)/i);
  if (match) return match[1];
  const bareId = trimmed.match(/\b([A-Za-z0-9_-]{25,})\b/);
  return bareId ? bareId[1] : null;
}

async function runGdriveWithRetry(cmdArgs, retries = 4) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const out = await runGdriveCommand(cmdArgs);
      await sleep(500);
      return out;
    } catch (err) {
      const msg = err?.message || '';
      const isTransient = /rateLimitExceeded|403|429|timeout|ECONNRESET/i.test(msg);
      if (attempt < retries && isTransient) {
        const waitMs = 3000 * (attempt + 1);
        console.warn(`Transient Drive API limit hit; retrying in ${waitMs}ms...`);
        await sleep(waitMs);
        continue;
      }
      throw err;
    }
  }
}

async function findOrCreateFolder(name, parentId = null) {
  const lsArgs = parentId
    ? ['readonly', 'ls', parentId, '--max', '200', '--json']
    : ['readonly', 'ls', '--max', '500', '--json'];
  const raw = await runGdriveWithRetry(lsArgs);
  const parsed = JSON.parse(raw || '[]');
  const exact = Array.isArray(parsed)
    ? parsed.find(
        (f) => f.name === name && f.mimeType === 'application/vnd.google-apps.folder'
      )
    : null;
  if (exact?.id) {
    return exact.id;
  }

  const mkdirArgs = ['mutate', 'mkdir', name];
  if (parentId) {
    mkdirArgs.push('--parent', parentId);
  }
  const createdRaw = await runGdriveWithRetry(mkdirArgs);
  const createdId = extractDriveId(createdRaw);
  if (!createdId) {
    throw new Error(`Failed to parse created Drive folder ID for "${name}": ${createdRaw}`);
  }
  return createdId;
}

async function listFolderFiles(folderId) {
  const raw = await runGdriveWithRetry(['readonly', 'ls', folderId, '--max', '200', '--json']);
  const items = JSON.parse(raw || '[]');
  const byName = new Map();
  if (Array.isArray(items)) {
    for (const item of items) {
      if (item?.name && item?.id) {
        byName.set(item.name, item.id);
      }
    }
  }
  return byName;
}

async function uploadOrUpdatePdf(localPdfPath, fileName, parentFolderId, existingMap) {
  const existingId = existingMap.get(fileName);
  if (existingId) {
    await runGdriveWithRetry(['mutate', 'update', existingId, localPdfPath]);
    return { action: 'updated', id: existingId };
  }
  const raw = await runGdriveWithRetry([
    'mutate',
    'upload',
    localPdfPath,
    '--parent',
    parentFolderId,
  ]);
  return { action: 'uploaded', id: extractDriveId(raw) };
}

async function main() {
  const browserPath = findBrowserExecutable();
  console.log(`Using headless browser: ${browserPath}`);

  const viteServer = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  let DRILLS;
  let TECHNICAL_FOCUS_GROUPS;
  let inferDrillTaxonomy;
  let buildSingleDrillHtml;
  let buildCategoryBookletHtml;
  let buildMasterIndexHtml;

  try {
    const initialMod = await viteServer.ssrLoadModule('/src/data/initialData.ts');
    const taxonomyMod = await viteServer.ssrLoadModule('/src/data/drillTaxonomy.ts');
    const pdfMod = await viteServer.ssrLoadModule('/src/utils/drillPdfTemplate.ts');

    DRILLS = initialMod.DRILLS;
    TECHNICAL_FOCUS_GROUPS = taxonomyMod.TECHNICAL_FOCUS_GROUPS;
    inferDrillTaxonomy = taxonomyMod.inferDrillTaxonomy;
    buildSingleDrillHtml = pdfMod.buildSingleDrillHtml;
    buildCategoryBookletHtml = pdfMod.buildCategoryBookletHtml;
    buildMasterIndexHtml = pdfMod.buildMasterIndexHtml;
  } finally {
    await viteServer.close();
  }

  await fs.rm(HTML_STAGING_DIR, { recursive: true, force: true });
  await fs.mkdir(HTML_STAGING_DIR, { recursive: true });
  await fs.mkdir(EXPORT_ROOT, { recursive: true });

  const renderJobs = [];
  const folderSpecs = [];

  // 1. Master Index PDF at root
  const masterPdfName = '00 - Old Alex Drill Library - Master Index.pdf';
  const masterHtmlPath = path.join(HTML_STAGING_DIR, 'master-index.html');
  const masterPdfPath = path.join(EXPORT_ROOT, masterPdfName);
  await fs.writeFile(masterHtmlPath, buildMasterIndexHtml(DRILLS), 'utf8');
  renderJobs.push(() => renderHtmlFileToPdf(browserPath, masterHtmlPath, masterPdfPath));

  // 2. Categorized Technical Focus Group subfolders + booklet + individual drill cards
  for (let gIdx = 0; gIdx < TECHNICAL_FOCUS_GROUPS.length; gIdx++) {
    const group = TECHNICAL_FOCUS_GROUPS[gIdx];
    const folderNum = String(gIdx + 1).padStart(2, '0');
    const folderName = sanitizeFileName(`${folderNum} - ${group.label}`);
    const localFolderDir = path.join(EXPORT_ROOT, folderName);
    const htmlFolderDir = path.join(HTML_STAGING_DIR, folderName);

    await fs.mkdir(localFolderDir, { recursive: true });
    await fs.mkdir(htmlFolderDir, { recursive: true });

    const groupDrills = DRILLS.filter(
      (d) => (d.technicalFocusGroup || inferDrillTaxonomy(d).technicalFocusGroup) === group.id
    );

    const filesInFolder = [];

    // Combined Category Booklet PDF
    const bookletFileName = sanitizeFileName(
      `00 - ${group.label} - Complete Pack (${groupDrills.length} Drills).pdf`
    );
    const bookletHtmlPath = path.join(htmlFolderDir, '00-booklet.html');
    const bookletPdfPath = path.join(localFolderDir, bookletFileName);
    await fs.writeFile(
      bookletHtmlPath,
      buildCategoryBookletHtml(group, groupDrills, gIdx + 1),
      'utf8'
    );
    renderJobs.push(() => renderHtmlFileToPdf(browserPath, bookletHtmlPath, bookletPdfPath));
    filesInFolder.push({ fileName: bookletFileName, pdfPath: bookletPdfPath });

    // Individual 1-page Coach Field Cards
    for (let dIdx = 0; dIdx < groupDrills.length; dIdx++) {
      const drill = groupDrills[dIdx];
      const cardNum = String(dIdx + 1).padStart(2, '0');
      const cardFileName = sanitizeFileName(`${cardNum} - ${drill.title} (${drill.pathway}).pdf`);
      const cardHtmlPath = path.join(htmlFolderDir, `${cardNum}-${drill.id}.html`);
      const cardPdfPath = path.join(localFolderDir, cardFileName);

      await fs.writeFile(cardHtmlPath, buildSingleDrillHtml(drill, dIdx + 1), 'utf8');
      renderJobs.push(() => renderHtmlFileToPdf(browserPath, cardHtmlPath, cardPdfPath));
      filesInFolder.push({ fileName: cardFileName, pdfPath: cardPdfPath });
    }

    folderSpecs.push({
      folderName,
      localFolderDir,
      files: filesInFolder,
    });
  }

  console.log(`Rendering ${renderJobs.length} PDFs via headless browser...`);
  await renderBatch(renderJobs, 4);
  await fs.rm(HTML_STAGING_DIR, { recursive: true, force: true });
  console.log(`Rendered ${renderJobs.length} PDFs into ${EXPORT_ROOT}`);

  if (!shouldSyncDrive) {
    console.log('Local-only mode complete. Re-run with --sync-drive to upload to Google Drive.');
    return;
  }

  console.log(`\nSyncing ${renderJobs.length} PDFs to Google Drive folder "${DRIVE_LIBRARY_ROOT_NAME}"...`);
  const rootFolderId = await findOrCreateFolder(DRIVE_LIBRARY_ROOT_NAME);
  console.log(`Drive Root Folder ID: ${rootFolderId}`);

  const rootExisting = await listFolderFiles(rootFolderId);
  const masterRes = await uploadOrUpdatePdf(masterPdfPath, masterPdfName, rootFolderId, rootExisting);
  console.log(`  [ROOT] ${masterRes.action}: ${masterPdfName}`);

  let uploadedCount = 0;
  let updatedCount = 0;
  if (masterRes.action === 'uploaded') uploadedCount++;
  else updatedCount++;

  for (const spec of folderSpecs) {
    const subFolderId =
      rootExisting.get(spec.folderName) || (await findOrCreateFolder(spec.folderName, rootFolderId));
    const subExisting = await listFolderFiles(subFolderId);
    console.log(`\nFolder "${spec.folderName}" (${subFolderId}):`);

    for (const file of spec.files) {
      const res = await uploadOrUpdatePdf(file.pdfPath, file.fileName, subFolderId, subExisting);
      if (res.action === 'uploaded') uploadedCount++;
      else updatedCount++;
      console.log(`  - ${res.action}: ${file.fileName}`);
    }
  }

  const rootUrl = await runGdriveWithRetry(['readonly', 'url', rootFolderId]);
  console.log('\nGoogle Drive Sync Complete!');
  console.log(`Total PDFs synced: ${uploadedCount + updatedCount} (${uploadedCount} uploaded, ${updatedCount} updated)`);
  console.log(`Drive Folder URL: ${rootUrl}`);
}

main().catch((err) => {
  console.error('Export failed:', err);
  process.exit(1);
});
