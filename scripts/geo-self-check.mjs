#!/usr/bin/env node
/**
 * 7-Gate Zero-Dependency GEO & Tank Engineering Self-Check Auditor for hub-pickling-tank (Node >= 18).
 *
 * Gates:
 *  1. Required 18 GEO, AI-discovery, API, and GitHub Pages files exist
 *  2. Deployment mode & CNAME hygiene (`cname` requires CNAME; `ghpages` forbids CNAME)
 *  3. API JSON validity, Sitemap alignment, and ALL 7 required tank & containment standards
 *     (`DVS-2205-1`, `DVS-2205-2`, `DVS-2205-4`, `DVS-2205-5`, `EN-12573`, `EPA-40CFR264.175`, `ACGIH-VS-70`)
 *     in BOTH `api/standards.json` and `api/tank-standards.json`
 *  4. HTML SEO/GEO metadata, Markdown twins, referrer policy, valid JSON-LD, no unresolved tokens or nested <ul><ul>
 *  5. BasePath-aware zero broken internal href/src links (including <script src>; allowing sibling fleet hubs on github.io)
 *  6. Permanent Redline Security Gate:
 *     - Zero expired cert / toxic legacy / WP typo leaks (Jun 11 2025, Alibaba SGS, 56 m² [allowing m²/m³], made-in-china.com, Baoan, +518000, youtube.com/@XichengEP)
 *     - Zero sibling XICHENG domains inside JSON-LD `sameAs` arrays
 *  7. Media Hygiene & Local Assets (every <img> is a non-empty local file in dist/, 0 hotlinks, non-empty alt)
 */

import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const REQUIRED_FILES = [
  'index.html',
  'standards/index.html',
  'faq/index.html',
  'methodology/index.html',
  '404.html',
  'llms.txt',
  'llms-full.txt',
  'robots.txt',
  'sitemap.xml',
  'feed.xml',
  '.nojekyll',
  'CITATION.cff',
  'api/standards.json',
  'api/tank-standards.json',
  'api/benchmarks.json',
  'api/benchmarks.csv',
  'api/site-manifest.json',
  'md/index.md',
];

const REQUIRED_STANDARD_CODES = [
  'DVS-2205-1',
  'DVS-2205-2',
  'DVS-2205-4',
  'DVS-2205-5',
  'EN-12573',
  'EPA-40CFR264.175',
  'ACGIH-VS-70',
];

const COMPANION_FLEET_PATHS = [
  '/industrial-emissions-compliance-hub',
  '/thermoplastic-fabrication-standards-hub',
  '/lab-exhaust-compliance-hub',
];

const ALLOW_EMPTY_FILES = new Set(['.nojekyll']);
const IGNORED_OS_FILES = new Set(['desktop.ini', '.ds_store', 'thumbs.db']);
const TEXT_EXTENSIONS = new Set(['.html', '.htm', '.md', '.txt', '.xml', '.json', '.csv', '.cff', '.js', '.mjs', '.css', '.svg']);

const PERMANENT_REDLINE_RULES = [
  { label: 'Expired ISO 14001 date (Jun 11, 2025)', regex: /\bjun(?:e)?\.?\s+11,\s*2025\b/gi },
  { label: 'Expired Alibaba SGS reference', regex: /\balibaba[\s_-]*sgs\b|\bsgs[\s_-]*alibaba\b/gi },
  { label: 'Toxic 56 m² office area claim', regex: /\b56\s*(?:m²|m2|sqm)\b(?!\s*\/)/gi },
  { label: 'Toxic Made-in-China profile link', regex: /made-in-china\.com/gi },
  { label: 'Legacy plastic-xc.com WP typo (Baoan District)', regex: /\bbao['’ -]?an\b/gi },
  { label: 'Legacy plastic-xc.com WP postal typo (+518000)', regex: /\+518000\b/g },
  { label: 'Unverified YouTube channel URL', regex: /youtube\.com\/@XichengEP\b/gi },
  { label: 'Dead GitHub OpenAbatement 404 link', regex: /github\.com\/OpenAbatement/gi },
];

const SIBLING_XICHENG_DOMAINS = [
  'plastic-xc.com',
  'air-emissions.com',
  'pickling-tank.com',
  'xicheng-lab.com',
];

function parseArgs(argv) {
  const opts = { mode: '', distDir: path.join(ROOT_DIR, 'dist') };
  for (const arg of argv) {
    if (arg.startsWith('--mode=')) {
      const val = arg.slice('--mode='.length).trim().toLowerCase();
      if (val !== 'ghpages' && val !== 'cname') throw new Error(`Invalid --mode "${val}"`);
      opts.mode = val;
    } else if (arg.startsWith('--dist=')) {
      const val = arg.slice('--dist='.length).trim();
      opts.distDir = path.isAbsolute(val) ? val : path.resolve(ROOT_DIR, val);
    }
  }
  return opts;
}

function resolveDeploymentUrls(config, mode) {
  const org = (config.github?.org || '').trim();
  const repo = (config.github?.repo || '').trim();
  const customDomain = (config.customDomain || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (mode === 'cname') {
    if (!customDomain) throw new Error('deployMode is "cname" but config.customDomain is empty.');
    return { mode: 'cname', origin: `https://${customDomain}`, basePath: '', siteUrl: `https://${customDomain}`, customDomain };
  }
  const isRootUserSite = repo.toLowerCase() === `${org.toLowerCase()}.github.io`;
  const basePath = isRootUserSite ? '' : `/${repo}`;
  const origin = `https://${org}.github.io`;
  return { mode: 'ghpages', origin, basePath, siteUrl: `${origin}${basePath}`, customDomain };
}

async function fileExists(filePath) {
  try {
    const s = await stat(filePath);
    return s.isFile() ? s : null;
  } catch {
    return null;
  }
}

async function walkFiles(dir, rootDir = dir) {
  const results = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (IGNORED_OS_FILES.has(entry.name.toLowerCase())) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walkFiles(fullPath, rootDir)));
    } else if (entry.isFile()) {
      results.push({ fullPath, relPath: path.relative(rootDir, fullPath).replace(/\\/g, '/') });
    }
  }
  return results;
}

function parseAttributes(tagAttrsStr) {
  const attrs = {};
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = attrRegex.exec(tagAttrsStr)) !== null) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attrs;
}

function stripScriptsStylesComments(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
}

function extractTags(html, tagName) {
  const tags = [];
  const regex = new RegExp(`<${tagName}\\b([^>]*)>`, 'gi');
  let match;
  while ((match = regex.exec(html)) !== null) {
    tags.push(parseAttributes(match[1]));
  }
  return tags;
}

function extractJsonLdBlocks(html) {
  const blocks = [];
  const regex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const attrs = parseAttributes(match[1]);
    if ((attrs.type || '').toLowerCase().split(';')[0].trim() === 'application/ld+json') {
      blocks.push(match[2].trim());
    }
  }
  return blocks;
}

function collectSameAsUrls(node, found = []) {
  if (!node || typeof node !== 'object') return found;
  if (Array.isArray(node)) {
    for (const item of node) collectSameAsUrls(item, found);
    return found;
  }
  for (const [key, val] of Object.entries(node)) {
    if (key.toLowerCase() === 'sameas') {
      if (typeof val === 'string') found.push(val);
      else if (Array.isArray(val)) {
        for (const entry of val) {
          if (typeof entry === 'string') found.push(entry);
          else if (entry && typeof entry === 'object' && typeof entry['@id'] === 'string') found.push(entry['@id']);
        }
      }
    } else if (val && typeof val === 'object') {
      collectSameAsUrls(val, found);
    }
  }
  return found;
}

function isPbnSiblingDomain(urlString, forbiddenDomains) {
  try {
    const host = new URL(urlString).hostname.toLowerCase().replace(/^www\./, '');
    return forbiddenDomains.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    const lower = String(urlString).toLowerCase();
    return forbiddenDomains.some((d) => lower.includes(d));
  }
}

function isCompanionFleetPathname(pathname) {
  const lower = String(pathname || '').toLowerCase();
  if (lower === '/' || lower === '/api/organization.json' || lower === '/api/products.json') return true;
  return COMPANION_FLEET_PATHS.some((prefix) => lower === prefix || lower.startsWith(`${prefix}/`));
}

async function resolveDistTarget(distDir, relTargetPath) {
  let clean = relTargetPath.split('#')[0].split('?')[0].trim();
  try {
    clean = decodeURIComponent(clean);
  } catch {}
  clean = clean.replace(/^\/+/, '');
  const resolved = path.resolve(distDir, clean);
  const normalizedDist = path.resolve(distDir);
  if (resolved !== normalizedDist && !resolved.startsWith(normalizedDist + path.sep)) return null;
  if (clean === '') {
    const info = await fileExists(path.join(distDir, 'index.html'));
    return info ? { rel: 'index.html', info } : null;
  }
  if (clean.endsWith('/')) {
    const info = await fileExists(path.join(distDir, clean, 'index.html'));
    return info ? { rel: `${clean}index.html`, info } : null;
  }
  const directInfo = await fileExists(resolved);
  if (directInfo) return { rel: clean, info: directInfo };
  const idxInfo = await fileExists(path.join(resolved, 'index.html'));
  return idxInfo ? { rel: `${clean}/index.html`, info: idxInfo } : null;
}

async function checkInternalRef({ rawRef, htmlRelPath, distDir, deploy }) {
  const ref = rawRef.trim();
  if (!ref || ref.startsWith('#')) return { checked: false, ok: true };
  const lower = ref.toLowerCase();
  if (lower.startsWith('mailto:') || lower.startsWith('tel:') || lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('blob:') || ref.startsWith('//')) {
    return { checked: false, ok: true };
  }
  if (/^https?:\/\//i.test(ref)) {
    let parsed;
    try {
      parsed = new URL(ref);
    } catch {
      return { checked: true, ok: false, reason: `Malformed URL "${ref}"` };
    }
    if (parsed.origin.toLowerCase() !== deploy.origin.toLowerCase()) return { checked: false, ok: true };
    const pathname = parsed.pathname;
    if (deploy.basePath) {
      // Allow intentional cross-hub links to companion repos on the same *.github.io host
      if (isCompanionFleetPathname(pathname)) return { checked: false, ok: true };
      if (pathname !== deploy.basePath && !pathname.startsWith(`${deploy.basePath}/`)) {
        return { checked: true, ok: false, reason: `Same-origin URL "${ref}" missing basePath "${deploy.basePath}"` };
      }
      const subPath = pathname.slice(deploy.basePath.length);
      const found = await resolveDistTarget(distDir, subPath);
      return found ? { checked: true, ok: true, resolved: found } : { checked: true, ok: false, reason: `Broken internal URL "${ref}"` };
    }
    const found = await resolveDistTarget(distDir, pathname);
    return found ? { checked: true, ok: true, resolved: found } : { checked: true, ok: false, reason: `Broken internal URL "${ref}"` };
  }
  if (ref.startsWith('/')) {
    const pathOnly = ref.split('#')[0].split('?')[0];
    if (deploy.basePath) {
      if (pathOnly !== deploy.basePath && !pathOnly.startsWith(`${deploy.basePath}/`)) {
        return { checked: true, ok: false, reason: `Root-relative "${ref}" missing basePath "${deploy.basePath}"` };
      }
      const subPath = pathOnly.slice(deploy.basePath.length);
      const found = await resolveDistTarget(distDir, subPath);
      return found ? { checked: true, ok: true, resolved: found } : { checked: true, ok: false, reason: `Broken internal path "${ref}"` };
    }
    const found = await resolveDistTarget(distDir, pathOnly);
    return found ? { checked: true, ok: true, resolved: found } : { checked: true, ok: false, reason: `Broken internal path "${ref}"` };
  }
  const htmlDir = path.posix.dirname(htmlRelPath);
  const pathOnly = ref.split('#')[0].split('?')[0];
  const normalized = path.posix.normalize(htmlDir === '.' ? pathOnly : path.posix.join(htmlDir, pathOnly));
  if (normalized.startsWith('..')) return { checked: true, ok: false, reason: `Relative path "${ref}" escapes dist/` };
  const found = await resolveDistTarget(distDir, normalized);
  return found ? { checked: true, ok: true, resolved: found } : { checked: true, ok: false, reason: `Broken relative path "${ref}"` };
}

function isTextFile(relPath) {
  const base = path.posix.basename(relPath);
  if (base === 'CNAME' || base === '.nojekyll' || base === 'LICENSE') return true;
  return TEXT_EXTENSIONS.has(path.posix.extname(relPath).toLowerCase());
}

function formatTable(rows) {
  const headers = ['Audit Gate', 'Status', 'Details'];
  const widths = [
    Math.max(headers[0].length, ...rows.map((r) => r.gate.length)),
    Math.max(headers[1].length, ...rows.map((r) => r.status.length)),
    Math.max(headers[2].length, ...rows.map((r) => r.details.length)),
  ];
  const pad = (str, len) => str + ' '.repeat(Math.max(0, len - str.length));
  const sep = `+-${'-'.repeat(widths[0])}-+-${'-'.repeat(widths[1])}-+-${'-'.repeat(widths[2])}-+`;
  return [
    sep,
    `| ${pad(headers[0], widths[0])} | ${pad(headers[1], widths[1])} | ${pad(headers[2], widths[2])} |`,
    sep,
    ...rows.map((r) => `| ${pad(r.gate, widths[0])} | ${pad(r.status, widths[1])} | ${pad(r.details, widths[2])} |`),
    sep,
  ].join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const config = JSON.parse(await readFile(path.join(ROOT_DIR, 'config', 'site.config.json'), 'utf8'));
  const effectiveMode = opts.mode || (config.deployMode || 'ghpages').toLowerCase();
  const deploy = resolveDeploymentUrls(config, effectiveMode);

  const allFiles = await walkFiles(opts.distDir);
  if (allFiles.length === 0) {
    console.error(`[geo-check] FATAL: dist directory missing or empty at ${opts.distDir}`);
    process.exitCode = 1;
    return;
  }

  const htmlFiles = allFiles.filter((f) => f.relPath.endsWith('.html')).sort((a, b) => a.relPath.localeCompare(b.relPath));
  const failures = [];
  const summaryRows = [];

  // Gate 1: Required files (+ IndexNow verification key file if configured)
  const requiredList = [...REQUIRED_FILES];
  const configuredIndexNowKey = String(config.seo?.indexNowKey || '').trim();
  if (configuredIndexNowKey) {
    requiredList.push(`${configuredIndexNowKey}.txt`);
  }
  let missingCount = 0;
  for (const reqFile of requiredList) {
    const info = await fileExists(path.join(opts.distDir, reqFile));
    if (!info || (!ALLOW_EMPTY_FILES.has(reqFile) && info.size === 0)) {
      missingCount++;
      failures.push(`[Required Files] Missing or empty: dist/${reqFile}`);
    } else if (configuredIndexNowKey && reqFile === `${configuredIndexNowKey}.txt`) {
      const actualKey = (await readFile(path.join(opts.distDir, reqFile), 'utf8')).trim();
      if (actualKey !== configuredIndexNowKey) {
        missingCount++;
        failures.push(`[IndexNow] dist/${reqFile} content "${actualKey}" does not match configured key.`);
      }
    }
  }
  summaryRows.push({
    gate: '1. Required GEO Files',
    status: missingCount === 0 ? 'PASS' : 'FAIL',
    details: `${requiredList.length - missingCount}/${requiredList.length} present`,
  });

  // Gate 2: CNAME & Deploy Mode
  const cnamePath = path.join(opts.distDir, 'CNAME');
  const cnameInfo = await fileExists(cnamePath);
  let cnameOk = true;
  let cnameDetail = '';
  if (deploy.mode === 'cname') {
    if (!cnameInfo) {
      cnameOk = false;
      cnameDetail = 'Missing CNAME';
      failures.push(`[CNAME Hygiene] Missing dist/CNAME for "${deploy.customDomain}".`);
    } else {
      const actual = (await readFile(cnamePath, 'utf8')).trim();
      if (actual !== deploy.customDomain) {
        cnameOk = false;
        cnameDetail = `Mismatch ("${actual}")`;
        failures.push(`[CNAME Hygiene] dist/CNAME is "${actual}", expected "${deploy.customDomain}".`);
      } else {
        cnameDetail = `CNAME = ${actual} (cname mode)`;
      }
    }
  } else {
    if (cnameInfo) {
      cnameOk = false;
      cnameDetail = 'Unexpected CNAME in ghpages mode';
      failures.push('[CNAME Hygiene] dist/CNAME MUST NOT exist in ghpages mode.');
    } else {
      cnameDetail = `No CNAME, basePath="${deploy.basePath || '/'}" (ghpages)`;
    }
  }
  summaryRows.push({ gate: '2. CNAME & Deploy Mode', status: cnameOk ? 'PASS' : 'FAIL', details: cnameDetail });

  // Gate 3: API JSON, 7 Tank/Containment Standards & Sitemap
  const jsonApiFiles = allFiles.filter((f) => f.relPath.startsWith('api/') && f.relPath.endsWith('.json'));
  let apiErrors = 0;
  let matchedStandards = 0;
  for (const jf of jsonApiFiles) {
    try {
      const parsed = JSON.parse(await readFile(jf.fullPath, 'utf8'));
      if (jf.relPath === 'api/standards.json' || jf.relPath === 'api/tank-standards.json') {
        const codes = new Set((parsed.standards || []).map((s) => String(s.code || '').trim()));
        const missing = REQUIRED_STANDARD_CODES.filter((c) => !codes.has(c));
        if (jf.relPath === 'api/standards.json') matchedStandards = REQUIRED_STANDARD_CODES.length - missing.length;
        if (missing.length > 0) {
          apiErrors++;
          failures.push(`[API Tank Standards] dist/${jf.relPath} missing required standard(s): ${missing.join(', ')}`);
        }
      }
    } catch (err) {
      apiErrors++;
      failures.push(`[API JSON] Invalid JSON in dist/${jf.relPath}: ${err.message}`);
    }
  }

  let sitemapUrlCount = 0;
  const sitemapPath = path.join(opts.distDir, 'sitemap.xml');
  if (await fileExists(sitemapPath)) {
    const xml = await readFile(sitemapPath, 'utf8');
    const locRegex = /<loc\b[^>]*>([\s\S]*?)<\/loc>/gi;
    let m;
    while ((m = locRegex.exec(xml)) !== null) {
      sitemapUrlCount++;
      const loc = m[1].trim();
      if (!loc.startsWith(`${deploy.siteUrl}/`) && loc !== deploy.siteUrl) {
        apiErrors++;
        failures.push(`[Sitemap] URL "${loc}" mismatches expected siteUrl "${deploy.siteUrl}".`);
      }
    }
    if (sitemapUrlCount === 0) {
      apiErrors++;
      failures.push('[Sitemap] Zero <loc> URLs found.');
    }
  }
  summaryRows.push({
    gate: '3. API JSON & Sitemap',
    status: apiErrors === 0 ? 'PASS' : 'FAIL',
    details: `${jsonApiFiles.length} API JSONs valid, ${matchedStandards}/${REQUIRED_STANDARD_CODES.length} standards, ${sitemapUrlCount} sitemap URLs`,
  });

  // Gate 4, 5 & 7: HTML SEO/GEO, JSON-LD, Internal Links, Local Media
  let htmlMetaErrors = 0;
  let totalJsonLdBlocks = 0;
  let sameAsViolations = 0;
  let internalRefsChecked = 0;
  let brokenInternalRefs = 0;
  let imgChecked = 0;
  let hotlinkImgs = 0;
  let missingImgFiles = 0;
  let missingImgAlts = 0;

  for (const htmlFile of htmlFiles) {
    const rawHtml = await readFile(htmlFile.fullPath, 'utf8');
    const strippedHtml = stripScriptsStylesComments(rawHtml);

    const leftoverTokens = strippedHtml.match(/\{\{[A-Z0-9_]+\}\}/g);
    if (leftoverTokens?.length) {
      htmlMetaErrors++;
      failures.push(`[HTML] dist/${htmlFile.relPath} has unresolved token(s): ${[...new Set(leftoverTokens)].join(', ')}`);
    }
    if (/<ul\b[^>]*>\s*<ul\b/i.test(strippedHtml)) {
      htmlMetaErrors++;
      failures.push(`[HTML] dist/${htmlFile.relPath} contains invalid nested <ul><ul>.`);
    }

    const decodeBasicEntities = (s) =>
      String(s || '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");

    const titleMatch = strippedHtml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    if (!titleMatch || !titleMatch[1].trim()) {
      htmlMetaErrors++;
      failures.push(`[HTML Meta] dist/${htmlFile.relPath} missing non-empty <title>.`);
    } else {
      const decodedTitle = decodeBasicEntities(titleMatch[1].trim());
      if (decodedTitle.length > 65) {
        htmlMetaErrors++;
        failures.push(`[HTML Meta] dist/${htmlFile.relPath} <title> exceeds 65 chars (${decodedTitle.length}): "${decodedTitle}".`);
      }
    }

    const metaTags = extractTags(strippedHtml, 'meta');
    const linkTags = extractTags(strippedHtml, 'link');
    const anchorTags = extractTags(strippedHtml, 'a');
    const imgTags = extractTags(strippedHtml, 'img');
    const scriptTags = extractTags(rawHtml, 'script');

    const descMeta = metaTags.find((m) => (m.name || '').toLowerCase() === 'description');
    if (!descMeta || !(descMeta.content || '').trim()) {
      htmlMetaErrors++;
      failures.push(`[HTML Meta] dist/${htmlFile.relPath} missing <meta name="description">.`);
    } else {
      const decodedDesc = decodeBasicEntities(descMeta.content.trim());
      if (decodedDesc.length > 160) {
        htmlMetaErrors++;
        failures.push(`[HTML Meta] dist/${htmlFile.relPath} <meta name="description"> exceeds 160 chars (${decodedDesc.length}).`);
      }
    }
    const refMeta = metaTags.find((m) => (m.name || '').toLowerCase() === 'referrer');
    if (!refMeta || (refMeta.content || '').toLowerCase() !== 'strict-origin-when-cross-origin') {
      htmlMetaErrors++;
      failures.push(`[HTML Meta] dist/${htmlFile.relPath} missing <meta name="referrer" content="strict-origin-when-cross-origin">.`);
    }
    if (htmlFile.relPath === '404.html') {
      const robotsMeta = metaTags.find((m) => (m.name || '').toLowerCase() === 'robots');
      if (!robotsMeta || !/noindex/i.test(robotsMeta.content || '')) {
        htmlMetaErrors++;
        failures.push('[HTML Meta] dist/404.html must include <meta name="robots" content="noindex, follow">.');
      }
    }

    const canonicalLink = linkTags.find((l) => (l.rel || '').toLowerCase().split(/\s+/).includes('canonical'));
    if (!canonicalLink || !(canonicalLink.href || '').trim()) {
      htmlMetaErrors++;
      failures.push(`[HTML Meta] dist/${htmlFile.relPath} missing <link rel="canonical">.`);
    } else if (!canonicalLink.href.startsWith(deploy.siteUrl)) {
      htmlMetaErrors++;
      failures.push(`[HTML Meta] dist/${htmlFile.relPath} canonical "${canonicalLink.href}" does not start with "${deploy.siteUrl}".`);
    }

    const mdLink = linkTags.find(
      (l) => (l.rel || '').toLowerCase().split(/\s+/).includes('alternate') && (l.type || '').toLowerCase() === 'text/markdown'
    );
    if (!mdLink || !(mdLink.href || '').trim()) {
      htmlMetaErrors++;
      failures.push(`[HTML GEO] dist/${htmlFile.relPath} missing <link rel="alternate" type="text/markdown">.`);
    }

    const describedByLink = linkTags.find((l) => (l.rel || '').toLowerCase().split(/\s+/).includes('describedby'));
    if (!describedByLink || !(describedByLink.href || '').endsWith('/llms.txt')) {
      htmlMetaErrors++;
      failures.push(`[HTML GEO] dist/${htmlFile.relPath} missing <link rel="describedby" href=".../llms.txt">.`);
    }

    // JSON-LD parse & anti-PBN sameAs check
    const jsonLdBlocks = extractJsonLdBlocks(rawHtml);
    if (jsonLdBlocks.length === 0) {
      htmlMetaErrors++;
      failures.push(`[JSON-LD] dist/${htmlFile.relPath} has zero application/ld+json blocks.`);
    }
    for (let i = 0; i < jsonLdBlocks.length; i++) {
      totalJsonLdBlocks++;
      try {
        const parsed = JSON.parse(jsonLdBlocks[i]);
        const rawLdStr = JSON.stringify(parsed);
        if (/"@type"\s*:\s*"Product"/i.test(rawLdStr)) {
          htmlMetaErrors++;
          failures.push(`[JSON-LD — GSC Product Guard] dist/${htmlFile.relPath} emits bare @type:Product.`);
        }
        const checkImgMeta = (node) => {
          if (Array.isArray(node)) { node.forEach(checkImgMeta); return; }
          if (!node || typeof node !== 'object') return;
          const ts = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
          if (ts.includes('ImageObject')) {
            for (const f of ['contentUrl', 'license', 'acquireLicensePage', 'creditText', 'copyrightNotice', 'creator']) {
              if (!node[f]) {
                htmlMetaErrors++;
                failures.push(`[JSON-LD — Image Metadata] dist/${htmlFile.relPath} ImageObject missing "${f}".`);
              }
            }
          }
          Object.values(node).forEach(checkImgMeta);
        };
        checkImgMeta(parsed);
        const graphNodes = Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed];
        const isoTzRe = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/;
        for (const gn of graphNodes) {
          if (gn['@type'] === 'TechArticle') {
            if (!gn.image) {
              htmlMetaErrors++;
              failures.push(`[JSON-LD] dist/${htmlFile.relPath} TechArticle missing image.`);
            }
            if (!isoTzRe.test(String(gn.datePublished || '')) || !isoTzRe.test(String(gn.dateModified || ''))) {
              htmlMetaErrors++;
              failures.push(`[JSON-LD] dist/${htmlFile.relPath} TechArticle datePublished/dateModified missing ISO-8601 timezone offset.`);
            }
          }
          const types = Array.isArray(gn['@type']) ? gn['@type'] : [gn['@type']];
          if (types.includes('Manufacturer')) {
            if (!gn.image) {
              htmlMetaErrors++;
              failures.push(`[JSON-LD] dist/${htmlFile.relPath} Manufacturer missing image property.`);
            }
            if (gn.parentOrganization && !gn.parentOrganization.image) {
              htmlMetaErrors++;
              failures.push(`[JSON-LD] dist/${htmlFile.relPath} parentOrganization Manufacturer missing image property.`);
            }
          }
          if (gn['@type'] === 'BreadcrumbList') {
            const items = gn.itemListElement || [];
            if (items.length < 2) {
              htmlMetaErrors++;
              failures.push(`[JSON-LD] dist/${htmlFile.relPath} BreadcrumbList has < 2 items.`);
            }
            for (const li of items) {
              if (String(li.item || '').includes('#')) {
                htmlMetaErrors++;
                failures.push(`[JSON-LD] dist/${htmlFile.relPath} BreadcrumbList item has #hash anchor.`);
              }
            }
          }
        }
        for (const u of collectSameAsUrls(parsed)) {
          if (isPbnSiblingDomain(u, SIBLING_XICHENG_DOMAINS)) {
            sameAsViolations++;
            failures.push(`[Redline PBN] dist/${htmlFile.relPath} JSON-LD sameAs contains forbidden XICHENG sibling domain "${u}".`);
          }
        }
      } catch (err) {
        htmlMetaErrors++;
        failures.push(`[JSON-LD] Invalid JSON-LD block #${i + 1} in dist/${htmlFile.relPath}: ${err.message}`);
      }
    }

    // Gate 5: Internal links & script/link/img assets
    const refsToCheck = [];
    for (const a of anchorTags) if (a.href) refsToCheck.push({ attr: 'href', rawRef: a.href });
    for (const l of linkTags) if (l.href) refsToCheck.push({ attr: 'link[href]', rawRef: l.href });
    for (const sc of scriptTags) if (sc.src) refsToCheck.push({ attr: 'script[src]', rawRef: sc.src });
    for (const im of imgTags) if (im.src) refsToCheck.push({ attr: 'img[src]', rawRef: im.src });

    for (const item of refsToCheck) {
      const res = await checkInternalRef({ rawRef: item.rawRef, htmlRelPath: htmlFile.relPath, distDir: opts.distDir, deploy });
      if (res.checked) {
        internalRefsChecked++;
        if (!res.ok) {
          brokenInternalRefs++;
          failures.push(`[Internal Links] dist/${htmlFile.relPath} (${item.attr}): ${res.reason}`);
        }
      }
    }

    // Gate 7: Local Media Hygiene
    for (const im of imgTags) {
      imgChecked++;
      const src = (im.src || '').trim();
      const alt = (im.alt || '').trim();
      if (!alt) {
        missingImgAlts++;
        failures.push(`[Media Hygiene] dist/${htmlFile.relPath} has <img> with empty alt (src="${src}").`);
      }
      if (!src) {
        missingImgFiles++;
        failures.push(`[Media Hygiene] dist/${htmlFile.relPath} has <img> with empty src.`);
        continue;
      }
      if (/^(?:https?:)?\/\//i.test(src)) {
        hotlinkImgs++;
        failures.push(`[Media Hygiene] dist/${htmlFile.relPath} has external <img> hotlink "${src}".`);
        continue;
      }
      if (/^data:/i.test(src)) continue;
      const res = await checkInternalRef({ rawRef: src, htmlRelPath: htmlFile.relPath, distDir: opts.distDir, deploy });
      if (!res.ok || !res.resolved || res.resolved.info.size === 0) {
        missingImgFiles++;
        failures.push(`[Media Hygiene] dist/${htmlFile.relPath} local <img> missing or empty: "${src}".`);
      }
    }
  }

  summaryRows.push({
    gate: '4. HTML SEO/GEO & JSON-LD',
    status: htmlMetaErrors === 0 ? 'PASS' : 'FAIL',
    details: `${htmlFiles.length} HTML pages, ${totalJsonLdBlocks} JSON-LD blocks valid`,
  });

  summaryRows.push({
    gate: '5. Internal Links & Assets',
    status: brokenInternalRefs === 0 ? 'PASS' : 'FAIL',
    details: `${internalRefsChecked} internal refs checked, ${brokenInternalRefs} broken`,
  });

  // Gate 6: Permanent Redline Security Scan
  let redlineHits = 0;
  let scannedTextFiles = 0;
  for (const f of allFiles) {
    if (!isTextFile(f.relPath)) continue;
    scannedTextFiles++;
    const content = await readFile(f.fullPath, 'utf8');
    for (const rule of PERMANENT_REDLINE_RULES) {
      rule.regex.lastIndex = 0;
      const match = rule.regex.exec(content);
      if (match) {
        redlineHits++;
        failures.push(`[Redline Leak] dist/${f.relPath} matched "${rule.label}" -> "${match[0]}"`);
      }
    }
  }

  summaryRows.push({
    gate: '6. Redline Security Gate',
    status: redlineHits === 0 && sameAsViolations === 0 ? 'PASS' : 'FAIL',
    details: `${scannedTextFiles} files scanned, ${redlineHits} leak hits, ${sameAsViolations} sameAs violations`,
  });

  summaryRows.push({
    gate: '7. Media Hygiene & Local Assets',
    status: hotlinkImgs === 0 && missingImgFiles === 0 && missingImgAlts === 0 ? 'PASS' : 'FAIL',
    details: `${imgChecked} <img> checked, ${hotlinkImgs} hotlinks, ${missingImgFiles} missing files, ${missingImgAlts} missing alt`,
  });

  console.log(`\n=== GEO Self-Check Audit Report (mode=${deploy.mode}, siteUrl=${deploy.siteUrl}) ===`);
  console.log(formatTable(summaryRows));

  if (failures.length > 0) {
    console.error(`\n[geo-check] FAILED with ${failures.length} error(s):`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exitCode = 1;
  } else {
    console.log('\n[geo-check] ALL CHECKS PASSED — dist/ is ready for GitHub Pages deployment.');
  }
}

main().catch((err) => {
  console.error('[geo-check] FATAL ERROR:', err.stack || err.message);
  process.exitCode = 1;
});
