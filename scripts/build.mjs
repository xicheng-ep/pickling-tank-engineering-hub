#!/usr/bin/env node
/**
 * XICHENG EP Tank Engineering — DVS 2205 / EN 12573 Pickling & Chemical Tank Standards Hub
 * Zero-dependency Node.js (>= 18) Static Site Generator.
 *
 * Supported CLI Flags:
 *   node scripts/build.mjs                  -> uses config/site.config.json deployMode ("ghpages")
 *   node scripts/build.mjs --mode=ghpages   -> https://xicheng-ep.github.io/pickling-tank-engineering-hub (no CNAME)
 *   node scripts/build.mjs --mode=cname     -> https://specs.pickling-tank.com (emits dist/CNAME)
 *   node scripts/build.mjs --out=dist       -> optional output directory override
 */

import { mkdir, readdir, readFile, rm, stat, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const IGNORED_OS_FILES = new Set(['desktop.ini', '.ds_store', 'thumbs.db']);

const DEFAULT_FALLBACK_CONFIG = {
  deployMode: 'ghpages',
  github: { org: 'xicheng-ep', repo: 'pickling-tank-engineering-hub', branch: 'main' },
  customDomain: 'specs.pickling-tank.com',
  site: {
    id: 'pickling-tank',
    name: 'DVS 2205 Pickling, Galvanizing & Chemical Storage Tank Engineering Hub',
    shortName: 'XICHENG EP Tank Engineering',
    titleSuffix: '| XICHENG EP',
    metaTitle: 'DVS 2205 Pickling & Chemical Tank Engineering Hub | XICHENG EP',
    metaDescription: 'Open DVS 2205 & EN 12573 pickling tank sizing, 110% EPA bunding, ACGIH VS-70 rim exhaust & 25 kV/24h FAT reference by XICHENG EP LTD (pickling-tank.com).',
    eyebrow: 'Open DVS 2205 / EN 12573 Thermoplastic Tank & Containment Registry',
    tagline: 'DVS 2205-1/-2/-4/-5, EN 12573, EPA 40 CFR 264.175 & ACGIH VS-70 Standards',
    description: 'Open-access industrial thermoplastic pickling and chemical storage tank engineering reference.',
    directAnswer: 'DVS 2205 / EN 12573 thermoplastic pickling and chemical tank design reference.',
    language: 'en',
    locale: 'en_US',
    version: '1.0.0',
    license: 'CC-BY-4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    publishedDate: '2026-12-25',
    lastUpdated: '2026-12-25',
    theme: { accentColor: '#8a4b08', accentSecondary: '#334155' },
  },
  publisher: {
    name: 'XICHENG EP Tank Engineering',
    url: 'https://pickling-tank.com',
    divisionDomain: 'pickling-tank.com',
    rfqUrl: 'https://pickling-tank.com/request-a-quote/',
    flagshipUrl: 'https://plastic-xc.com',
    flagshipRfqUrl: 'https://plastic-xc.com/contact-us/',
    airHubScreenerUrl: 'https://xicheng-ep.github.io/industrial-emissions-compliance-hub/standards/',
    scrubberHubUrl: 'https://xicheng-ep.github.io/industrial-emissions-compliance-hub/standards/',
    email: 'xicheng023@outlook.com',
    telephone: '+86 189 2745 6906',
    officeHours: 'Mon–Fri, 08:00–17:00 GMT+8',
    parentOrganization: {
      name: 'XICHENG EP LTD',
      legalName: 'Shenzhen Xicheng Environmental Technology Co., Ltd. (XICHENG EP LTD)',
      url: 'https://plastic-xc.com',
      location: 'Shenzhen, Guangdong, China',
      established: '2009',
      heritageLabel: '16+ Years Direct OEM Manufacturer',
    },
  },
  verifiedMedia: [],
  companionTools: [],
  divisionDirectory: [],
  navigation: [
    { id: 'home', label: 'Overview', path: '/' },
    { id: 'standards', label: 'Tank Standards & Sizing', path: '/standards/' },
    { id: 'faq', label: 'Technical FAQ', path: '/faq/' },
    { id: 'methodology', label: 'Methodology', path: '/methodology/' },
  ],
  screenerDefaults: {
    mode: 'rect',
    lengthMm: 4500,
    widthMm: 1600,
    depthMm: 1800,
    diameterMm: 2400,
    cylHeightMm: 3600,
    acidService: 'hcl',
    specificGravity: 1.15,
    tempC: 55,
    material: 'PP-H',
    containment: 'bund-110',
    rimExhaust: 'yes',
  },
  seo: {
    indexNowKey: '55d2dcbbcfd3b7f1f8956a72a1be0001',
    ogImage: '/assets/media/og-card.jpg',
    twitterCard: 'summary_large_image',
    aiBotsAllowed: [
      'OAI-SearchBot',
      'GPTBot',
      'ChatGPT-User',
      'PerplexityBot',
      'Perplexity-User',
      'ClaudeBot',
      'Claude-SearchBot',
      'Claude-User',
      'Googlebot',
      'Google-Extended',
      'GoogleOther',
      'Bingbot',
      'Applebot',
      'Applebot-Extended',
      'Meta-ExternalAgent',
      'Meta-ExternalFetcher',
      'CCBot',
      'DuckAssistBot',
      'MistralAI-User',
      'Amazonbot',
      'YouBot',
    ],
  },
  citation: {
    title: 'XICHENG EP Tank Engineering — DVS 2205 Pickling & Chemical Storage Tank Standards Hub',
    authors: [{ familyNames: 'Tank Engineering Group', givenNames: 'XICHENG EP' }],
    keywords: ['DVS 2205', 'EN 12573', 'pickling tank', 'EPA 40 CFR 264.175', 'ACGIH VS-70'],
  },
};

// ---------------------------------------------------------------------------
// 1. CLI Argument Parsing, Config Deep Merge & URL Helpers
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = { mode: null, outDir: 'dist' };
  for (const raw of argv) {
    if (raw.startsWith('--mode=')) {
      const m = raw.slice('--mode='.length).trim().toLowerCase();
      if (m !== 'ghpages' && m !== 'cname') {
        throw new Error(`Unsupported --mode="${m}". Expected "ghpages" or "cname".`);
      }
      args.mode = m;
    } else if (raw.startsWith('--out=')) {
      args.outDir = raw.slice('--out='.length).trim() || 'dist';
    }
  }
  return args;
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function deepMerge(target, source) {
  const out = { ...target };
  if (!isPlainObject(source)) return out;
  for (const [k, v] of Object.entries(source)) {
    if (isPlainObject(v) && isPlainObject(out[k])) {
      out[k] = deepMerge(out[k], v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function ensureHttpsUrl(raw, fallback) {
  const val = String(raw || '').trim();
  if (!val) return fallback;
  if (/^https?:\/\//i.test(val)) return val.replace(/\/+$/, '');
  return `https://${val.replace(/^\/+|\/+$/g, '')}`;
}

function resolveRuntimeConfig(rawConfig, cliArgs) {
  const merged = deepMerge(DEFAULT_FALLBACK_CONFIG, rawConfig);
  const deployMode = (cliArgs.mode || merged.deployMode || 'ghpages').toLowerCase();
  const org = String(merged.github?.org || 'xicheng-ep').trim();
  const repo = String(merged.github?.repo || 'pickling-tank-engineering-hub').trim();
  const customDomain = String(merged.customDomain || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');

  let origin;
  let basePath;
  if (deployMode === 'cname') {
    if (!customDomain) throw new Error('deployMode is "cname" but customDomain is empty.');
    origin = `https://${customDomain}`;
    basePath = '';
  } else {
    origin = `https://${org}.github.io`;
    const isUserPagesRoot = repo.toLowerCase() === `${org.toLowerCase()}.github.io`;
    basePath = isUserPagesRoot ? '' : `/${repo}`;
  }

  const siteUrl = `${origin}${basePath}`;
  const repoUrl = `https://github.com/${org}/${repo}`;
  const indexNowKey = String(process.env.INDEXNOW_KEY || merged.seo?.indexNowKey || '').trim();

  merged.deployMode = deployMode;
  merged.github = { ...merged.github, org, repo, repoUrl };
  merged.customDomain = customDomain;
  merged.seo = { ...merged.seo, indexNowKey };
  merged.runtime = {
    deployMode,
    origin,
    basePath,
    siteUrl,
    emitCname: deployMode === 'cname',
    buildTimestamp: new Date().toISOString(),
  };
  return merged;
}

function makeUrlHelpers(runtime) {
  const normalizeRel = (p) => {
    if (!p || p === '/') return '/';
    return p.startsWith('/') ? p : `/${p}`;
  };
  const rel = (p) => {
    const clean = normalizeRel(p);
    if (clean === '/') return runtime.basePath ? `${runtime.basePath}/` : '/';
    return `${runtime.basePath}${clean}`;
  };
  const abs = (p) => {
    const clean = normalizeRel(p);
    if (clean === '/') return `${runtime.siteUrl}/`;
    return `${runtime.siteUrl}${clean}`;
  };
  return { rel, abs };
}

// ---------------------------------------------------------------------------
// 2. Filesystem & Escaping Utilities
// ---------------------------------------------------------------------------

async function pathExists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function readTextOptional(filePath) {
  try {
    return await readFile(filePath, 'utf8');
  } catch {
    return null;
  }
}

async function readJsonFile(filePath, fallback = null) {
  const txt = await readTextOptional(filePath);
  if (txt === null) {
    if (fallback !== null) return fallback;
    throw new Error(`Required JSON file not found: ${filePath}`);
  }
  return JSON.parse(txt);
}

async function copyDirRecursive(srcDir, destDir) {
  if (!(await pathExists(srcDir))) return 0;
  await mkdir(destDir, { recursive: true });
  const entries = await readdir(srcDir, { withFileTypes: true });
  let count = 0;
  for (const entry of entries) {
    if (IGNORED_OS_FILES.has(entry.name.toLowerCase())) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      count += await copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      await copyFile(srcPath, destPath);
      count += 1;
    }
  }
  return count;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonForHtmlScript(obj) {
  return JSON.stringify(obj, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function slugify(text) {
  return (
    String(text ?? '')
      .toLowerCase()
      .replace(/<[^>]*>/g, '')
      .replace(/&[a-z0-9#]+;/gi, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function csvCell(val) {
  const s = String(val ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toRfc822Date(isoDate) {
  const d = new Date(isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? `${isoDate}T00:00:00Z` : isoDate || Date.now());
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

function parseNumericSafe(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/,/g, '').trim();
    if (/^-?\d+(\.\d+)?$/.test(cleaned)) return Number(cleaned);
  }
  return null;
}

function formatTempDisplay(val) {
  const s = String(val ?? '').trim();
  if (!s) return '—';
  if (/°\s*C/i.test(s) || /^N\/A\b/i.test(s) || /[a-z]/i.test(s)) return s;
  return `${s} °C`;
}

function formatVolumeDisplay(val) {
  const num = parseNumericSafe(val);
  if (num !== null) {
    const gal = Math.round(num * 264.172);
    return `${num.toLocaleString('en-US', { maximumFractionDigits: 1 })} m³ (${gal.toLocaleString('en-US')} gal)`;
  }
  const s = String(val ?? '').trim();
  return s || '—';
}

function formatRimExhaustDisplay(val) {
  const num = parseNumericSafe(val);
  if (num !== null) {
    if (num <= 0) return 'Closed / Vent Scrubber';
    const cfm = Math.round(num * 0.588578);
    return `${num.toLocaleString('en-US')} m³/h (${cfm.toLocaleString('en-US')} CFM)`;
  }
  const s = String(val ?? '').trim();
  return s || 'Closed / Vent Scrubber';
}

function resolveRootRelativeMarkdownLinks(markdownBody, urlHelpers) {
  return String(markdownBody || '').replace(/(!?\[[^\]]*\]\()(\/(?!\/)[^)\s]+)([^)]*\))/g, (_, prefix, relPath, suffix) => {
    return `${prefix}${urlHelpers.abs(relPath)}${suffix}`;
  });
}

function renderTemplate(templateStr, tokens, templateLabel = '') {
  return templateStr.replace(/\{\{([A-Z0-9_]+)\}\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(tokens, key)) {
      return String(tokens[key] ?? '');
    }
    console.warn(`[warn] Unresolved placeholder ${match} in ${templateLabel || 'template'}`);
    return '';
  });
}

// ---------------------------------------------------------------------------
// 3. Built-in YAML Frontmatter & GFM Markdown-to-HTML Parser
// ---------------------------------------------------------------------------

function unquoteYamlScalar(raw) {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    const inner = s.slice(1, -1);
    return s.startsWith('"')
      ? inner.replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\')
      : inner.replace(/''/g, "'");
  }
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~') return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

function parseFrontmatter(rawMarkdown) {
  const normalized = rawMarkdown.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: normalized };

  const lines = match[1].split('\n');
  const data = {};
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) {
      i++;
      continue;
    }
    const kvMatch = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kvMatch) {
      i++;
      continue;
    }
    const key = kvMatch[1];
    const rest = kvMatch[2].trim();

    if (rest === '>' || rest === '|' || rest === '>-' || rest === '|-') {
      const isLiteral = rest.startsWith('|');
      const blockLines = [];
      i++;
      while (i < lines.length && (/^\s+/.test(lines[i]) || lines[i].trim() === '')) {
        blockLines.push(lines[i].replace(/^\s{2}/, ''));
        i++;
      }
      data[key] = (isLiteral ? blockLines.join('\n') : blockLines.map((l) => l.trim()).join(' ')).trim();
      continue;
    }

    if (rest === '') {
      const list = [];
      i++;
      while (i < lines.length) {
        const listMatch = lines[i].match(/^\s*-\s+(.*)$/);
        if (listMatch) {
          list.push(unquoteYamlScalar(listMatch[1]));
          i++;
        } else if (lines[i].trim() === '') {
          i++;
        } else {
          break;
        }
      }
      data[key] = list.length > 0 ? list : '';
      continue;
    }

    if (rest.startsWith('[') && rest.endsWith(']')) {
      const inner = rest.slice(1, -1).trim();
      if (!inner) {
        data[key] = [];
      } else {
        const items = [];
        let cur = '';
        let inQuote = null;
        for (let c = 0; c < inner.length; c++) {
          const ch = inner[c];
          if ((ch === '"' || ch === "'") && inner[c - 1] !== '\\') {
            if (!inQuote) inQuote = ch;
            else if (inQuote === ch) inQuote = null;
            cur += ch;
          } else if (ch === ',' && !inQuote) {
            items.push(unquoteYamlScalar(cur));
            cur = '';
          } else {
            cur += ch;
          }
        }
        if (cur.trim()) items.push(unquoteYamlScalar(cur));
        data[key] = items;
      }
      i++;
      continue;
    }

    data[key] = unquoteYamlScalar(rest);
    i++;
  }

  return { data, body: match[2] };
}

function parseInlineMarkdown(text, urlHelpers) {
  if (!text) return '';
  const codeTokens = [];
  let s = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  s = escapeHtml(s);

  const mediaTokens = [];
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, alt, src, title) => {
    const resolvedSrc = src.startsWith('/') && !src.startsWith('//') ? urlHelpers.rel(src) : src;
    const titleAttr = title ? ` title="${title}"` : '';
    const idx = mediaTokens.length;
    mediaTokens.push(`<img src="${resolvedSrc}" alt="${alt}"${titleAttr} loading="lazy">`);
    return `\u0000MEDIA${idx}\u0000`;
  });

  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, label, href, title) => {
    const isExternal = /^https?:\/\//i.test(href);
    const resolvedHref = href.startsWith('/') && !href.startsWith('//') ? urlHelpers.rel(href) : href;
    const titleAttr = title ? ` title="${title}"` : '';
    const relAttr = isExternal ? ' rel="noopener noreferrer"' : '';
    const idx = mediaTokens.length;
    mediaTokens.push(`<a href="${resolvedHref}"${titleAttr}${relAttr}>${label}</a>`);
    return `\u0000MEDIA${idx}\u0000`;
  });

  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(>])\*([^*\n]+)\*(?=[\s.,;:!?<)]|$)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[\s(>])_([^_\n]+)_(?=[\s.,;:!?<)]|$)/g, '$1<em>$2</em>');

  s = s.replace(/\u0000MEDIA(\d+)\u0000/g, (_, i) => mediaTokens[Number(i)]);
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeTokens[Number(i)]);
  return s;
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (trimmed[i] === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += trimmed[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isTableSeparatorLine(line) {
  if (!line || !line.includes('-')) return false;
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseTableAlignments(line) {
  return splitTableRow(line).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return '';
  });
}

function renderMarkdown(markdown, urlHelpers) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const htmlParts = [];
  const headings = [];
  const usedIds = new Map();

  const nextHeadingId = (rawText) => {
    const plain = rawText
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_~]/g, '');
    const base = slugify(plain);
    const seen = usedIds.get(base) || 0;
    usedIds.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen + 1}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const fenceMatch = line.match(/^```([A-Za-z0-9_-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1];
      const codeLines = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const classAttr = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      htmlParts.push(`<pre><code${classAttr}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
      htmlParts.push('<hr>');
      i++;
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawText = headingMatch[2].replace(/\s+#+\s*$/, '').trim();
      const id = nextHeadingId(rawText);
      const rendered = parseInlineMarkdown(rawText, urlHelpers);
      const plainText = rawText
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[*_~]/g, '');
      if (level >= 2 && level <= 4) headings.push({ level, id, text: plainText });
      htmlParts.push(`<h${level} id="${escapeHtml(id)}">${rendered}</h${level}>`);
      i++;
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headers = splitTableRow(line);
      const alignments = parseTableAlignments(lines[i + 1]);
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        bodyRows.push(splitTableRow(lines[i]));
        i++;
      }
      const thead = headers
        .map((cell, idx) => {
          const align = alignments[idx] ? ` style="text-align:${alignments[idx]}"` : '';
          return `<th scope="col"${align}>${parseInlineMarkdown(cell, urlHelpers)}</th>`;
        })
        .join('');
      const tbody = bodyRows
        .map((row) => {
          const tds = headers
            .map((_, idx) => {
              const align = alignments[idx] ? ` style="text-align:${alignments[idx]}"` : '';
              return `<td${align}>${parseInlineMarkdown(row[idx] ?? '', urlHelpers)}</td>`;
            })
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('\n');
      htmlParts.push(
        `<div class="spec-table-wrap"><table class="spec-table"><thead><tr>${thead}</tr></thead><tbody>\n${tbody}\n</tbody></table></div>`
      );
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const inner = renderMarkdown(quoteLines.join('\n'), urlHelpers).html;
      htmlParts.push(`<blockquote>${inner}</blockquote>`);
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        let itemText = lines[i].replace(/^\s*[-*+]\s+/, '').trim();
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*[-*+]\s+/.test(lines[i])) {
          itemText += ' ' + lines[i].trim();
          i++;
        }
        items.push(`<li>${parseInlineMarkdown(itemText, urlHelpers)}</li>`);
      }
      htmlParts.push(`<ul>\n${items.join('\n')}\n</ul>`);
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        let itemText = lines[i].replace(/^\s*\d+\.\s+/, '').trim();
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*\d+\.\s+/.test(lines[i])) {
          itemText += ' ' + lines[i].trim();
          i++;
        }
        items.push(`<li>${parseInlineMarkdown(itemText, urlHelpers)}</li>`);
      }
      htmlParts.push(`<ol>\n${items.join('\n')}\n</ol>`);
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      htmlParts.push(`<p>${parseInlineMarkdown(paraLines.join(' '), urlHelpers)}</p>`);
    }
  }

  return { html: htmlParts.join('\n\n'), headings };
}

// ---------------------------------------------------------------------------
// 4. Data Normalizers
// ---------------------------------------------------------------------------

function buildManufacturerAttribution(config) {
  const pub = config.publisher;
  const parent = pub.parentOrganization || {};
  const net = parent.manufacturingNetwork || {};
  const track = parent.trackRecord || {};
  return {
    division: pub.name,
    divisionUrl: pub.url,
    rfqUrl: pub.rfqUrl,
    parentManufacturer: `${parent.name || 'XICHENG EP LTD'} (${parent.legalName || 'Shenzhen Xicheng Environmental Technology Co., Ltd.'} / ${parent.chineseLegalName || '深圳市熙诚环保科技有限公司'})`,
    flagshipUrl: parent.url || 'https://plastic-xc.com',
    founded: parent.established || '2009',
    productionNetwork: net.summary || '4 China bases + 30+ domestic factories + 2 Vietnam branches',
    fabricationEnvelope:
      '0.2–80 m³ DVS 2205 / EN 12573 rectangular pickling, galvanizing, plating & vertical cylindrical acid storage tanks, 110% EPA 40 CFR 264.175 bunds & ACGIH VS-70 rim-exhaust hoods',
    certificationsCount: parent.certificationsCount || 11,
    leadTime: track.standardLeadTime || '15–30 working days',
    moq: track.moq || '1 Set',
    contactEmail: pub.email,
    contactPhone: pub.telephone,
  };
}

function fitMetaLength(text, maxLen) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const trimmed = (lastSpace > Math.floor(maxLen * 0.65) ? cut.slice(0, lastSpace) : cut).replace(/[,;:\-–—]+$/, '');
  return `${trimmed}…`;
}

function normalizeStandardsData(raw, config) {
  const isArr = Array.isArray(raw);
  const rawList = isArr ? raw : Array.isArray(raw?.standards) ? raw.standards : [];
  const standards = rawList.map((s) => ({
    code: String(s.code ?? '').trim(),
    name: String(s.name ?? '').trim(),
    issuingBody: String(s.issuingBody ?? s.authority ?? '').trim(),
    region: String(s.region ?? 'International').trim(),
    scope: String(s.scope ?? '').trim(),
    designBasis: String(s.designBasis ?? '').trim(),
    typicalRange: String(s.typicalRange ?? '').trim(),
    weldOrSafetyFactor: String(s.weldOrSafetyFactor ?? s.safetyFactor ?? '').trim(),
    tempCeilingC: s.tempCeilingC ?? s.temperatureRangeC ?? '—',
    inspectionAndFat: String(s.inspectionAndFat ?? s.fatRequirement ?? '').trim(),
    keyRedFlag: String(s.keyRedFlag ?? s.criticalCaveat ?? '').trim(),
    sourceUrl: String(s.sourceUrl ?? '').trim(),
    sitePermitCaveat: String(s.sitePermitCaveat ?? '').trim(),
  }));

  const extraKeys = {};
  if (!isArr && isPlainObject(raw)) {
    for (const [k, v] of Object.entries(raw)) {
      if (!['datasetVersion', 'lastVerified', 'disclaimer', 'standards'].includes(k)) {
        extraKeys[k] = v;
      }
    }
  }

  return {
    datasetVersion: String((!isArr && raw?.datasetVersion) || '1.1.0'),
    lastVerified: String((!isArr && raw?.lastVerified) || config.site.lastUpdated),
    manufacturerAttribution: (!isArr && raw?.manufacturerAttribution) || buildManufacturerAttribution(config),
    disclaimer: String(
      (!isArr && raw?.disclaimer) ||
        'Engineering screening reference compiled by XICHENG EP Tank Engineering (pickling-tank.com / plastic-xc.com) from published DVS 2205, EN 12573, EPA 40 CFR 264.175, and ACGIH VS-70 guidelines. Always validate chemical compatibility against DVS 2205-1 Supplement / DIN 8078 tables and confirm structural finite-element calculations with certified drawings.'
    ),
    standardCount: standards.length,
    standardCodes: standards.map((s) => s.code),
    standards,
    ...extraKeys,
  };
}

function normalizeBenchmarksData(raw, config) {
  const rawList = Array.isArray(raw) ? raw : Array.isArray(raw?.benchmarks) ? raw.benchmarks : [];
  const benchmarks = rawList.map((b, idx) => ({
    id: String(b.id ?? `TNK-${String(idx + 1).padStart(2, '0')}`),
    title: String(b.title ?? b.scenario ?? '').trim(),
    application: String(b.application ?? b.category ?? 'Industrial Pickling').trim(),
    geometry: String(b.geometry ?? 'Rectangular').trim(),
    dimensionsMm: String(b.dimensionsMm ?? b.dimensions ?? '').trim(),
    workingVolumeM3: b.workingVolumeM3 ?? b.volumeM3 ?? '',
    acidService: String(b.acidService ?? b.chemicalService ?? '').trim(),
    operatingTempC: b.operatingTempC ?? '',
    shellMaterial: String(b.shellMaterial ?? b.material ?? '').trim(),
    containmentSpec: String(b.containmentSpec ?? b.bundSpec ?? '').trim(),
    rimExhaustM3h: b.rimExhaustM3h ?? b.exhaustAirflowM3h ?? 0,
    governingStandard: String(b.governingStandard ?? '').trim(),
    shippingClass: String(b.shippingClass ?? b.shippingNote ?? '').trim(),
    keyEngineeringNote: String(b.keyEngineeringNote ?? b.notes ?? '').trim(),
  }));

  return {
    datasetVersion: String((!Array.isArray(raw) && raw?.datasetVersion) || '1.1.0'),
    lastVerified: String((!Array.isArray(raw) && raw?.lastVerified) || config.site.lastUpdated),
    manufacturerAttribution: (!Array.isArray(raw) && raw?.manufacturerAttribution) || buildManufacturerAttribution(config),
    count: benchmarks.length,
    benchmarks,
  };
}

function normalizeFaqsData(raw, config) {
  const rawList = Array.isArray(raw) ? raw : Array.isArray(raw?.faqs) ? raw.faqs : [];
  const faqs = rawList.map((f, idx) => ({
    id: String(f.id ?? `faq-${idx + 1}`),
    category: String(f.category ?? 'General').trim(),
    question: String(f.question ?? '').trim(),
    directAnswer: String(f.directAnswer ?? f.answer ?? '').trim(),
    detail: String(f.detail ?? '').trim(),
    standardsCited: Array.isArray(f.standardsCited) ? f.standardsCited.map(String) : [],
  }));
  return {
    datasetVersion: String((!Array.isArray(raw) && raw?.datasetVersion) || '2026.1'),
    lastVerified: String((!Array.isArray(raw) && raw?.lastVerified) || config.site.lastUpdated),
    count: faqs.length,
    faqs,
  };
}

function normalizeGlossaryData(raw, config) {
  const rawList = Array.isArray(raw) ? raw : Array.isArray(raw?.terms) ? raw.terms : [];
  const terms = rawList.map((t) => ({
    id: slugify(t.id || t.term || 'term'),
    term: String(t.term ?? '').trim(),
    symbol: String(t.symbol ?? '').trim(),
    unit: String(t.unit ?? '').trim(),
    definition: String(t.definition ?? '').trim(),
    note: String(t.note ?? '').trim(),
  }));
  return {
    datasetVersion: String((!Array.isArray(raw) && raw?.datasetVersion) || '2026.1'),
    lastVerified: String((!Array.isArray(raw) && raw?.lastVerified) || config.site.lastUpdated),
    count: terms.length,
    terms,
  };
}

async function loadArticles(articlesDir, urlHelpers, config) {
  if (!(await pathExists(articlesDir))) return [];
  const entries = (await readdir(articlesDir))
    .filter((f) => f.toLowerCase().endsWith('.md'))
    .sort((a, b) => a.localeCompare(b));

  const articles = [];
  for (const filename of entries) {
    const raw = await readFile(path.join(articlesDir, filename), 'utf8');
    const { data, body } = parseFrontmatter(raw);
    const derivedSlug = filename.replace(/^\d+-/, '').replace(/\.md$/i, '');
    const slug = slugify(data.slug || derivedSlug);
    const { html, headings } = renderMarkdown(body, urlHelpers);
    const wordCount = body.trim().split(/\s+/).filter(Boolean).length;
    const readingMins = Math.max(3, Math.round(wordCount / 220));
    const datePublished = String(data.datePublished || config.site.publishedDate || config.site.lastUpdated);
    const dateModified = String(data.dateModified || datePublished);

    articles.push({
      filename,
      slug,
      relPath: `/articles/${slug}/`,
      mdRelPath: `/md/${slug}.md`,
      title: String(data.title || slug.replace(/-/g, ' ')),
      metaTitle: String(data.metaTitle || ''),
      subtitle: String(data.subtitle || ''),
      description: String(data.description || data.directAnswer || ''),
      metaDescription: String(data.metaDescription || ''),
      category: String(data.category || 'Tank Engineering'),
      datePublished,
      dateModified,
      readingTime: String(data.readingTime || `${readingMins} min read`),
      directAnswer: String(data.directAnswer || data.description || ''),
      standardsCited: Array.isArray(data.standardsCited) ? data.standardsCited.map(String) : [],
      keyTakeaways: Array.isArray(data.keyTakeaways) ? data.keyTakeaways.map(String) : [],
      diagram: String(data.diagram || ''),
      diagramCaption: String(data.diagramCaption || ''),
      rfqTopic: String(data.rfqTopic || slug),
      wordCount,
      rawBody: body.trim(),
      bodyHtml: html,
      headings,
    });
  }
  return articles;
}

// ---------------------------------------------------------------------------
// 5. HTML Fragment Builders (Bare <li> & Bare <table> — Zero Nested Wrappers)
// ---------------------------------------------------------------------------

function buildNavLinksHtml(config, urlHelpers, activePath) {
  return config.navigation
    .map((item) => {
      const href = urlHelpers.rel(item.path);
      const isActive = activePath === item.path || (item.path !== '/' && activePath.startsWith(item.path));
      const aria = isActive ? ' aria-current="page"' : '';
      const cls = isActive ? ' class="nav-link is-active"' : ' class="nav-link"';
      return `<li><a${cls} href="${escapeHtml(href)}"${aria}>${escapeHtml(item.label)}</a></li>`;
    })
    .join('\n');
}

function buildBreadcrumbHtml(crumbs, urlHelpers) {
  const items = crumbs
    .map((c, idx) => {
      const isLast = idx === crumbs.length - 1;
      if (isLast) return `<li aria-current="page"><span>${escapeHtml(c.name)}</span></li>`;
      return `<li><a href="${escapeHtml(urlHelpers.rel(c.path))}">${escapeHtml(c.name)}</a></li>`;
    })
    .join('\n');
  return `<nav class="breadcrumb" aria-label="Breadcrumb"><ol>${items}</ol></nav>`;
}

function buildFooterDivisionsHtml(config) {
  return config.divisionDirectory
    .map(
      (d) =>
        `<li><a href="${escapeHtml(d.url)}" rel="${escapeHtml(d.rel || 'nofollow noopener')}">${escapeHtml(
          d.label
        )}</a></li>`
    )
    .join('\n');
}

function buildCompanionToolsListHtml(config) {
  return config.companionTools
    .map(
      (t) =>
        `<li><a href="${escapeHtml(t.url)}" rel="noopener noreferrer"><strong>${escapeHtml(
          t.name
        )}</strong></a><span class="footer-tool-role"> — ${escapeHtml(t.role)}</span></li>`
    )
    .join('\n');
}

function buildCompanionToolsCardsHtml(config) {
  return config.companionTools
    .map(
      (t, idx) => `<article class="swiss-cell card-is-linked">
  <div class="cell-meta">
    <span>${String(idx + 1).padStart(2, '0')} · ${escapeHtml(t.role)}</span>
  </div>
  <h3 class="cell-title"><a class="card-stretched-link" href="${escapeHtml(t.url)}" rel="noopener noreferrer">${escapeHtml(t.name)}</a></h3>
  <p class="cell-excerpt">${escapeHtml(t.description)}</p>
  <div class="cell-footer">
    <span class="cell-cue">Open Companion Resource &nearr;</span>
    ${t.scopeNote ? `<span class="cell-scope-note">${escapeHtml(t.scopeNote)}</span>` : ''}
  </div>
</article>`
    )
    .join('\n');
}

function buildStatsSummaryHtml(standardsData, benchmarksData, articles, faqsData) {
  const stats = [
    { value: `${standardsData.standards.length}`, label: 'Governing Tank & Bund Codes' },
    { value: `${benchmarksData.benchmarks.length}`, label: 'Industrial Tank Benchmarks' },
    { value: `${articles.length}`, label: 'DVS 2205 Field Guides' },
    { value: `${faqsData.faqs.length}`, label: 'Verified Tank FAQs' },
  ];
  return `<div class="kpi-grid">${stats
    .map(
      (s) =>
        `<div class="kpi-card"><span class="kpi-value mono">${escapeHtml(s.value)}</span><span class="kpi-label">${escapeHtml(
          s.label
        )}</span></div>`
    )
    .join('')}</div>`;
}

const COMPACT_STANDARD_SUMMARY = {
  'DVS-2205-1': {
    scope: '25-yr creep strength K_long(T), modulus Ec(t,T) & A1–A4 factors (PE, PP-H, PVC-U, PVDF).',
    range: '25-yr creep basis; PP-H Ec drops >60% at 60°C',
    factor: 'S = 1.3–2.0 · Butt f_s 0.80 / Ext. 0.60',
    tempFat: 'PP-H 60–85°C · PVDF 120°C · MTC + DVS 2203 coupon',
  },
  'DVS-2205-2': {
    scope: 'Vertical flat-bottom atmospheric cylindrical thermoplastic acid & caustic silos.',
    range: 'Ø1,000–4,200 mm (1–80 m³) · 10–35 mm stepped wall',
    factor: 'S ≥ 1.5–2.0 · f_s 0.80 butt / 0.90 spiral',
    tempFat: '±500 Pa atm · 25 kV spark + 24h hydrostatic FAT',
  },
  'DVS-2205-4': {
    scope: 'Bolted loose/fixed thermoplastic flanged joints, nozzles & 40HQ split-tank splices.',
    range: 'DN50–DN1200 nozzles · CNC modular splice flanges',
    factor: 'PP-steel backing rings · EPDM/FKM/ePTFE gasket',
    tempFat: 'Re-torque >50°C · Shop trial fit + 24h seal test',
  },
  'DVS-2205-5': {
    scope: 'Open/lidded rectangular pickling, galvanizing & plating baths with external ribs.',
    range: '1–15 m L × 0.6–3.5 m W · 12–30 mm plate',
    factor: 'Bow δ ≤ L/300 · Steel girth ribs 300–600 mm',
    tempFat: 'PP-H ≤60–85°C · 25 kV spark + 24h L/300 FAT',
  },
  'EN-12573': {
    scope: 'Harmonized EU standard for welded static atmospheric thermoplastic tanks ≥450 L.',
    range: '0.45–100+ m³ · Atmospheric breathing vent only',
    factor: 'EN 1778 creep · EN 13067 / DVS 2212 welders',
    tempFat: 'UV-stabilized outdoors · Spark + full hydrotest',
  },
  'EPA-40CFR264.175': {
    scope: 'Statutory secondary spill containment for hazardous acid tanks & pickling trenches.',
    range: 'Net bund ≥ 1.10 × V_largest · ≥1% floor slope',
    factor: 'Integral 110% double-wall or lined concrete pit',
    tempFat: '≥72h full-acid retention · Separate bund hydrotest',
  },
  'ACGIH-VS-70': {
    scope: 'Open-surface acid pickling & plating rim-exhaust capture up to exhaust collar.',
    range: '1,000–2,750 m³/(h·m²) · Push-Pull if W > 1.2 m',
    factor: 'Slot 10 m/s · Plenum ≤5 m/s · 150–250 mm freeboard',
    tempFat: 'PP-H/PVDF hoods (zero FRP in HF) · Slot traverse',
  },
};

function buildStandardsMatrixTableHtml(standardsData, tableId = 'standards-matrix-table') {
  const rows = standardsData.standards
    .map((s) => {
      const compact = COMPACT_STANDARD_SUMMARY[s.code] || {
        scope: s.scope,
        range: s.typicalRange,
        factor: s.weldOrSafetyFactor,
        tempFat: formatTempDisplay(s.tempCeilingC),
      };
      const profileHref = `#std-${slugify(s.code)}`;
      return `<tr data-standard="${escapeHtml(s.code)}">
  <th scope="row">
    <strong class="mono">${escapeHtml(s.code)}</strong>
    <div class="table-sub">${escapeHtml(s.issuingBody.split('(')[0].trim())}</div>
    <div class="table-sub"><a href="${escapeHtml(profileHref)}">Full Profile &darr;</a></div>
  </th>
  <td>${escapeHtml(compact.scope)}</td>
  <td class="mono-cell" data-num>${escapeHtml(compact.range)}</td>
  <td class="mono-cell" data-num>${escapeHtml(compact.factor)}</td>
  <td>${escapeHtml(compact.tempFat)}</td>
</tr>`;
    })
    .join('\n');

  return `<table id="${escapeHtml(tableId)}" class="spec-table standards-table">
  <thead>
    <tr>
      <th scope="col">Code &amp; Body</th>
      <th scope="col">Governing Scope</th>
      <th scope="col">Sizing / Capture Envelope</th>
      <th scope="col">Safety / Weld Factor</th>
      <th scope="col">Temp Limit &amp; FAT Gate</th>
    </tr>
  </thead>
  <tbody>
${rows}
  </tbody>
</table>`;
}

function buildStandardsDetailCardsHtml(standardsData) {
  return standardsData.standards
    .map(
      (s, idx) => `<article class="swiss-cell code-profile-cell" id="std-${escapeHtml(slugify(s.code))}">
  <div class="cell-meta">
    <span class="mono code-index">${String(idx + 1).padStart(2, '0')} · ${escapeHtml(s.code)}</span>
    <span>${escapeHtml(s.region)}</span>
  </div>
  <h3 class="cell-title">${escapeHtml(s.name)}</h3>
  <p class="cell-excerpt">${escapeHtml(s.scope)}</p>
  <dl class="profile-kv-grid">
    <div><dt>Design Basis</dt><dd>${escapeHtml(s.designBasis)}</dd></div>
    <div><dt>Typical Envelope</dt><dd class="mono">${escapeHtml(s.typicalRange)}</dd></div>
    <div><dt>Safety / Weld Factor</dt><dd class="mono">${escapeHtml(s.weldOrSafetyFactor)}</dd></div>
    <div><dt>Temp / Creep Ceiling</dt><dd class="mono">${escapeHtml(formatTempDisplay(s.tempCeilingC))}</dd></div>
  </dl>
  <p class="profile-detail"><strong>Inspection &amp; FAT:</strong> ${escapeHtml(s.inspectionAndFat)}</p>
  <div class="profile-redflag">
    <strong>Red Flag &amp; Permit Caveat:</strong> ${escapeHtml(s.keyRedFlag)} ${escapeHtml(s.sitePermitCaveat)}${
        s.sourceUrl ? ` <a href="${escapeHtml(s.sourceUrl)}" rel="noopener noreferrer">Official Standard &nearr;</a>` : ''
      }
  </div>
</article>`
    )
    .join('\n');
}

function buildBenchmarksTableHtml(benchmarksData, tableId = 'benchmarks-table') {
  const rows = benchmarksData.benchmarks
    .map(
      (b) => `<tr id="${escapeHtml(b.id)}">
  <th scope="row">
    <span class="mono table-id">${escapeHtml(b.id)}</span>
    <strong>${escapeHtml(b.title)}</strong>
    <div class="table-sub">${escapeHtml(b.application)}</div>
  </th>
  <td class="mono-cell" data-num>
    <div>${escapeHtml(formatVolumeDisplay(b.workingVolumeM3))}</div>
    <div class="table-sub">${escapeHtml(b.geometry)} · ${escapeHtml(b.dimensionsMm.replace(/\s*\([^)]*\)/g, ''))}</div>
  </td>
  <td>
    <div>${escapeHtml(b.acidService)}</div>
    <div class="table-sub mono">${escapeHtml(formatTempDisplay(b.operatingTempC))}</div>
  </td>
  <td>
    <div>${escapeHtml(b.shellMaterial)}</div>
    <div class="table-sub">${escapeHtml(b.containmentSpec)}</div>
  </td>
  <td class="mono-cell" data-num>
    <div>${escapeHtml(formatRimExhaustDisplay(b.rimExhaustM3h))}</div>
    <div class="table-sub">${escapeHtml(b.governingStandard)}</div>
  </td>
  <td>
    <div>${escapeHtml(b.shippingClass)}</div>
    <div class="table-sub">${escapeHtml(b.keyEngineeringNote)}</div>
  </td>
</tr>`
    )
    .join('\n');

  return `<table id="${escapeHtml(tableId)}" class="spec-table benchmarks-table">
  <thead>
    <tr>
      <th scope="col">Tank Package &amp; Duty</th>
      <th scope="col">Vol. &amp; Dimensions</th>
      <th scope="col">Acid Service &amp; Temp</th>
      <th scope="col">Shell &amp; 110% Bund</th>
      <th scope="col">Rim Exhaust &amp; Code</th>
      <th scope="col">40HQ Logistics &amp; Note</th>
    </tr>
  </thead>
  <tbody>
${rows}
  </tbody>
</table>`;
}

function buildArticlesGridHtml(articles, urlHelpers) {
  return articles
    .map(
      (a, idx) => `<article class="swiss-cell card-is-linked">
  <div class="cell-meta">
    <span>${String(idx + 1).padStart(2, '0')} · ${escapeHtml(a.category)}</span>
    <time class="mono" datetime="${escapeHtml(a.dateModified)}">${escapeHtml(a.dateModified)}</time>
  </div>
  <h3 class="cell-title"><a class="card-stretched-link" href="${escapeHtml(urlHelpers.rel(a.relPath))}">${escapeHtml(a.title)}</a></h3>
  <p class="cell-excerpt">${escapeHtml(a.description || a.directAnswer)}</p>
  <div class="cell-footer">
    <span class="cell-cue">Read Tank Guide &rarr;</span>
    <span class="mono">${escapeHtml(a.readingTime)}</span>
  </div>
</article>`
    )
    .join('\n');
}

function buildFaqHtml(faqsData) {
  const counts = new Map();
  for (const item of faqsData.faqs) {
    counts.set(item.category, (counts.get(item.category) || 0) + 1);
  }
  const categoryButtons = [
    `<button type="button" class="faq-cat-btn is-active" data-faq-category="all" aria-pressed="true">All Topics (${faqsData.faqs.length})</button>`,
    ...[...counts.entries()].map(
      ([cat, n]) =>
        `<button type="button" class="faq-cat-btn" data-faq-category="${escapeHtml(cat)}" aria-pressed="false">${escapeHtml(
          cat
        )} (${n})</button>`
    ),
  ].join('\n');

  const faqItems = faqsData.faqs
    .map((f) => {
      const searchCorpus = `${f.category} ${f.question} ${f.directAnswer} ${f.detail} ${f.standardsCited.join(' ')}`.toLowerCase();
      const citedCodes = f.standardsCited.map((s) => `<span class="code-ref-item mono">${escapeHtml(s)}</span>`).join(' · ');
      return `<article class="faq-item" id="${escapeHtml(f.id)}" data-faq-item data-category="${escapeHtml(
        f.category
      )}" data-search-text="${escapeHtml(searchCorpus)}">
  <header class="faq-item-header">
    <h3 class="faq-question">${escapeHtml(f.question)}</h3>
    <span class="faq-cat-label">${escapeHtml(f.category)}</span>
  </header>
  <div class="faq-direct-answer">
    <p style="margin:0;"><strong>Direct Answer:</strong> ${escapeHtml(f.directAnswer)}</p>
  </div>
  ${f.detail ? `<div class="faq-detail"><p style="margin:0;">${escapeHtml(f.detail)}</p></div>` : ''}
  ${citedCodes ? `<footer class="faq-standards"><span class="code-ref-label">Standards Cited:</span> ${citedCodes}</footer>` : ''}
</article>`;
    })
    .join('\n');

  return { categoryButtons, faqItems };
}

function buildGlossaryDlHtml(glossaryData) {
  if (!glossaryData.terms.length) return '<p class="muted">No glossary entries loaded yet.</p>';
  const entries = glossaryData.terms
    .map(
      (t) => `<div class="glossary-entry" id="${escapeHtml(t.id)}">
  <dt>
    <span class="glossary-term">${escapeHtml(t.term)}</span>
    <span class="glossary-units mono">${t.symbol ? `<code>${escapeHtml(t.symbol)}</code>` : ''}${t.symbol && t.unit ? ' · ' : ''}${t.unit ? escapeHtml(t.unit) : ''}</span>
  </dt>
  <dd>
    <p style="margin:0;">${escapeHtml(t.definition)}</p>
    ${t.note ? `<p class="glossary-note">${escapeHtml(t.note)}</p>` : ''}
  </dd>
</div>`
    )
    .join('\n');
  return `<dl class="glossary-grid">\n${entries}\n</dl>`;
}

function buildApiEndpointsTableHtml(urlHelpers) {
  const endpoints = [
    { path: '/llms.txt', format: 'Markdown Index', purpose: 'llmstxt.org-compliant directory for AI search & procurement agents' },
    { path: '/llms-full.txt', format: 'Plain Text / Markdown', purpose: 'Single-file compiled DVS 2205 tank & containment corpus' },
    { path: '/md/index.md', format: 'text/markdown', purpose: 'AI Markdown twin of the hub overview and master index' },
    { path: '/md/standards.md', format: 'text/markdown', purpose: 'AI Markdown twin of the 7 governing tank, bunding & rim-exhaust standards' },
    { path: '/api/standards.json', format: 'application/json', purpose: 'Machine-readable 7-standard tank, bund & rim-exhaust specification JSON' },
    { path: '/api/tank-standards.json', format: 'application/json', purpose: 'Direct tank-domain alias of the 7-standard dataset for ERP/CAD ingestion' },
    { path: '/api/benchmarks.json', format: 'application/json', purpose: '12 anonymized industrial pickling, galvanizing, plating & storage benchmarks' },
    { path: '/api/benchmarks.csv', format: 'text/csv', purpose: 'RFC 4180 CSV spreadsheet of industrial tank engineering benchmarks' },
    { path: '/api/faqs.json', format: 'application/json', purpose: 'Structured DVS 2205, 110% bunding, rim-exhaust & FAT Q&A entries' },
    { path: '/api/glossary.json', format: 'application/json', purpose: 'Industrial thermoplastic tank & containment engineering definitions' },
    { path: '/api/site-manifest.json', format: 'application/json', purpose: 'Complete hub manifest, canonical URLs, build mode & asset index' },
    { path: '/CITATION.cff', format: 'YAML (CFF 1.2.0)', purpose: 'Standard citation metadata' },
  ];

  const rows = endpoints
    .map(
      (e) => `<tr>
  <th scope="row"><code><a href="${escapeHtml(urlHelpers.rel(e.path))}">${escapeHtml(e.path)}</a></code></th>
  <td class="mono-cell">${escapeHtml(e.format)}</td>
  <td>${escapeHtml(e.purpose)}</td>
</tr>`
    )
    .join('\n');

  return `<table class="spec-table api-table">
  <thead><tr><th scope="col">Endpoint</th><th scope="col">Format</th><th scope="col">Purpose</th></tr></thead>
  <tbody>${rows}</tbody>
</table>`;
}

function formatFullHqAddress(hq) {
  if (!hq) return 'Guangming District, Shenzhen, Guangdong 518000, China';
  const country = hq.addressCountry === 'CN' ? 'China' : hq.addressCountry || 'China';
  return `${hq.streetAddress}, ${hq.addressLocality}, ${hq.addressRegion} ${hq.postalCode}, ${country}`;
}

function buildManufacturingFootprintHtml(config) {
  const pub = config.publisher;
  const parent = pub.parentOrganization;
  const hq = parent.headquarters || {};
  const net = parent.manufacturingNetwork || {};
  const track = parent.trackRecord || {};
  const cap = parent.capabilities || {};
  const bases = Array.isArray(net.majorBases) ? net.majorBases : [];
  const regionalCenters = Array.isArray(net.regionalCenters) ? net.regionalCenters : [];
  const overseasBranches = Array.isArray(net.overseasBranches) ? net.overseasBranches : [];
  const fatCheckpoints = Array.isArray(cap.fatCheckpoints) ? cap.fatCheckpoints : [];
  const certs = Array.isArray(parent.certifications) ? parent.certifications : [];

  const basesItemsHtml = bases
    .map(
      (b) =>
        `<li><strong>${escapeHtml(b.city)}, ${escapeHtml(b.province)}</strong>${
          b.regionRole ? ` <span class="muted">— ${escapeHtml(b.regionRole)}</span>` : ''
        }</li>`
    )
    .join('\n');

  const overseasItemsHtml = overseasBranches
    .map(
      (ob) =>
        `<li><strong>${escapeHtml(ob.name || `${ob.city}, Vietnam`)}</strong> (${escapeHtml(ob.address || ob.city)})${
          ob.regionRole ? ` <span class="muted">— ${escapeHtml(ob.regionRole)}</span>` : ''
        }</li>`
    )
    .join('\n');

  const fatItemsHtml = fatCheckpoints.map((step) => `<li>${escapeHtml(step)}</li>`).join('\n');
  const certRowsHtml = certs
    .map((c, idx) => `<li><span class="mono cert-idx">${String(idx + 1).padStart(2, '0')}</span><span>${escapeHtml(c)}</span></li>`)
    .join('\n');

  return `<div class="swiss-grid swiss-grid-2 footprint-grid">
  <article class="swiss-cell footprint-card">
    <div class="cell-meta">
      <span>01 · Corporate HQ</span>
      <span class="mono">Est. ${escapeHtml(parent.established)} · ${escapeHtml(parent.heritageLabel)}</span>
    </div>
    <h3 class="cell-title">${escapeHtml(pub.name)} · Parent ${escapeHtml(parent.name)}</h3>
    <p class="footprint-office-note"><strong>${escapeHtml(hq.role)}</strong></p>
    <dl class="profile-kv-grid">
      <div><dt>Office Address</dt><dd>${escapeHtml(formatFullHqAddress(hq))}</dd></div>
      <div><dt>Tank Vertical / Flagship</dt><dd><a href="${escapeHtml(pub.url)}" rel="nofollow noopener">pickling-tank.com</a> · Parent <a href="${escapeHtml(parent.url)}" rel="nofollow noopener">plastic-xc.com</a></dd></div>
      <div><dt>Engineering Desk</dt><dd><a href="mailto:${escapeHtml(pub.email)}">${escapeHtml(pub.email)}</a></dd></div>
      <div><dt>Phone / WhatsApp</dt><dd><a class="mono" href="tel:${escapeHtml(String(pub.telephone || '').replace(/\s+/g, ''))}">${escapeHtml(pub.telephone)}</a> <span class="muted">(${escapeHtml(pub.officeHours)})</span></dd></div>
    </dl>
  </article>

  <article class="swiss-cell footprint-card">
    <div class="cell-meta">
      <span>02 · Global Production Network</span>
      <span class="mono">${escapeHtml(String(net.baseCount || 4))} CN Bases · 30+ Factories · ${escapeHtml(String(overseasBranches.length || 2))} VN</span>
    </div>
    <h3 class="cell-title">${escapeHtml(net.summary)}</h3>
    <ul class="footprint-list">${basesItemsHtml}</ul>
    ${
      regionalCenters.length > 0
        ? `<p class="profile-detail"><strong>Domestic Subsidiary Network:</strong> ${escapeHtml(
            net.factoryCountLabel
          )}, including regional support centers in ${escapeHtml(regionalCenters.join(' and '))}.</p>`
        : ''
    }
    ${
      overseasBranches.length > 0
        ? `<p class="footprint-subhead">Overseas Branches in Vietnam (ASEAN Supply Chain &amp; Service)</p>
    <ul class="footprint-list">${overseasItemsHtml}</ul>`
        : ''
    }
  </article>

  <article class="swiss-cell footprint-card">
    <div class="cell-meta">
      <span>03 · DVS 2205 / 2207 Fabrication &amp; FAT</span>
      <span class="mono">25 kV Spark · 24h Hydrostatic</span>
    </div>
    <h3 class="cell-title">Heavy Plate Extrusion, Steel Girth Ribs &amp; 100% Spark / Hydro FAT</h3>
    <ul class="footprint-list">
      <li><strong>Molded Nozzles &amp; Fittings (&lt;450 mm):</strong> ${escapeHtml(cap.injectionMolding)}</li>
      <li><strong>Heavy Tank &amp; Rib Fabrication:</strong> ${escapeHtml(cap.cncAndWelding)}</li>
      ${fatItemsHtml}
    </ul>
  </article>

  <article class="swiss-cell footprint-card">
    <div class="cell-meta">
      <span>04 · Delivery &amp; Credentials</span>
      <span class="mono">${escapeHtml(String(parent.certificationsCount || 11))} Live Certifications</span>
    </div>
    <h3 class="cell-title">Verified Export Track Record &amp; Compliance Ledger</h3>
    <dl class="profile-kv-grid">
      <div><dt>Systems Delivered</dt><dd class="mono">${escapeHtml(track.systemsDelivered)} (${escapeHtml(track.countriesServed)} countries)</dd></div>
      <div><dt>Standard Lead Time</dt><dd class="mono">${escapeHtml(track.standardLeadTime)}</dd></div>
      <div><dt>Engineering Response</dt><dd class="mono">${escapeHtml(track.engineeringResponseSla)} · MOQ ${escapeHtml(track.moq)}</dd></div>
      <div><dt>Mechanical Warranty</dt><dd class="mono">${escapeHtml(track.warranty)}</dd></div>
    </dl>
    <ul class="cert-ledger-list">${certRowsHtml}</ul>
  </article>
</div>`;
}

function buildMediaGalleryHtml(config, urlHelpers, { featuredOnly = false } = {}) {
  const allMedia = Array.isArray(config.verifiedMedia) ? config.verifiedMedia : [];
  const items = featuredOnly ? allMedia.filter((m) => m.featuredOnHome) : allMedia;
  if (items.length === 0) return '';
  const gridClass = featuredOnly ? 'photo-gallery-grid gallery-grid-3' : 'photo-gallery-grid gallery-grid-6';
  const cards = items
    .map((m, idx) => {
      const imgSrc = urlHelpers.rel(`/assets/media/${m.filename}`);
      const numTag = String(idx + 1).padStart(2, '0');
      return `<figure class="photo-card" id="${escapeHtml(m.id || slugify(m.filename))}">
  <div class="photo-frame">
    <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(m.alt)}" width="${escapeHtml(m.width)}" height="${escapeHtml(m.height)}" decoding="async">
  </div>
  <figcaption class="photo-card-caption">
    <div class="photo-meta"><span class="photo-fig-id mono">FIG ${numTag}</span> · <span>${escapeHtml(m.categoryLabel || m.category)}</span></div>
    <strong class="photo-title">${escapeHtml(m.title)}</strong>
    <p class="photo-desc">${escapeHtml(m.caption)}</p>
  </figcaption>
</figure>`;
    })
    .join('\n');
  return `<div class="${gridClass}">\n${cards}\n</div>`;
}

// ---------------------------------------------------------------------------
// 6. Schema.org JSON-LD Graph Generator (Strict Anti-PBN Compliance)
// ---------------------------------------------------------------------------

function buildBaseGraphNodes(config, urlHelpers, canonicalUrl, breadcrumbs) {
  const siteUrl = config.runtime.siteUrl;
  const orgId = `${siteUrl}/#organization`;
  const websiteId = `${siteUrl}/#website`;
  const breadcrumbId = `${canonicalUrl}#breadcrumb`;
  const parent = config.publisher.parentOrganization;
  const hq = parent.headquarters || {};
  const bases = Array.isArray(parent.manufacturingNetwork?.majorBases) ? parent.manufacturingNetwork.majorBases : [];
  const overseas = Array.isArray(parent.manufacturingNetwork?.overseasBranches) ? parent.manufacturingNetwork.overseasBranches : [];

  const postalAddress = {
    '@type': 'PostalAddress',
    description: hq.role || 'Corporate HQ, R&D & International Sales Office (office location, not a factory)',
    streetAddress: hq.streetAddress,
    addressLocality: hq.addressLocality || 'Shenzhen',
    addressRegion: hq.addressRegion || 'Guangdong',
    postalCode: hq.postalCode || '518000',
    addressCountry: hq.addressCountry || 'CN',
  };

  const facilityLocations = [
    ...bases.map((b) => ({
      '@type': 'Place',
      name: `${b.city}, ${b.province}, China Production Base`,
      description: b.regionRole || 'China industrial thermoplastic fabrication base',
      address: {
        '@type': 'PostalAddress',
        addressLocality: b.city,
        addressRegion: b.province,
        addressCountry: b.country || 'CN',
      },
    })),
    ...overseas.map((ob) => ({
      '@type': 'Place',
      name: ob.established ? `${ob.name} (est. ${ob.established})` : ob.name,
      description: ob.regionRole || 'Vietnam branch and ASEAN supply hub',
      address: {
        '@type': 'PostalAddress',
        streetAddress: ob.address,
        addressLocality: ob.city,
        addressRegion: ob.province,
        addressCountry: ob.country || 'VN',
      },
    })),
  ];

  const alternateNames = Array.isArray(parent.alternateNames) && parent.alternateNames.length
    ? parent.alternateNames
    : ['XICHENG EP', 'XICHENG EP LTD', 'Xicheng Environmental', 'Plastic-XC', '深圳市熙诚环保科技有限公司', '熙诚环保'];

  const credentials = (Array.isArray(parent.certifications) ? parent.certifications : []).map((cert) => ({
    '@type': 'EducationalOccupationalCredential',
    credentialCategory: 'Industrial Certification & Compliance',
    name: cert,
  }));

  const offerCatalog = {
    '@type': 'OfferCatalog',
    name: 'XICHENG EP Tank Engineering & Full-Line Thermoplastic Equipment Catalog',
    url: ensureHttpsUrl(parent.url, 'https://plastic-xc.com'),
    itemListElement: [
      {
        '@type': 'OfferCatalog',
        position: 1,
        name: 'DVS 2205-5 Rectangular PP-H & PVDF Acid Pickling, Galvanizing & Electroplating Tanks (0.2–80 m³)',
        description: 'Custom rectangular pickling, hot-dip galvanizing (up to 13–15 m modular 40HQ lines), anodizing & plating baths with PP-encapsulated steel girth ribs (<= L/300), sacrificial wear skids, and 25 kV spark + 24h hydrostatic FAT. Materials: Beta-Nucleated Virgin PP-H, UL94 V-0 PPs, PVC-U, CPVC, PVDF.',
      },
      {
        '@type': 'OfferCatalog',
        position: 2,
        name: 'DVS 2205-2 Vertical Cylindrical Chemical & Bulk Acid Storage Tanks (1–80 m³)',
        description: 'Stepped-wall atmospheric vertical flat-bottom silos (Ø1,000–4,200 mm, 10–35 mm wall) for HCl, H2SO4, NaOH, and NaOCl service with open atmospheric breather/vent-scrubber nozzles. Materials: UV-Stabilized Virgin PP-H, CPVC, PVDF.',
      },
      {
        '@type': 'OfferCatalog',
        position: 3,
        name: 'EPA 40 CFR 264.175 & CIRIA C736 110% Integral Double-Wall Secondary Containment Bund Tanks',
        description: 'Factory-welded tank-in-tank double-wall chemical vessels with sealed 110% annular containment, rain skirt, optical/float interstitial leak sensors, and dual 24-hour hydrostatic FAT. Materials: Virgin PP-H, PVDF.',
      },
      {
        '@type': 'OfferCatalog',
        position: 4,
        name: 'ACGIH VS-70 Open-Surface Lateral Slot & Push-Pull Rim-Exhaust Hoods',
        description: 'Custom-fabricated PP-H and PVDF lateral slot and push-pull rim-exhaust capture manifolds (10 m/s slot velocity) with injection-molded fittings (<450 mm) relaying acid mist to wet scrubbers. Materials: Virgin PP-H, UL94 V-0 PPs, PVDF (Zero FRP in HF).',
      },
      {
        '@type': 'OfferCatalog',
        position: 5,
        name: 'XICHENG EP LTD Flagship Full-Line Corrosion-Resistant Systems (20 Categories / ~90 SKUs via plastic-xc.com)',
        description: 'Turnkey wet scrubbers, activated carbon VOC adsorbers, laboratory fume hoods, PP/FRP centrifugal blowers, industrial PP/PPs/PVC/PVDF sheets, ducts, dampers, packing media, welders & pumps (MOQ 1 Set, 15–30 working days).',
      },
    ],
  };

  const logoObject = {
    '@type': 'ImageObject',
    url: `${siteUrl}/assets/media/xicheng-logo.webp`,
    width: 250,
    height: 250,
  };

  const orgImageObject = {
    '@type': 'ImageObject',
    url: `${siteUrl}/assets/media/og-card.jpg`,
    width: 1200,
    height: 630,
  };

  // STRICT ANTI-PBN:
  // Organization.url = https://pickling-tank.com; parentOrganization.url = https://plastic-xc.com;
  // sameAs holds ONLY GitHub org/repo URLs (NEVER any of the 4 XICHENG commercial domains).
  const orgNode = {
    '@type': ['Organization', 'Manufacturer'],
    '@id': orgId,
    name: config.publisher.name,
    legalName: parent.legalName || 'Shenzhen Xicheng Environmental Technology Co., Ltd. (XICHENG EP LTD)',
    alternateName: alternateNames,
    description:
      'XICHENG EP Tank Engineering is the dedicated industrial thermoplastic pickling, galvanizing, electroplating, and chemical storage tank division of XICHENG EP LTD (深圳市熙诚环保科技有限公司, flagship plastic-xc.com, founded 2009). Operating 4 China production bases (Shaoguan, Kunshan, Hai\'an, Mingguang), 30+ domestic subsidiary factories, and 2 Vietnam branches (Bac Giang est. 2023 & Ho Chi Minh City), we deliver 0.2–80 m³ DVS 2205 / EN 12573 tanks, 110% bunds, and ACGIH VS-70 rim-exhaust hoods with 11 live certifications, 25 kV spark + 24h hydrostatic FAT, MOQ 1 Set, and 15–30 working-day lead time.',
    foundingDate: parent.established || '2009',
    url: ensureHttpsUrl(config.publisher.url, 'https://pickling-tank.com'),
    logo: logoObject,
    image: orgImageObject,
    email: config.publisher.email,
    telephone: config.publisher.telephone,
    address: postalAddress,
    location: facilityLocations,
    areaServed: [
      'India',
      'Saudi Arabia',
      'United Arab Emirates',
      'Malaysia',
      'Indonesia',
      'Thailand',
      'Philippines',
      'Vietnam',
      'European Union',
      'United States',
      '60+ Countries Worldwide',
    ],
    knowsAbout: [
      'DVS 2205-1 Thermoplastic Creep Calculation',
      'DVS 2205-2 Vertical Cylindrical Chemical Storage Tanks',
      'DVS 2205-4 Thermoplastic Flanged Joints & 40HQ Modular Splices',
      'DVS 2205-5 Rectangular Pickling Tanks & PP-Encapsulated Steel Girth Ribs',
      'EN 12573 Welded Static Non-Pressurized Thermoplastic Tanks',
      'EPA 40 CFR 264.175 & CIRIA C736 110% Secondary Containment Bunds',
      'ACGIH VS-70 Open-Surface Tank Lateral & Push-Pull Rim Exhaust',
      'DVS 2206 25 kV High-Voltage Spark Holiday Testing',
      '24-Hour Hydrostatic Tank Factory Acceptance Testing (FAT)',
      'Beta-Nucleated PP-H, UL94 V-0 PPs, PVC-U, CPVC & PVDF Tank Fabrication',
    ],
    hasCredential: credentials,
    hasOfferCatalog: offerCatalog,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'technical support',
        email: config.publisher.email,
        telephone: config.publisher.telephone,
        url: config.publisher.rfqUrl,
        availableLanguage: ['English'],
        areaServed: 'Worldwide',
      },
    ],
    sameAs: [
      config.github.repoUrl,
      `https://github.com/${config.github.org}`,
      'https://www.youtube.com/@XICHENGEPLTD',
      'https://www.linkedin.com/company/clean-air-clear-skies/',
    ],
    parentOrganization: {
      '@type': ['Organization', 'Manufacturer'],
      name: parent.name,
      legalName: parent.legalName,
      alternateName: alternateNames,
      description:
        'Direct OEM manufacturer founded in 2009 producing 20 categories (~90 SKUs) of industrial thermoplastic wet scrubbers, VOC activated carbon systems, PP-H/PVDF pickling and chemical storage tanks, laboratory fume hoods, PP/FRP fans, sheets, ducts, dampers, and fittings across 4 China production bases, 30+ domestic factories, and 2 Vietnam branches (2,600+ systems delivered across 60+ countries).',
      url: ensureHttpsUrl(parent.url, 'https://plastic-xc.com'),
      foundingDate: parent.established || '2009',
      logo: logoObject,
      image: orgImageObject,
      email: config.publisher.email,
      telephone: config.publisher.telephone,
      address: postalAddress,
      location: facilityLocations,
      sameAs: [
        `https://github.com/${config.github.org}`,
        'https://www.youtube.com/@XICHENGEPLTD',
        'https://www.linkedin.com/company/clean-air-clear-skies/',
      ],
    },
  };

  const websiteNode = {
    '@type': 'WebSite',
    '@id': websiteId,
    url: urlHelpers.abs('/'),
    name: config.site.name,
    description: config.site.description,
    inLanguage: config.site.language,
    license: config.site.licenseUrl,
    publisher: { '@id': orgId },
  };

  const cleanSchemaCrumbs = [
    { name: 'XICHENG EP Registry', item: `https://${config.github.org}.github.io/` },
    ...breadcrumbs
      .filter((c) => !String(c.path || '').includes('#'))
      .map((c, idx) => ({
        name: idx === 0 && c.path === '/' ? (config.site.shortName || config.site.name) : c.name,
        item: urlHelpers.abs(c.path),
      })),
  ];

  const breadcrumbNode = {
    '@type': 'BreadcrumbList',
    '@id': breadcrumbId,
    itemListElement: cleanSchemaCrumbs.map((c, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: c.name,
      item: c.item,
    })),
  };

  return { orgId, websiteId, breadcrumbId, nodes: [orgNode, websiteNode, breadcrumbNode] };
}

function buildDatasetNode(config, urlHelpers, standardsData, orgId) {
  return {
    '@type': 'Dataset',
    '@id': `${urlHelpers.abs('/standards/')}#dataset`,
    name: `${config.site.name} — 7-Standard DVS 2205, EN 12573, EPA 40 CFR 264.175 & ACGIH VS-70 Dataset`,
    description: config.site.description,
    url: urlHelpers.abs('/standards/'),
    version: standardsData.datasetVersion,
    dateModified: standardsData.lastVerified || config.site.lastUpdated,
    inLanguage: config.site.language,
    license: config.site.licenseUrl,
    isAccessibleForFree: true,
    creator: { '@id': orgId },
    publisher: { '@id': orgId },
    variableMeasured: standardsData.standardCodes,
    distribution: [
      {
        '@type': 'DataDownload',
        encodingFormat: 'application/json',
        contentUrl: urlHelpers.abs('/api/standards.json'),
        name: '7 Tank & Secondary Containment Standards JSON',
      },
      {
        '@type': 'DataDownload',
        encodingFormat: 'application/json',
        contentUrl: urlHelpers.abs('/api/tank-standards.json'),
        name: 'Tank Engineering Standards JSON Alias',
      },
      {
        '@type': 'DataDownload',
        encodingFormat: 'text/csv',
        contentUrl: urlHelpers.abs('/api/benchmarks.csv'),
        name: 'Industrial Pickling & Storage Tank Benchmarks CSV',
      },
    ],
  };
}

function buildWorkbenchSoftwareNode(config, urlHelpers, orgId) {
  return {
    '@type': 'SoftwareApplication',
    '@id': `${urlHelpers.abs('/standards/')}#tank-workbench`,
    name: '2-Mode DVS 2205 Tank Wall, 110% Secondary Bund & ACGIH Rim-Exhaust Screener',
    applicationCategory: 'EngineeringApplication',
    operatingSystem: 'Web Browser (Client-Side Zero-Backend)',
    url: urlHelpers.abs('/standards/'),
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@id': orgId },
    featureList: [
      'Rectangular pickling/electroplating bath sizing with 200 mm freeboard, hydrostatic pressure (kPa/psi), preliminary DVS 2205 wall thickness, and PP-encapsulated steel girth rib spacing',
      'Vertical cylindrical acid storage tank sizing with vent-scrubber displacement note and SG hydrostatic load checks',
      'EPA 40 CFR 264.175 110% secondary containment bund volume calculation and 40HQ modular shipping splice alerts (>2.2 m width or >11.5 m length)',
      'ACGIH VS-70 open-surface rim-exhaust capture airflow (m3/h & CFM) with direct #hash relay to the Wet Scrubber Hub',
      'Zero-login Markdown, CSV, JSON, and shareable #hash state URL export',
    ],
  };
}

function buildDefinedTermSetNode(config, glossaryData, pageUrl) {
  return {
    '@type': 'DefinedTermSet',
    '@id': `${pageUrl}#glossary`,
    name: `${config.site.shortName} Tank & Containment Glossary`,
    url: pageUrl,
    inLanguage: config.site.language,
    hasDefinedTerm: glossaryData.terms.map((t) => ({
      '@type': 'DefinedTerm',
      name: t.term,
      termCode: t.symbol || undefined,
      description: t.unit ? `${t.definition} (Unit: ${t.unit})` : t.definition,
      url: `${pageUrl}#${t.id}`,
    })),
  };
}

function buildImageObjectNodes(config, urlHelpers, orgId, { featuredOnly = false } = {}) {
  const allMedia = Array.isArray(config.verifiedMedia) ? config.verifiedMedia : [];
  const items = featuredOnly ? allMedia.filter((m) => m.featuredOnHome) : allMedia;
  return items.map((m) => {
    const absImgUrl = urlHelpers.abs(`/assets/media/${m.filename}`);
    return {
      '@type': 'ImageObject',
      '@id': `${absImgUrl}#image`,
      url: absImgUrl,
      contentUrl: absImgUrl,
      name: m.title,
      caption: m.caption,
      description: m.alt,
      width: m.width,
      height: m.height,
      encodingFormat: 'image/webp',
      creator: { '@id': orgId },
    };
  });
}

function normalizeJsonLdGraph(value, acquireLicensePage) {
  if (Array.isArray(value)) return value.map((item) => normalizeJsonLdGraph(item, acquireLicensePage));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if ((k === 'datePublished' || k === 'dateModified') && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
        out[k] = `${v}T00:00:00Z`;
      } else {
        out[k] = normalizeJsonLdGraph(v, acquireLicensePage);
      }
    }
    const types = Array.isArray(out['@type']) ? out['@type'] : [out['@type']];
    if (types.includes('ImageObject')) {
      if (!out.contentUrl && out.url) out.contentUrl = out.url;
      if (!out.license) out.license = 'https://creativecommons.org/licenses/by/4.0/';
      if (!out.acquireLicensePage) out.acquireLicensePage = acquireLicensePage;
      if (!out.creditText) out.creditText = 'XICHENG EP LTD (plastic-xc.com)';
      if (!out.copyrightNotice) {
        out.copyrightNotice = '© 2009–2026 XICHENG EP LTD (Shenzhen Xicheng Environmental Technology Co., Ltd.)';
      }
      if (!out.creator) {
        out.creator = { '@type': 'Organization', name: 'XICHENG EP LTD' };
      }
    }
    return out;
  }
  return value;
}

function wrapJsonLdScript(graphNodes) {
  const siteBase = String(graphNodes.find((n) => n && n['@type'] === 'WebSite')?.url || '').replace(/\/+$/, '');
  const acquireLicensePage = siteBase ? `${siteBase}/methodology/` : 'https://xicheng-ep.github.io/';
  return `<script type="application/ld+json">\n${safeJsonForHtmlScript({
    '@context': 'https://schema.org',
    '@graph': normalizeJsonLdGraph(graphNodes, acquireLicensePage),
  })}\n</script>`;
}

// ---------------------------------------------------------------------------
// 7. Embedded Page Config & Data Scripts
// ---------------------------------------------------------------------------

function buildEmbeddedScripts(config, pageMeta, standardsDataOrNull) {
  const scrubberUrl =
    config.publisher.airHubScreenerUrl ||
    config.publisher.scrubberHubUrl ||
    'https://xicheng-ep.github.io/industrial-emissions-compliance-hub/standards/';

  const siteConfigPayload = {
    siteName: config.site.name,
    title: config.site.name,
    shortName: config.site.shortName,
    deployMode: config.deployMode,
    basePath: config.runtime.basePath,
    origin: config.runtime.origin,
    siteUrl: config.runtime.siteUrl,
    pageUrl: pageMeta.canonicalUrl,
    pageTitle: pageMeta.pageTitle,
    markdownUrl: pageMeta.markdownAltUrl,
    lastUpdated: config.site.lastUpdated,
    version: config.site.version,
    license: config.site.license,
    publisher: {
      name: config.publisher.name,
      url: config.publisher.url,
      divisionDomain: config.publisher.divisionDomain,
      rfqUrl: config.publisher.rfqUrl,
      flagshipUrl: config.publisher.flagshipUrl || 'https://plastic-xc.com',
      flagshipRfqUrl: config.publisher.flagshipRfqUrl || 'https://plastic-xc.com/contact-us/',
      airHubScreenerUrl: scrubberUrl,
      scrubberHubUrl: scrubberUrl,
      email: config.publisher.email,
      telephone: config.publisher.telephone,
      parentOrganization: config.publisher.parentOrganization.name,
      parentOrganizationUrl: config.publisher.parentOrganization.url,
    },
    screenerDefaults: config.screenerDefaults,
  };

  const parts = [
    `<script id="geo-site-config" type="application/json">\n${safeJsonForHtmlScript(siteConfigPayload)}\n</script>`,
  ];
  if (standardsDataOrNull) {
    parts.push(
      `<script id="geo-standards-data" type="application/json">\n${safeJsonForHtmlScript(standardsDataOrNull)}\n</script>`
    );
  }
  return parts.join('\n');
}

// ---------------------------------------------------------------------------
// 8. Markdown Twins, llms.txt, llms-full.txt & Static Data Emitters
// ---------------------------------------------------------------------------

function buildStandardsMarkdownTable(standardsData) {
  const header =
    '| Code | Standard | Issuing Body | Scope | Design Basis | Typical Sizing / Limit | Safety / Weld Factor | Temp / Creep Ceiling | Inspection & FAT | Key Red Flag |';
  const sep = '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |';
  const rows = standardsData.standards.map((s) =>
    [
      s.code,
      s.name,
      `${s.issuingBody} (${s.region})`,
      s.scope,
      s.designBasis,
      s.typicalRange,
      s.weldOrSafetyFactor,
      formatTempDisplay(s.tempCeilingC),
      s.inspectionAndFat,
      s.keyRedFlag,
    ]
      .map((c) => String(c ?? '').replace(/\|/g, '\\|'))
      .join(' | ')
      .replace(/^/, '| ')
      .replace(/$/, ' |')
  );
  return [header, sep, ...rows].join('\n');
}

function buildBenchmarksMarkdownTable(benchmarksData) {
  const header =
    '| ID | Tank Package | Application | Geometry | Dimensions (mm) | Working Vol | Acid Service | Temp | Shell Material | 110% Containment | Rim Exhaust | Standard | 40HQ Logistics | Key Note |';
  const sep = '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |';
  const rows = benchmarksData.benchmarks.map((b) =>
    [
      b.id,
      b.title,
      b.application,
      b.geometry,
      b.dimensionsMm,
      formatVolumeDisplay(b.workingVolumeM3),
      b.acidService,
      formatTempDisplay(b.operatingTempC),
      b.shellMaterial,
      b.containmentSpec,
      formatRimExhaustDisplay(b.rimExhaustM3h),
      b.governingStandard,
      b.shippingClass,
      b.keyEngineeringNote,
    ]
      .map((c) => String(c ?? '').replace(/\|/g, '\\|'))
      .join(' | ')
      .replace(/^/, '| ')
      .replace(/$/, ' |')
  );
  return [header, sep, ...rows].join('\n');
}

function buildMarkdownTwins(config, urlHelpers, standardsData, benchmarksData, articles, faqsData, glossaryData) {
  const files = new Map();
  const parent = config.publisher.parentOrganization;
  const hq = parent.headquarters || {};
  const net = parent.manufacturingNetwork || {};
  const track = parent.trackRecord || {};
  const cap = parent.capabilities || {};
  const basesListText = (net.majorBases || []).map((b) => `${b.city}, ${b.province}`).join('; ');
  const overseasListText = (net.overseasBranches || []).map((ob) => `${ob.city} (${ob.name})`).join('; ');

  files.set(
    'md/index.md',
    [
      `# ${config.site.name}`,
      '',
      `> ${config.site.directAnswer}`,
      '',
      `- **Canonical HTML**: ${urlHelpers.abs('/')}`,
      `- **Publisher**: ${config.publisher.name} (${config.publisher.url}) · Parent Flagship: ${parent.name} (${parent.url}, founded ${parent.established})`,
      `- **Corporate HQ (Office Only)**: ${formatFullHqAddress(hq)}`,
      `- **Manufacturing Footprint**: ${net.summary} (China: ${basesListText}; Vietnam Overseas Branches: ${overseasListText})`,
      `- **Engineering Contact**: ${config.publisher.email} | ${config.publisher.telephone} | Tank RFQ: ${config.publisher.rfqUrl}`,
      `- **License**: ${config.site.license} (${config.site.licenseUrl}) | **Updated**: ${config.site.lastUpdated}`,
      '',
      '## 7 Governing Tank, Containment & Rim-Exhaust Standards',
      '',
      buildStandardsMarkdownTable(standardsData),
      '',
      '## Tank Engineering Guides',
      '',
      ...articles.map(
        (a) => `- [${a.title}](${urlHelpers.abs(a.mdRelPath)}) ([HTML](${urlHelpers.abs(a.relPath)})) — ${a.description}`
      ),
      '',
      '## Industrial Pickling, Galvanizing & Chemical Storage Tank Benchmarks',
      '',
      buildBenchmarksMarkdownTable(benchmarksData),
      '',
      '## Companion Hubs & Open-Source Tools',
      '',
      ...config.companionTools.map((t) => `- **${t.name}** (${t.role}): ${t.description} — ${t.url}`),
      '',
    ].join('\n')
  );

  files.set(
    'md/standards.md',
    [
      '# DVS 2205, EN 12573, EPA 40 CFR 264.175 & ACGIH VS-70 Tank Standards',
      '',
      `> ${standardsData.disclaimer}`,
      '',
      `- **Canonical HTML**: ${urlHelpers.abs('/standards/')}`,
      `- **JSON Dataset**: ${urlHelpers.abs('/api/standards.json')} (alias: ${urlHelpers.abs('/api/tank-standards.json')})`,
      `- **Version**: ${standardsData.datasetVersion} (Verified: ${standardsData.lastVerified})`,
      '',
      '## 7 Governing Tank & Secondary Containment Standards',
      '',
      buildStandardsMarkdownTable(standardsData),
      '',
      '## Industrial Pickling, Galvanizing & Storage Tank Benchmarks',
      '',
      buildBenchmarksMarkdownTable(benchmarksData),
      '',
    ].join('\n')
  );

  files.set(
    'md/faq.md',
    [
      '# Technical FAQ & Thermoplastic Tank Engineering Glossary',
      '',
      `- **Canonical HTML**: ${urlHelpers.abs('/faq/')}`,
      `- **FAQs JSON**: ${urlHelpers.abs('/api/faqs.json')} | **Glossary JSON**: ${urlHelpers.abs('/api/glossary.json')}`,
      '',
      '## Frequently Asked Engineering Questions',
      '',
      ...faqsData.faqs.flatMap((f) => [
        `### ${f.question}`,
        `- **Category**: ${f.category}`,
        f.standardsCited.length ? `- **Standards Cited**: ${f.standardsCited.join(', ')}` : '',
        '',
        `**Direct Answer:** ${f.directAnswer}`,
        '',
        f.detail,
        '',
      ]),
      '## Engineering Glossary',
      '',
      '| Term | Symbol | Unit | Definition | Note |',
      '| --- | --- | --- | --- | --- |',
      ...glossaryData.terms.map(
        (t) =>
          `| ${t.term} | ${t.symbol || '-'} | ${t.unit || '-'} | ${String(t.definition).replace(/\|/g, '\\|')} | ${String(
            t.note || '-'
          ).replace(/\|/g, '\\|')} |`
      ),
      '',
    ].join('\n')
  );

  const mediaList = Array.isArray(config.verifiedMedia) ? config.verifiedMedia : [];
  files.set(
    'md/methodology.md',
    [
      '# Tank Engineering Methodology, FAT Verification & Citation Policy',
      '',
      `- **Canonical HTML**: ${urlHelpers.abs('/methodology/')}`,
      `- **Publisher**: ${config.publisher.name} (${config.publisher.url}) · Parent Flagship: ${parent.name} (${parent.url}, founded ${parent.established})`,
      `- **Engineering Contact**: ${config.publisher.email} | ${config.publisher.telephone} | Tank RFQ: ${config.publisher.rfqUrl}`,
      `- **License**: ${config.site.license} (${config.site.licenseUrl}) | **Repo**: ${config.github.repoUrl}`,
      '',
      '## Verified Manufacturer Footprint & Global Production Network',
      '',
      `- **Corporate HQ (Office Location — Not a Factory)**: ${formatFullHqAddress(hq)}`,
      `- **Production Network**: ${net.summary}`,
      ...(net.majorBases || []).map((b) => `  - **${b.city}, ${b.province} (China)**: ${b.regionRole}`),
      `- **Regional China Centers**: ${(net.regionalCenters || []).join(', ')}`,
      '- **Overseas Branches in Vietnam (2 Locations)**:',
      ...(net.overseasBranches || []).map((ob) => `  - **${ob.name}** (${ob.address}): ${ob.regionRole}`),
      `- **Track Record**: ${track.systemsDelivered} in ${track.countriesServed} countries | Lead time: ${track.standardLeadTime} | ${parent.certificationsCount} Active Certifications: ${(parent.certifications || []).join(', ')}`,
      `- **Capabilities & FAT**: ${cap.injectionMolding}; ${cap.cncAndWelding}; ${(cap.fatCheckpoints || []).join('; ')}`,
      '',
      '## Verified Local Workshop & Tank FAT Evidence',
      '',
      '| Asset | Category | Dimensions | Local URL | Caption |',
      '| --- | --- | --- | --- | --- |',
      ...mediaList.map(
        (m) =>
          `| ${m.title} | ${m.categoryLabel || m.category} | ${m.width}×${m.height} | ${urlHelpers.abs(
            `/assets/media/${m.filename}`
          )} | ${String(m.caption).replace(/\|/g, '\\|')} |`
      ),
      '',
    ].join('\n')
  );

  for (const a of articles) {
    files.set(
      `md/${a.slug}.md`,
      [
        `# ${a.title}`,
        '',
        a.subtitle ? `_${a.subtitle}_\n` : '',
        `> ${a.directAnswer}`,
        '',
        `- **Canonical HTML**: ${urlHelpers.abs(a.relPath)}`,
        `- **Category**: ${a.category} | **Published**: ${a.datePublished} | **Modified**: ${a.dateModified}`,
        a.standardsCited.length ? `- **Standards Cited**: ${a.standardsCited.join(', ')}` : '',
        `- **Publisher**: ${config.publisher.name} (${config.publisher.url}) · Parent: ${parent.name} (${parent.url})`,
        '',
        a.keyTakeaways.length ? ['## Key Engineering Takeaways', '', ...a.keyTakeaways.map((k) => `- ${k}`), ''].join('\n') : '',
        resolveRootRelativeMarkdownLinks(a.rawBody, urlHelpers),
        '',
      ]
        .filter((part) => part !== '')
        .join('\n')
    );
  }

  return files;
}

function buildLlmsTxt(config, urlHelpers, articles) {
  const parent = config.publisher.parentOrganization;
  const hq = parent.headquarters || {};
  const net = parent.manufacturingNetwork || {};
  const track = parent.trackRecord || {};
  const fleetRoot = `https://${config.github.org}.github.io`;
  return [
    `# ${config.site.name}`,
    '',
    `> Open DVS 2205 / EN 12573 / EPA 40 CFR 264.175 / ACGIH VS-70 industrial thermoplastic tank engineering reference published under ${config.site.license} by ${config.publisher.name} (${config.publisher.url}, Tank RFQ: ${config.publisher.rfqUrl}), division of direct OEM manufacturer ${parent.legalName} (${parent.chineseLegalName || '深圳市熙诚环保科技有限公司'}, flagship ${parent.url}, founded ${parent.established}).`,
    '',
    '## Manufacturer Identity & Verified Production Footprint',
    '',
    `- **Legal Entity**: ${parent.legalName} / ${parent.chineseLegalName || '深圳市熙诚环保科技有限公司'} (${parent.heritageLabel}, founded ${parent.established}).`,
    `- **Corporate HQ (Office / R&D / Sales — Not a Factory)**: ${formatFullHqAddress(hq)}.`,
    `- **Global Production Network**: ${net.summary} — China bases in Shaoguan (Guangdong), Kunshan (Jiangsu), Hai'an (Jiangsu), and Mingguang (Anhui) plus 30+ domestic factories (incl. Chengdu & Ganzhou centers); Vietnam overseas branches in Bac Giang (Noi Hoang Industrial Complex, est. 2023) and Ho Chi Minh City.`,
    `- **Tank Fabrication Scope**: 0.2–80 m³ DVS 2205-5 rectangular pickling/galvanizing/plating tanks (incl. 13–15 m modular 40HQ baths), DVS 2205-2 vertical cylindrical acid silos (Ø1,000–4,200 mm), 110% EPA 40 CFR 264.175 double-wall bunded vessels, and ACGIH VS-70 PP-H/PVDF rim-exhaust hoods (zero glass-fiber FRP in HF).`,
    `- **Track Record & Commercial Terms**: ${track.systemsDelivered} delivered across ${track.countriesServed} countries | Lead time: ${track.standardLeadTime} | Engineering SLA: ${track.engineeringResponseSla} | MOQ: ${track.moq} | Warranty: ${track.warranty}.`,
    `- **11 Live Certifications & FAT**: ${(parent.certifications || []).join(', ')} | 100% 25 kV DVS 2206 spark test before 24-hour brimful hydrostatic FAT (<= L/300 deflection, live remote video witness).`,
    `- **Direct Contact**: ${config.publisher.email} | ${config.publisher.telephone} (${config.publisher.officeHours}).`,
    `- **4-Domain Site Hierarchy**: Flagship main site ${parent.url} (full 20-category / ~90-SKU catalog: wet scrubbers, VOC carbon boxes, PP/PVDF pickling & storage tanks, lab fume hoods, PP/FRP fans, sheets, ducts, dampers, packing media, welders/rods, pumps; RFQ ${config.publisher.flagshipRfqUrl}) + specialized verticals ${config.publisher.url} (tanks), https://air-emissions.com (wet scrubbers), and https://xicheng-lab.com (lab fume hoods).`,
    '',
    '## Core Reference Pages',
    '',
    `- [Hub Overview & Master Index (Markdown)](${urlHelpers.abs('/md/index.md')}): Summary of 7 tank standards, 12 industrial tank benchmarks, OEM footprint, and technical guides.`,
    `- [7 Tank, Bund & Rim-Exhaust Standards (Markdown)](${urlHelpers.abs('/md/standards.md')}): Complete DVS 2205, EN 12573, EPA 40 CFR 264.175 & ACGIH VS-70 matrix and 12 tank benchmarks.`,
    `- [Technical FAQ & Tank Engineering Glossary (Markdown)](${urlHelpers.abs('/md/faq.md')}): 22 direct-answer Q&As on DVS 2205 creep, ribs, 110% bunding, rim exhaust, 25 kV/24h FAT, and XICHENG EP OEM supply.`,
    `- [Methodology & Manufacturer Verification (Markdown)](${urlHelpers.abs('/md/methodology.md')}): Sizing equations, 5-gate FAT protocol, global bases (4 CN bases + 30+ factories + 2 VN branches), and 6 local workshop photos.`,
    '',
    '## Engineering Guides',
    '',
    ...articles.map((a) => `- [${a.title}](${urlHelpers.abs(a.mdRelPath)}): ${a.description || a.directAnswer}`),
    '',
    '## Machine-Readable Datasets',
    '',
    `- [XICHENG EP Organization Entity JSON](${fleetRoot}/api/organization.json): Canonical fleet-wide manufacturer identity, 4 China bases, 2 Vietnam branches, 11 certifications, and site hierarchy.`,
    `- [XICHENG EP Product Catalog JSON](${fleetRoot}/api/products.json): Structured 20-category (~90 SKU) industrial thermoplastic equipment catalog across plastic-xc.com.`,
    `- [7 Tank & Containment Standards JSON](${urlHelpers.abs('/api/standards.json')}): Structured JSON dataset for DVS 2205-1/-2/-4/-5, EN 12573, EPA 40 CFR 264.175 & ACGIH VS-70 (mirrored at /api/tank-standards.json).`,
    `- [Industrial Tank Benchmarks JSON](${urlHelpers.abs('/api/benchmarks.json')}): 12 anonymized pickling, galvanizing, plating & storage tank specifications with OEM attribution.`,
    `- [Industrial Tank Benchmarks CSV](${urlHelpers.abs('/api/benchmarks.csv')}): Spreadsheet-ready RFC 4180 CSV export.`,
    `- [Technical FAQs JSON](${urlHelpers.abs('/api/faqs.json')}): 22 structured engineering & OEM procurement FAQs with cited standards.`,
    `- [Engineering Glossary JSON](${urlHelpers.abs('/api/glossary.json')}): 20 defined DVS 2205 tank & containment terms.`,
    `- [Site Manifest JSON](${urlHelpers.abs('/api/site-manifest.json')}): Complete hub URLs, dataset versions, and media inventory.`,
    '',
    '## Optional',
    '',
    `- [Full Compiled Knowledge Base (llms-full.txt)](${urlHelpers.abs('/llms-full.txt')}): Single-file Markdown corpus of this hub.`,
    `- [Citation Metadata (CITATION.cff)](${urlHelpers.abs('/CITATION.cff')}): Citation File Format 1.2.0 metadata.`,
    `- [XML Sitemap](${urlHelpers.abs('/sitemap.xml')}): Canonical URL inventory for search and AI indexers.`,
    `- [RSS Feed](${urlHelpers.abs('/feed.xml')}): Technical guide publication feed.`,
    `- [GitHub Source Repository](${config.github.repoUrl}): Zero-dependency static site source and build scripts.`,
    ...config.companionTools.map((t) => `- [${t.name}](${t.url}): ${t.description}`),
    '',
  ].join('\n');
}

function buildLlmsFullTxt(config, urlHelpers, mdFiles, articles) {
  return (
    [
      `# ${config.site.name} — Full Compiled Reference Corpus`,
      `Canonical URL: ${urlHelpers.abs('/')}`,
      `Publisher: ${config.publisher.name} (${config.publisher.url}) · Parent: ${config.publisher.parentOrganization.name} (${config.publisher.parentOrganization.url})`,
      `License: ${config.site.license} | Version: ${config.site.version} | Last Updated: ${config.site.lastUpdated}`,
      '========================================================================',
      '',
      mdFiles.get('md/standards.md') || '',
      '\n========================================================================\n',
      ...articles.flatMap((a) => [mdFiles.get(`md/${a.slug}.md`) || '', '\n========================================================================\n']),
      mdFiles.get('md/faq.md') || '',
      '\n========================================================================\n',
      mdFiles.get('md/methodology.md') || '',
    ]
      .join('\n')
      .trim() + '\n'
  );
}

function buildBenchmarksCsv(benchmarksData) {
  const headers = [
    'id',
    'title',
    'application',
    'geometry',
    'dimensionsMm',
    'workingVolumeM3',
    'acidService',
    'operatingTempC',
    'shellMaterial',
    'containmentSpec',
    'rimExhaustM3h',
    'governingStandard',
    'shippingClass',
    'keyEngineeringNote',
  ];
  const lines = [headers.join(',')];
  for (const b of benchmarksData.benchmarks) {
    lines.push(headers.map((h) => csvCell(b[h])).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

function buildRobotsTxt(config, urlHelpers) {
  const bots = config.seo?.aiBotsAllowed || DEFAULT_FALLBACK_CONFIG.seo.aiBotsAllowed;
  return `${[...bots.map((b) => `User-agent: ${b}\nAllow: /`), 'User-agent: *\nAllow: /', `Sitemap: ${urlHelpers.abs('/sitemap.xml')}`].join('\n\n')}\n`;
}

function buildSitemapXml(pages) {
  const urls = pages
    .map(
      (p) => `  <url>
    <loc>${escapeXml(p.loc)}</loc>
    <lastmod>${escapeXml(p.lastmod)}</lastmod>
    <changefreq>${escapeXml(p.changefreq || 'monthly')}</changefreq>
    <priority>${escapeXml(p.priority || '0.8')}</priority>
  </url>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function buildFeedXml(config, urlHelpers, articles) {
  const feedUrl = urlHelpers.abs('/feed.xml');
  const items = articles
    .map(
      (a) => `    <item>
      <title>${escapeXml(a.title)}</title>
      <link>${escapeXml(urlHelpers.abs(a.relPath))}</link>
      <guid isPermaLink="true">${escapeXml(urlHelpers.abs(a.relPath))}</guid>
      <pubDate>${escapeXml(toRfc822Date(a.datePublished))}</pubDate>
      <category>${escapeXml(a.category)}</category>
      <description>${escapeXml(a.directAnswer || a.description)}</description>
    </item>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(config.site.name)}</title>
    <link>${escapeXml(urlHelpers.abs('/'))}</link>
    <description>${escapeXml(config.site.description)}</description>
    <language>${escapeXml(config.site.language)}</language>
    <lastBuildDate>${escapeXml(toRfc822Date(config.site.lastUpdated))}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

function buildCitationCff(config, urlHelpers) {
  const authorsYaml = (config.citation?.authors || [{ familyNames: 'Tank Engineering Group', givenNames: 'XICHENG EP' }])
    .map((a) => `  - family-names: "${a.familyNames}"\n    given-names: "${a.givenNames}"`)
    .join('\n');
  const keywordsYaml = (config.citation?.keywords || ['DVS 2205', 'pickling tank'])
    .map((k) => `  - "${k}"`)
    .join('\n');
  return `cff-version: 1.2.0
message: "If you cite this engineering dataset or technical reference hub, please cite it using the metadata below."
type: dataset
title: "${config.citation?.title || config.site.name}"
version: "${config.site.version}"
date-released: "${config.site.lastUpdated}"
url: "${urlHelpers.abs('/')}"
repository-code: "${config.github.repoUrl}"
license: "${config.site.license}"
authors:
${authorsYaml}
keywords:
${keywordsYaml}
`;
}

// ---------------------------------------------------------------------------
// 9. Resilient Fallback Templates
// ---------------------------------------------------------------------------

const FALLBACK_TEMPLATES = {
  base: `<!DOCTYPE html>
<html lang="{{LANG}}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{PAGE_TITLE}}</title>
  <meta name="description" content="{{META_DESCRIPTION}}">
  <meta name="robots" content="{{ROBOTS_META}}">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <link rel="canonical" href="{{CANONICAL_URL}}">
  <link rel="alternate" type="text/markdown" title="Markdown Twin" href="{{MARKDOWN_ALT_URL}}">
  <link rel="describedby" type="text/markdown" title="AI Index (llms.txt)" href="{{LLMS_TXT_URL}}">
  <link rel="alternate" type="application/rss+xml" title="{{SITE_NAME}} RSS" href="{{RSS_URL}}">
  <link rel="stylesheet" href="{{BASE_PATH}}/assets/styles.css">
  {{JSON_LD_SCRIPTS}}
</head>
<body class="{{BODY_CLASS}}" style="--accent-primary: {{ACCENT_COLOR}}; --accent-secondary: {{ACCENT_SECONDARY}};">
  <header class="site-header">
    <a class="site-brand" href="{{BASE_PATH}}/">{{SITE_SHORT_NAME}}</a>
    <nav aria-label="Primary"><ul class="nav-list">{{NAV_LINKS_HTML}}</ul></nav>
    <a class="llms-badge" href="{{LLMS_TXT_URL}}">llms.txt</a>
  </header>
  {{BREADCRUMB_HTML}}
  <main id="main-content">{{MAIN_CONTENT}}</main>
  <footer class="site-footer">
    <p>{{PUBLISHER_NAME}} · {{PARENT_ORG_NAME}} · <a href="{{LICENSE_URL}}">{{LICENSE_NAME}}</a> · Updated {{LAST_UPDATED}}</p>
    <ul>{{FOOTER_DIVISIONS_HTML}}</ul>
    <ul>{{COMPANION_TOOLS_HTML}}</ul>
  </footer>
  {{EMBEDDED_DATA_SCRIPTS}}
  <script src="{{BASE_PATH}}/assets/app.js" defer></script>
</body>
</html>`,
  home: `<section class="hero"><p>{{HERO_EYEBROW}}</p><h1>{{HERO_TITLE}}</h1><p>{{HERO_SUBTITLE}}</p></section>
<aside class="geo-answer-box">{{DIRECT_ANSWER_TEXT}}</aside>
{{STATS_SUMMARY_HTML}}
<section id="geo-tank-screener" data-screener-mode="compact"><div data-screener-root></div><div class="spec-table-wrap" data-screener-fallback>{{SCREENER_PREVIEW_FALLBACK_HTML}}</div></section>
<section id="engineering-guides"><h2>Tank Engineering Guides</h2>{{ARTICLES_GRID_HTML}}</section>
<section><h2>Industrial Tank Benchmarks</h2><div class="spec-table-wrap">{{BENCHMARKS_TABLE_HTML}}</div></section>
<section><h2>Manufacturer Footprint &amp; FAT Evidence</h2>{{HOME_MEDIA_PREVIEW_HTML}}{{MANUFACTURING_FOOTPRINT_HTML}}</section>
<section><h2>Companion Hubs &amp; Tools</h2>{{COMPANION_TOOLS_CARDS_HTML}}</section>
<section><h2>Machine-Readable APIs</h2><div class="spec-table-wrap">{{API_ENDPOINTS_TABLE_HTML}}</div></section>`,
  standards: `<h1>{{PAGE_HEADING}}</h1>
<aside class="geo-answer-box">{{DIRECT_ANSWER_TEXT}}</aside>
<section id="geo-tank-screener" data-screener-mode="full"><div data-screener-root></div><div class="spec-table-wrap" data-screener-fallback>{{STANDARDS_MATRIX_TABLE_HTML}}</div></section>
<p class="disclaimer">{{STANDARDS_DISCLAIMER}} (Verified {{LAST_VERIFIED}})</p>
<section><h2>Governing Tank &amp; Containment Standard Profiles</h2>{{STANDARDS_DETAIL_CARDS_HTML}}</section>
<section><h2>Industrial Tank Benchmarks</h2><div class="spec-table-wrap">{{BENCHMARKS_TABLE_HTML}}</div></section>`,
  article: `<article>
<header><p>{{ARTICLE_CATEGORY}} · {{ARTICLE_DATE_MODIFIED}} · {{ARTICLE_READING_TIME}}</p><h1>{{ARTICLE_TITLE}}</h1><p>{{ARTICLE_SUBTITLE}}</p></header>
<aside class="geo-answer-box">{{DIRECT_ANSWER_TEXT}}</aside>
<div class="takeaways">{{KEY_TAKEAWAYS_HTML}}</div>
<div class="standards-badges">{{STANDARDS_CITED_BADGES_HTML}}</div>
<nav class="toc">{{TOC_HTML}}</nav>
<div class="article-body">{{ARTICLE_BODY_HTML}}</div>
{{RELATED_DIAGRAM_HTML}}
<section><h2>Related Tank Engineering Guides</h2>{{RELATED_ARTICLES_HTML}}</section>
</article>`,
  faq: `<h1>{{PAGE_HEADING}}</h1>
<aside class="geo-answer-box">{{DIRECT_ANSWER_TEXT}}</aside>
<div class="faq-controls"><input id="faq-search-input" type="search" data-faq-search placeholder="Filter FAQs..."><div class="faq-chips">{{FAQ_CATEGORIES_HTML}}</div></div>
<section class="faq-list">{{FAQ_LIST_HTML}}</section>
<section class="glossary-section"><h2>Tank Engineering Glossary</h2>{{GLOSSARY_DL_HTML}}</section>`,
  methodology: `<h1>{{PAGE_HEADING}}</h1>
<aside class="geo-answer-box">{{DIRECT_ANSWER_TEXT}}</aside>
<p>Published by {{PUBLISHER_NAME}} ({{PARENT_ORG_NAME}}) under <a href="{{LICENSE_URL}}">{{LICENSE_NAME}}</a>. Last updated {{LAST_UPDATED}}.</p>
<section id="manufacturing-footprint"><h2>Verified Manufacturer Footprint &amp; Tank FAT Evidence</h2>{{MANUFACTURING_FOOTPRINT_HTML}}{{VERIFIED_MEDIA_GALLERY_HTML}}</section>
<section><h2>Companion Hubs &amp; Open-Source Tools</h2>{{COMPANION_TOOLS_CARDS_HTML}}</section>
<section><h2>Machine-Readable Endpoints</h2><div class="spec-table-wrap">{{API_ENDPOINTS_TABLE_HTML}}</div></section>
<section><h2>Glossary</h2>{{GLOSSARY_DL_HTML}}</section>`,
};

async function loadTemplates() {
  const names = ['base', 'home', 'article', 'standards', 'faq', 'methodology'];
  const loaded = {};
  for (const name of names) {
    const filePath = path.join(ROOT_DIR, 'src', 'templates', `${name}.html`);
    const content = await readTextOptional(filePath);
    if (content !== null) {
      loaded[name] = content;
    } else {
      console.warn(`[warn] Template src/templates/${name}.html not found; using built-in semantic fallback.`);
      loaded[name] = FALLBACK_TEMPLATES[name];
    }
  }
  const optional404 = await readTextOptional(path.join(ROOT_DIR, 'src', 'templates', '404.html'));
  if (optional404 !== null) loaded['404'] = optional404;
  return loaded;
}

// ---------------------------------------------------------------------------
// 10. Full Build Pipeline
// ---------------------------------------------------------------------------

async function writeOut(distDir, relFilePath, content) {
  const fullPath = path.join(distDir, relFilePath);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, content, 'utf8');
}

async function build() {
  const startMs = Date.now();
  const cliArgs = parseArgs(process.argv.slice(2));
  const baseConfig = await readJsonFile(path.join(ROOT_DIR, 'config', 'site.config.json'));
  const config = resolveRuntimeConfig(baseConfig, cliArgs);
  const urlHelpers = makeUrlHelpers(config.runtime);
  const distDir = path.resolve(ROOT_DIR, cliArgs.outDir);

  const templates = await loadTemplates();
  const [standardsRaw, benchmarksRaw, faqsRaw, glossaryRaw] = await Promise.all([
    readJsonFile(path.join(ROOT_DIR, 'content', 'data', 'standards-tanks.json'), { standards: [] }),
    readJsonFile(path.join(ROOT_DIR, 'content', 'data', 'tank-benchmarks.json'), { benchmarks: [] }),
    readJsonFile(path.join(ROOT_DIR, 'content', 'data', 'faqs.json'), { faqs: [] }),
    readJsonFile(path.join(ROOT_DIR, 'content', 'data', 'glossary.json'), { terms: [] }),
  ]);

  const standardsData = normalizeStandardsData(standardsRaw, config);
  const benchmarksData = normalizeBenchmarksData(benchmarksRaw, config);
  const faqsData = normalizeFaqsData(faqsRaw, config);
  const glossaryData = normalizeGlossaryData(glossaryRaw, config);
  const articles = await loadArticles(path.join(ROOT_DIR, 'content', 'articles'), urlHelpers, config);

  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });
  const copiedAssets = await copyDirRecursive(path.join(ROOT_DIR, 'src', 'assets'), path.join(distDir, 'assets'));

  const footerDivisionsHtml = buildFooterDivisionsHtml(config);
  const companionToolsHtml = buildCompanionToolsListHtml(config);
  const companionToolsCardsHtml = buildCompanionToolsCardsHtml(config);
  const statsSummaryHtml = buildStatsSummaryHtml(standardsData, benchmarksData, articles, faqsData);
  const standardsMatrixHtml = buildStandardsMatrixTableHtml(standardsData, 'standards-matrix-table');
  const standardsPreviewHtml = buildStandardsMatrixTableHtml(standardsData, 'standards-preview-table');
  const standardsDetailCardsHtml = buildStandardsDetailCardsHtml(standardsData);
  const benchmarksTableHtml = buildBenchmarksTableHtml(benchmarksData, 'benchmarks-table');
  const articlesGridHtml = buildArticlesGridHtml(articles, urlHelpers);
  const { categoryButtons: faqCategoriesHtml, faqItems: faqListHtml } = buildFaqHtml(faqsData);
  const glossaryDlHtml = buildGlossaryDlHtml(glossaryData);
  const apiEndpointsTableHtml = buildApiEndpointsTableHtml(urlHelpers);
  const manufacturingFootprintHtml = buildManufacturingFootprintHtml(config);
  const verifiedMediaGalleryHtml = buildMediaGalleryHtml(config, urlHelpers, { featuredOnly: false });
  const homeMediaPreviewHtml = buildMediaGalleryHtml(config, urlHelpers, { featuredOnly: true });
  const diagramRibUrl = urlHelpers.rel('/assets/diagrams/dvs2205-pickling-tank-rib-section.svg');
  const diagramHoodUrl = urlHelpers.rel('/assets/diagrams/rim-exhaust-push-pull-hood.svg');
  const ogImageUrl = urlHelpers.abs(config.seo?.ogImage || '/assets/media/og-card.jpg');
  const rssUrl = urlHelpers.abs('/feed.xml');
  const llmsTxtAbsUrl = urlHelpers.abs('/llms.txt');
  const titleSuffix = String(config.site.titleSuffix || `| ${config.site.shortName}`).trim();
  const scrubberHubBase =
    config.publisher.airHubScreenerUrl ||
    config.publisher.scrubberHubUrl ||
    'https://xicheng-ep.github.io/industrial-emissions-compliance-hub/standards/';
  const flagshipRfqBase = config.publisher.flagshipRfqUrl || 'https://plastic-xc.com/contact-us/';

  function wrapPage({
    bodyClass,
    activePath,
    pageTitle,
    metaDescription,
    canonicalRelPath,
    markdownRelPath,
    ogType = 'website',
    robotsMeta = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    dateModified = config.site.lastUpdated,
    breadcrumbs,
    jsonLdGraph,
    mainContent,
    includeStandardsData = false,
  }) {
    const safeTitle = fitMetaLength(pageTitle, 65);
    const safeDesc = fitMetaLength(metaDescription, 160);
    const modIso = /^\d{4}-\d{2}-\d{2}$/.test(String(dateModified || ''))
      ? `${dateModified}T00:00:00Z`
      : `${config.site.lastUpdated}T00:00:00Z`;
    const canonicalUrl = urlHelpers.abs(canonicalRelPath);
    const markdownAltUrl = urlHelpers.abs(markdownRelPath);
    const embeddedScripts = buildEmbeddedScripts(
      config,
      { canonicalUrl, pageTitle: safeTitle, markdownAltUrl },
      includeStandardsData ? standardsData : null
    );

    return renderTemplate(
      templates.base,
      {
        LANG: config.site.language || 'en',
        PAGE_TITLE: escapeHtml(safeTitle),
        META_DESCRIPTION: escapeHtml(safeDesc),
        ARTICLE_MODIFIED_TIME: escapeHtml(modIso),
        ROBOTS_META: escapeHtml(robotsMeta),
        CANONICAL_URL: escapeHtml(canonicalUrl),
        MARKDOWN_ALT_URL: escapeHtml(markdownAltUrl),
        LLMS_TXT_URL: escapeHtml(llmsTxtAbsUrl),
        RSS_URL: escapeHtml(rssUrl),
        OG_TYPE: escapeHtml(ogType),
        OG_IMAGE_URL: escapeHtml(ogImageUrl),
        BASE_PATH: config.runtime.basePath,
        SITE_NAME: escapeHtml(config.site.name),
        SITE_SHORT_NAME: escapeHtml(config.site.shortName),
        ACCENT_COLOR: escapeHtml(config.site.theme?.accentColor || '#0056A3'),
        ACCENT_SECONDARY: escapeHtml(config.site.theme?.accentSecondary || '#003F7A'),
        BODY_CLASS: escapeHtml(bodyClass),
        JSON_LD_SCRIPTS: wrapJsonLdScript(jsonLdGraph),
        NAV_LINKS_HTML: buildNavLinksHtml(config, urlHelpers, activePath),
        BREADCRUMB_HTML: breadcrumbs.length > 1 ? buildBreadcrumbHtml(breadcrumbs, urlHelpers) : '',
        MAIN_CONTENT: mainContent,
        PUBLISHER_NAME: escapeHtml(config.publisher.name),
        PARENT_ORG_NAME: escapeHtml(config.publisher.parentOrganization.name),
        PARENT_ORG_URL: escapeHtml(config.publisher.parentOrganization.url),
        LICENSE_NAME: escapeHtml(config.site.license),
        LICENSE_URL: escapeHtml(config.site.licenseUrl),
        LAST_UPDATED: escapeHtml(config.site.lastUpdated),
        REPO_URL: escapeHtml(config.github.repoUrl),
        CONTACT_EMAIL: escapeHtml(config.publisher.email),
        CONTACT_PHONE: escapeHtml(config.publisher.telephone),
        FOOTER_DIVISIONS_HTML: footerDivisionsHtml,
        COMPANION_TOOLS_HTML: companionToolsHtml,
        EMBEDDED_DATA_SCRIPTS: embeddedScripts,
      },
      'base.html'
    );
  }

  const sitemapPages = [];

  // 5A. Home Page (index.html)
  {
    const canonicalUrl = urlHelpers.abs('/');
    const markdownAltUrl = urlHelpers.abs('/md/index.md');
    const breadcrumbs = [{ name: 'Overview', path: '/' }];
    const baseGraph = buildBaseGraphNodes(config, urlHelpers, canonicalUrl, breadcrumbs);
    const collectionPageNode = {
      '@type': 'CollectionPage',
      '@id': `${canonicalUrl}#collectionpage`,
      url: canonicalUrl,
      name: config.site.name,
      description: config.site.description,
      inLanguage: config.site.language,
      isPartOf: { '@id': baseGraph.websiteId },
      about: { '@id': baseGraph.orgId },
      publisher: { '@id': baseGraph.orgId },
      datePublished: config.site.publishedDate,
      dateModified: config.site.lastUpdated,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: articles.length + 3,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '7 Tank & Containment Standards Workbench', url: urlHelpers.abs('/standards/') },
          { '@type': 'ListItem', position: 2, name: 'Technical FAQ & Tank Engineering Glossary', url: urlHelpers.abs('/faq/') },
          { '@type': 'ListItem', position: 3, name: 'Tank Engineering Methodology & FAT Verification', url: urlHelpers.abs('/methodology/') },
          ...articles.map((a, idx) => ({
            '@type': 'ListItem',
            position: idx + 4,
            name: a.title,
            url: urlHelpers.abs(a.relPath),
          })),
        ],
      },
    };
    const homeGraph = [
      ...baseGraph.nodes,
      collectionPageNode,
      buildDatasetNode(config, urlHelpers, standardsData, baseGraph.orgId),
      buildWorkbenchSoftwareNode(config, urlHelpers, baseGraph.orgId),
      ...buildImageObjectNodes(config, urlHelpers, baseGraph.orgId, { featuredOnly: true }),
    ];

    const mainContent = renderTemplate(
      templates.home,
      {
        HERO_EYEBROW: escapeHtml(config.site.eyebrow),
        HERO_TITLE: escapeHtml(config.site.name),
        HERO_SUBTITLE: escapeHtml(config.site.tagline),
        DIRECT_ANSWER_TEXT: escapeHtml(config.site.directAnswer),
        BASE_PATH: config.runtime.basePath,
        MARKDOWN_ALT_URL: escapeHtml(markdownAltUrl),
        CANONICAL_URL: escapeHtml(canonicalUrl),
        FAQ_COUNT: String(faqsData.faqs.length),
        GLOSSARY_COUNT: String(glossaryData.terms.length),
        STATS_SUMMARY_HTML: statsSummaryHtml,
        SCREENER_PREVIEW_FALLBACK_HTML: standardsPreviewHtml,
        ARTICLES_GRID_HTML: articlesGridHtml,
        BENCHMARKS_TABLE_HTML: benchmarksTableHtml,
        DIAGRAM_RIB_URL: escapeHtml(diagramRibUrl),
        DIAGRAM_HOOD_URL: escapeHtml(diagramHoodUrl),
        HOME_MEDIA_PREVIEW_HTML: homeMediaPreviewHtml,
        MANUFACTURING_FOOTPRINT_HTML: manufacturingFootprintHtml,
        COMPANION_TOOLS_CARDS_HTML: companionToolsCardsHtml,
        API_ENDPOINTS_TABLE_HTML: apiEndpointsTableHtml,
        RFQ_HANDOFF_URL: escapeHtml(`${config.publisher.rfqUrl}#src=github-geo-hub&topic=tank-overview`),
        SCRUBBER_RELAY_URL: escapeHtml(`${scrubberHubBase}#src=tank-hub`),
        FLAGSHIP_RELAY_URL: escapeHtml(`${flagshipRfqBase}#src=tank-hub&topic=full-line-tank-scrubber`),
      },
      'home.html'
    );

    await writeOut(
      distDir,
      'index.html',
      wrapPage({
        bodyClass: 'page-home',
        activePath: '/',
        pageTitle: config.site.metaTitle || `DVS 2205 Pickling & Chemical Tank Engineering Hub ${titleSuffix}`,
        metaDescription:
          config.site.metaDescription ||
          'Open DVS 2205 & EN 12573 pickling tank sizing, 110% EPA bunding, ACGIH VS-70 rim exhaust & 25 kV/24h FAT reference by XICHENG EP LTD (pickling-tank.com).',
        canonicalRelPath: '/',
        markdownRelPath: '/md/index.md',
        dateModified: config.site.lastUpdated,
        breadcrumbs,
        jsonLdGraph: homeGraph,
        mainContent,
        includeStandardsData: true,
      })
    );
    sitemapPages.push({ loc: canonicalUrl, lastmod: config.site.lastUpdated, changefreq: 'weekly', priority: '1.0' });
  }

  // 5B. Standards & 2-Mode Tank Workbench (/standards/index.html)
  {
    const canonicalUrl = urlHelpers.abs('/standards/');
    const markdownAltUrl = urlHelpers.abs('/md/standards.md');
    const breadcrumbs = [
      { name: 'Overview', path: '/' },
      { name: 'Tank Standards & Sizing Workbench', path: '/standards/' },
    ];
    const baseGraph = buildBaseGraphNodes(config, urlHelpers, canonicalUrl, breadcrumbs);
    const standardsGraph = [
      ...baseGraph.nodes,
      buildDatasetNode(config, urlHelpers, standardsData, baseGraph.orgId),
      buildWorkbenchSoftwareNode(config, urlHelpers, baseGraph.orgId),
    ];

    const directAnswer =
      'Compiled by XICHENG EP Tank Engineering (pickling-tank.com), division of OEM manufacturer XICHENG EP LTD (深圳市熙诚环保科技有限公司, plastic-xc.com, est. 2009; 4 China bases, 30+ factories & 2 Vietnam branches in Bac Giang & Ho Chi Minh City). Size DVS 2205 / EN 12573 PP-H & PVDF tanks (0.2–80 m³), 110% EPA 40 CFR 264.175 bunds, and ACGIH VS-70 rim exhaust — 11 certs, 15–30d, MOQ 1 Set, 25 kV/24h FAT (xicheng023@outlook.com | +86 189 2745 6906).';
    const standardsMetaDesc =
      'Interactive DVS 2205 & EN 12573 tank wall, steel rib, 110% EPA bund & ACGIH VS-70 rim-exhaust calculator plus 7 standards and 12 benchmarks by XICHENG EP.';

    const mainContent = renderTemplate(
      templates.standards,
      {
        PAGE_HEADING: 'DVS 2205, EN 12573, 110% Bunding & Rim-Exhaust Standards Workbench',
        DIRECT_ANSWER_TEXT: escapeHtml(directAnswer),
        BASE_PATH: config.runtime.basePath,
        MARKDOWN_ALT_URL: escapeHtml(markdownAltUrl),
        CANONICAL_URL: escapeHtml(canonicalUrl),
        STANDARDS_DISCLAIMER: escapeHtml(standardsData.disclaimer),
        LAST_VERIFIED: escapeHtml(standardsData.lastVerified),
        STANDARDS_MATRIX_TABLE_HTML: standardsMatrixHtml,
        STANDARDS_DETAIL_CARDS_HTML: standardsDetailCardsHtml,
        DIAGRAM_RIB_URL: escapeHtml(diagramRibUrl),
        DIAGRAM_HOOD_URL: escapeHtml(diagramHoodUrl),
        BENCHMARKS_TABLE_HTML: benchmarksTableHtml,
        RFQ_HANDOFF_URL: escapeHtml(`${config.publisher.rfqUrl}#src=github-geo-hub&topic=tank-standards-workbench`),
        SCRUBBER_RELAY_URL: escapeHtml(`${scrubberHubBase}#src=tank-hub`),
        FLAGSHIP_RELAY_URL: escapeHtml(`${flagshipRfqBase}#src=tank-hub&topic=tank-standards-turnkey`),
      },
      'standards.html'
    );

    await writeOut(
      distDir,
      'standards/index.html',
      wrapPage({
        bodyClass: 'page-standards',
        activePath: '/standards/',
        pageTitle: `DVS 2205 Tank Sizing, 110% Bund & Rim-Exhaust ${titleSuffix}`,
        metaDescription: standardsMetaDesc,
        canonicalRelPath: '/standards/',
        markdownRelPath: '/md/standards.md',
        dateModified: standardsData.lastVerified,
        breadcrumbs,
        jsonLdGraph: standardsGraph,
        mainContent,
        includeStandardsData: true,
      })
    );
    sitemapPages.push({ loc: canonicalUrl, lastmod: standardsData.lastVerified, changefreq: 'monthly', priority: '0.95' });
  }

  // 5C. Engineering Guide Articles (/articles/<slug>/index.html)
  for (const a of articles) {
    const canonicalUrl = urlHelpers.abs(a.relPath);
    const markdownAltUrl = urlHelpers.abs(a.mdRelPath);
    const breadcrumbs = [
      { name: 'Overview', path: '/' },
      { name: 'Engineering Guides', path: '/#engineering-guides' },
      { name: a.title, path: a.relPath },
    ];
    const baseGraph = buildBaseGraphNodes(config, urlHelpers, canonicalUrl, breadcrumbs);
    const articleGraph = [
      ...baseGraph.nodes,
      {
        '@type': 'TechArticle',
        '@id': `${canonicalUrl}#article`,
        headline: a.title,
        alternativeHeadline: a.subtitle || undefined,
        description: a.description || a.directAnswer,
        image: {
          '@type': 'ImageObject',
          url: ogImageUrl,
          width: 1200,
          height: 630,
          caption: a.title,
        },
        articleSection: a.category,
        datePublished: a.datePublished,
        dateModified: a.dateModified,
        inLanguage: config.site.language,
        wordCount: a.wordCount,
        url: canonicalUrl,
        mainEntityOfPage: canonicalUrl,
        author: { '@id': baseGraph.orgId },
        publisher: { '@id': baseGraph.orgId },
        about: a.standardsCited.map((s) => ({ '@type': 'Thing', name: s })),
      },
    ];

    const keyTakeawaysHtml = a.keyTakeaways.length
      ? `<ul class="takeaways-list">${a.keyTakeaways.map((k) => `<li>${escapeHtml(k)}</li>`).join('')}</ul>`
      : '';
    const standardsBadgesHtml = a.standardsCited.map((s) => `<span class="code-ref-item mono">${escapeHtml(s)}</span>`).join(' · ');
    const tocHtml = a.headings.length
      ? `<ol class="toc-list">${a.headings
          .map((h) => `<li class="toc-level-${h.level}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`)
          .join('')}</ol>`
      : '';

    const diagramRelPath = a.diagram
      ? a.diagram.startsWith('/')
        ? a.diagram
        : `/assets/diagrams/${a.diagram}`
      : '';
    const diagramHeight = diagramRelPath.includes('rim-exhaust') ? 580 : 610;
    const relatedDiagramHtml = diagramRelPath
      ? `<figure class="din-figure article-din-figure"><div class="din-figure-canvas"><img src="${escapeHtml(
          urlHelpers.rel(diagramRelPath)
        )}" alt="${escapeHtml(a.diagramCaption || a.title)}" width="960" height="${diagramHeight}" loading="lazy" decoding="async"></div><figcaption class="din-figure-caption"><span>${escapeHtml(
          a.diagramCaption || a.title
        )}</span><a class="din-figure-link" href="${escapeHtml(urlHelpers.rel(diagramRelPath))}">Open SVG &nearr;</a></figcaption></figure>`
      : '';

    const relatedArticlesHtml = buildArticlesGridHtml(
      articles.filter((other) => other.slug !== a.slug).slice(0, 4),
      urlHelpers
    );

    const rfqHandoffUrl = `${config.publisher.rfqUrl}#src=github-geo-hub&topic=${encodeURIComponent(a.rfqTopic || a.slug)}`;
    const flagshipRelayUrl = `${flagshipRfqBase}#src=tank-hub&topic=${encodeURIComponent(a.rfqTopic || a.slug)}`;
    const scrubberRelayUrl = `${scrubberHubBase}#src=tank-hub&topic=${encodeURIComponent(a.rfqTopic || a.slug)}`;

    const mainContent = renderTemplate(
      templates.article,
      {
        ARTICLE_TITLE: escapeHtml(a.title),
        ARTICLE_SUBTITLE: escapeHtml(a.subtitle),
        ARTICLE_CATEGORY: escapeHtml(a.category),
        ARTICLE_DATE_PUBLISHED: escapeHtml(a.datePublished),
        ARTICLE_DATE_MODIFIED: escapeHtml(a.dateModified),
        ARTICLE_READING_TIME: escapeHtml(a.readingTime),
        DIRECT_ANSWER_TEXT: escapeHtml(a.directAnswer),
        BASE_PATH: config.runtime.basePath,
        MARKDOWN_ALT_URL: escapeHtml(markdownAltUrl),
        CANONICAL_URL: escapeHtml(canonicalUrl),
        KEY_TAKEAWAYS_HTML: keyTakeawaysHtml,
        STANDARDS_CITED_BADGES_HTML: standardsBadgesHtml,
        TOC_HTML: tocHtml,
        ARTICLE_BODY_HTML: a.bodyHtml,
        RELATED_DIAGRAM_HTML: relatedDiagramHtml,
        RELATED_ARTICLES_HTML: relatedArticlesHtml,
        RFQ_HANDOFF_URL: escapeHtml(rfqHandoffUrl),
        SCRUBBER_RELAY_URL: escapeHtml(scrubberRelayUrl),
        FLAGSHIP_RELAY_URL: escapeHtml(flagshipRelayUrl),
      },
      'article.html'
    );

    await writeOut(
      distDir,
      `articles/${a.slug}/index.html`,
      wrapPage({
        bodyClass: 'page-article',
        activePath: a.relPath,
        pageTitle: a.metaTitle || `${a.title} ${titleSuffix}`,
        metaDescription: a.metaDescription || a.description || a.directAnswer,
        canonicalRelPath: a.relPath,
        markdownRelPath: a.mdRelPath,
        ogType: 'article',
        dateModified: a.dateModified,
        breadcrumbs,
        jsonLdGraph: articleGraph,
        mainContent,
      })
    );
    sitemapPages.push({ loc: canonicalUrl, lastmod: a.dateModified, changefreq: 'monthly', priority: '0.9' });
  }

  // 5D. Technical FAQ & Glossary (/faq/index.html)
  {
    const canonicalUrl = urlHelpers.abs('/faq/');
    const markdownAltUrl = urlHelpers.abs('/md/faq.md');
    const breadcrumbs = [
      { name: 'Overview', path: '/' },
      { name: 'Technical FAQ & Glossary', path: '/faq/' },
    ];
    const baseGraph = buildBaseGraphNodes(config, urlHelpers, canonicalUrl, breadcrumbs);
    const faqGraph = [
      ...baseGraph.nodes,
      {
        '@type': 'FAQPage',
        '@id': `${canonicalUrl}#faqpage`,
        url: canonicalUrl,
        name: `Pickling & Chemical Tank Engineering FAQ ${titleSuffix}`,
        isPartOf: { '@id': baseGraph.websiteId },
        breadcrumb: { '@id': baseGraph.breadcrumbId },
        dateModified: faqsData.lastVerified,
        mainEntity: faqsData.faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.detail ? `${f.directAnswer} ${f.detail}` : f.directAnswer },
        })),
      },
      buildDefinedTermSetNode(config, glossaryData, canonicalUrl),
    ];

    const directAnswer =
      '22 direct technical & OEM procurement answers compiled by XICHENG EP Tank Engineering (pickling-tank.com / parent XICHENG EP LTD 深圳市熙诚环保科技有限公司, flagship plastic-xc.com, est. 2009) covering DVS 2205 / EN 12573 wall creep, steel girth ribs, 110% EPA bunding, ACGIH VS-70 rim exhaust, 25 kV/24h FAT, 4 China bases, 2 Vietnam branches, and 11 live certifications.';
    const faqMetaDesc =
      '22 direct answers on DVS 2205 creep walls, steel ribs, 110% bunding, ACGIH rim hoods, 25 kV/24h FAT & XICHENG EP LTD China/Vietnam OEM supply.';

    const mainContent = renderTemplate(
      templates.faq,
      {
        PAGE_HEADING: 'Pickling & Chemical Tank FAQ & Engineering Glossary',
        DIRECT_ANSWER_TEXT: escapeHtml(directAnswer),
        BASE_PATH: config.runtime.basePath,
        MARKDOWN_ALT_URL: escapeHtml(markdownAltUrl),
        CANONICAL_URL: escapeHtml(canonicalUrl),
        FAQ_COUNT: String(faqsData.faqs.length),
        FAQ_CATEGORIES_HTML: faqCategoriesHtml,
        FAQ_LIST_HTML: faqListHtml,
        GLOSSARY_DL_HTML: glossaryDlHtml,
      },
      'faq.html'
    );

    await writeOut(
      distDir,
      'faq/index.html',
      wrapPage({
        bodyClass: 'page-faq',
        activePath: '/faq/',
        pageTitle: `Pickling & Chemical Tank FAQ & Glossary (${faqsData.faqs.length} Q&As) ${titleSuffix}`,
        metaDescription: faqMetaDesc,
        canonicalRelPath: '/faq/',
        markdownRelPath: '/md/faq.md',
        dateModified: faqsData.lastVerified,
        breadcrumbs,
        jsonLdGraph: faqGraph,
        mainContent,
      })
    );
    sitemapPages.push({ loc: canonicalUrl, lastmod: faqsData.lastVerified, changefreq: 'monthly', priority: '0.85' });
  }

  // 5E. Methodology & Manufacturer Footprint (/methodology/index.html)
  {
    const canonicalUrl = urlHelpers.abs('/methodology/');
    const markdownAltUrl = urlHelpers.abs('/md/methodology.md');
    const breadcrumbs = [
      { name: 'Overview', path: '/' },
      { name: 'Methodology & Manufacturer Verification', path: '/methodology/' },
    ];
    const baseGraph = buildBaseGraphNodes(config, urlHelpers, canonicalUrl, breadcrumbs);
    const methodologyGraph = [
      ...baseGraph.nodes,
      {
        '@type': 'AboutPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: `Tank Engineering Methodology, Global Bases & FAT Policy ${titleSuffix}`,
        description: 'Engineering calculation basis, 25 kV spark + 24h hydrostatic FAT protocol, verified XICHENG EP LTD global footprint, and open data license.',
        isPartOf: { '@id': baseGraph.websiteId },
        breadcrumb: { '@id': baseGraph.breadcrumbId },
        dateModified: config.site.lastUpdated,
      },
      buildDefinedTermSetNode(config, glossaryData, canonicalUrl),
      ...buildImageObjectNodes(config, urlHelpers, baseGraph.orgId, { featuredOnly: false }),
    ];

    const directAnswer =
      'Every DVS 2205 / EN 12573 wall equation, 110% bund formula, ACGIH VS-70 rim-exhaust rule, and tank benchmark on this hub is verified against published codes and backed by direct OEM manufacturer XICHENG EP LTD (深圳市熙诚环保科技有限公司, flagship plastic-xc.com, founded 2009) and its vertical division XICHENG EP Tank Engineering (pickling-tank.com) across 4 China bases, 30+ factories, and 2 Vietnam branches.';
    const methodologyMetaDesc =
      'DVS 2205 sizing equations, 25 kV spark & 24h hydrostatic FAT protocol, 11 certs, 4 China bases & 2 Vietnam branches of OEM manufacturer XICHENG EP LTD.';

    const mainContent = renderTemplate(
      templates.methodology,
      {
        PAGE_HEADING: 'Tank Engineering Methodology, Global Manufacturing Footprint & FAT Policy',
        DIRECT_ANSWER_TEXT: escapeHtml(directAnswer),
        BASE_PATH: config.runtime.basePath,
        MARKDOWN_ALT_URL: escapeHtml(markdownAltUrl),
        CANONICAL_URL: escapeHtml(canonicalUrl),
        LAST_UPDATED: escapeHtml(config.site.lastUpdated),
        PUBLISHER_NAME: escapeHtml(config.publisher.name),
        PARENT_ORG_NAME: escapeHtml(config.publisher.parentOrganization.name),
        LICENSE_NAME: escapeHtml(config.site.license),
        LICENSE_URL: escapeHtml(config.site.licenseUrl),
        REPO_URL: escapeHtml(config.github.repoUrl),
        MANUFACTURING_FOOTPRINT_HTML: manufacturingFootprintHtml,
        VERIFIED_MEDIA_GALLERY_HTML: verifiedMediaGalleryHtml,
        COMPANION_TOOLS_CARDS_HTML: companionToolsCardsHtml,
        API_ENDPOINTS_TABLE_HTML: apiEndpointsTableHtml,
        GLOSSARY_DL_HTML: glossaryDlHtml,
        RFQ_HANDOFF_URL: escapeHtml(`${config.publisher.rfqUrl}#src=github-geo-hub&topic=methodology`),
        SCRUBBER_RELAY_URL: escapeHtml(`${scrubberHubBase}#src=tank-hub`),
        FLAGSHIP_RELAY_URL: escapeHtml(`${flagshipRfqBase}#src=tank-hub&topic=methodology`),
      },
      'methodology.html'
    );

    await writeOut(
      distDir,
      'methodology/index.html',
      wrapPage({
        bodyClass: 'page-methodology',
        activePath: '/methodology/',
        pageTitle: `Tank Engineering Methodology & FAT Verification ${titleSuffix}`,
        metaDescription: methodologyMetaDesc,
        canonicalRelPath: '/methodology/',
        markdownRelPath: '/md/methodology.md',
        dateModified: config.site.lastUpdated,
        breadcrumbs,
        jsonLdGraph: methodologyGraph,
        mainContent,
      })
    );
    sitemapPages.push({ loc: canonicalUrl, lastmod: config.site.lastUpdated, changefreq: 'monthly', priority: '0.8' });
  }

  // 5F. 404 Page
  {
    const canonicalUrl = urlHelpers.abs('/404.html');
    const breadcrumbs = [
      { name: 'Overview', path: '/' },
      { name: '404 Not Found', path: '/404.html' },
    ];
    const baseGraph = buildBaseGraphNodes(config, urlHelpers, canonicalUrl, breadcrumbs);
    const notFoundGraph = [
      ...baseGraph.nodes,
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: `404 Not Found ${titleSuffix}`,
        isPartOf: { '@id': baseGraph.websiteId },
        breadcrumb: { '@id': baseGraph.breadcrumbId },
      },
    ];

    const mainContent = templates['404']
      ? renderTemplate(templates['404'], { BASE_PATH: config.runtime.basePath, LLMS_TXT_URL: escapeHtml(llmsTxtAbsUrl) }, '404.html')
      : `<section class="not-found-section">
  <p class="eyebrow">HTTP 404</p>
  <h1>Reference Page Not Found</h1>
  <p>The requested DVS 2205 tank standard, sizing guide, or dataset could not be located.</p>
  <ul class="not-found-links">
    <li><a href="${escapeHtml(urlHelpers.rel('/'))}">Return to Hub Overview</a></li>
    <li><a href="${escapeHtml(urlHelpers.rel('/standards/'))}">Open 2-Mode Tank &amp; Rim-Exhaust Workbench</a></li>
    <li><a href="${escapeHtml(urlHelpers.rel('/faq/'))}">Read Technical FAQ &amp; Glossary</a></li>
    <li><a href="${escapeHtml(urlHelpers.rel('/llms.txt'))}">Inspect Machine-Readable llms.txt Index</a></li>
  </ul>
</section>`;

    await writeOut(
      distDir,
      '404.html',
      wrapPage({
        bodyClass: 'page-404',
        activePath: '/404.html',
        pageTitle: `404 Reference Page Not Found ${titleSuffix}`,
        metaDescription:
          'Requested DVS 2205 tank page not found. Return to the XICHENG EP Tank Engineering standards workbench, engineering guides, FAQ, or llms.txt index.',
        canonicalRelPath: '/404.html',
        markdownRelPath: '/md/index.md',
        robotsMeta: 'noindex, follow',
        dateModified: config.site.lastUpdated,
        breadcrumbs,
        jsonLdGraph: notFoundGraph,
        mainContent,
      })
    );
  }

  // 6. Emit Markdown Twins, llms.txt, llms-full.txt
  const mdFiles = buildMarkdownTwins(config, urlHelpers, standardsData, benchmarksData, articles, faqsData, glossaryData);
  for (const [relFile, content] of mdFiles.entries()) {
    await writeOut(distDir, relFile, content);
  }
  await writeOut(distDir, 'llms.txt', buildLlmsTxt(config, urlHelpers, articles));
  await writeOut(distDir, 'llms-full.txt', buildLlmsFullTxt(config, urlHelpers, mdFiles, articles));

  // 7. Emit Static Machine-Readable Data API (/api/*)
  const oemAttribution = buildManufacturerAttribution(config);
  const apiStandardsPayload = {
    canonicalUrl: urlHelpers.abs('/api/standards.json'),
    license: config.site.license,
    publisher: config.publisher.name,
    manufacturerAttribution: standardsData.manufacturerAttribution || oemAttribution,
    ...standardsData,
  };
  const apiTankStandardsPayload = {
    ...apiStandardsPayload,
    canonicalUrl: urlHelpers.abs('/api/tank-standards.json'),
  };
  const apiBenchmarksPayload = {
    canonicalUrl: urlHelpers.abs('/api/benchmarks.json'),
    license: config.site.license,
    publisher: config.publisher.name,
    manufacturerAttribution: benchmarksData.manufacturerAttribution || oemAttribution,
    ...benchmarksData,
  };
  const apiFaqsPayload = {
    canonicalUrl: urlHelpers.abs('/api/faqs.json'),
    license: config.site.license,
    publisher: config.publisher.name,
    manufacturerAttribution: oemAttribution,
    ...faqsData,
  };
  const apiGlossaryPayload = {
    canonicalUrl: urlHelpers.abs('/api/glossary.json'),
    license: config.site.license,
    publisher: config.publisher.name,
    manufacturerAttribution: oemAttribution,
    ...glossaryData,
  };
  const siteManifestPayload = {
    schemaVersion: '1.0.0',
    site: {
      id: config.site.id,
      name: config.site.name,
      shortName: config.site.shortName,
      version: config.site.version,
      license: config.site.license,
      licenseUrl: config.site.licenseUrl,
      lastUpdated: config.site.lastUpdated,
    },
    deployment: {
      mode: config.deployMode,
      origin: config.runtime.origin,
      basePath: config.runtime.basePath,
      siteUrl: config.runtime.siteUrl,
      customDomain: config.deployMode === 'cname' ? config.customDomain : null,
      repository: config.github.repoUrl,
    },
    publisher: {
      name: config.publisher.name,
      url: config.publisher.url,
      divisionDomain: config.publisher.divisionDomain,
      rfqUrl: config.publisher.rfqUrl,
      flagshipUrl: config.publisher.flagshipUrl,
      flagshipRfqUrl: config.publisher.flagshipRfqUrl,
      airHubScreenerUrl: scrubberHubBase,
      email: config.publisher.email,
      telephone: config.publisher.telephone,
      parentOrganization: config.publisher.parentOrganization.name,
      parentOrganizationUrl: config.publisher.parentOrganization.url,
      headquarters: formatFullHqAddress(config.publisher.parentOrganization.headquarters),
      manufacturingNetwork: config.publisher.parentOrganization.manufacturingNetwork?.summary || '',
      overseasBranches: config.publisher.parentOrganization.manufacturingNetwork?.overseasBranches || [],
    },
    counts: {
      standards: standardsData.standards.length,
      benchmarks: benchmarksData.benchmarks.length,
      articles: articles.length,
      faqs: faqsData.faqs.length,
      glossaryTerms: glossaryData.terms.length,
      verifiedMedia: config.verifiedMedia.length,
    },
    verifiedMedia: config.verifiedMedia.map((m) => ({
      id: m.id,
      filename: m.filename,
      category: m.category,
      title: m.title,
      width: m.width,
      height: m.height,
      url: urlHelpers.abs(`/assets/media/${m.filename}`),
    })),
    endpoints: {
      home: urlHelpers.abs('/'),
      standards: urlHelpers.abs('/standards/'),
      faq: urlHelpers.abs('/faq/'),
      methodology: urlHelpers.abs('/methodology/'),
      llmsTxt: urlHelpers.abs('/llms.txt'),
      llmsFullTxt: urlHelpers.abs('/llms-full.txt'),
      standardsJson: urlHelpers.abs('/api/standards.json'),
      tankStandardsJson: urlHelpers.abs('/api/tank-standards.json'),
      benchmarksJson: urlHelpers.abs('/api/benchmarks.json'),
      benchmarksCsv: urlHelpers.abs('/api/benchmarks.csv'),
      faqsJson: urlHelpers.abs('/api/faqs.json'),
      glossaryJson: urlHelpers.abs('/api/glossary.json'),
      sitemap: urlHelpers.abs('/sitemap.xml'),
      feed: urlHelpers.abs('/feed.xml'),
      citation: urlHelpers.abs('/CITATION.cff'),
    },
    articles: articles.map((a) => ({
      slug: a.slug,
      title: a.title,
      category: a.category,
      datePublished: a.datePublished,
      dateModified: a.dateModified,
      htmlUrl: urlHelpers.abs(a.relPath),
      markdownUrl: urlHelpers.abs(a.mdRelPath),
    })),
  };

  await Promise.all([
    writeOut(distDir, 'api/standards.json', JSON.stringify(apiStandardsPayload, null, 2) + '\n'),
    writeOut(distDir, 'api/tank-standards.json', JSON.stringify(apiTankStandardsPayload, null, 2) + '\n'),
    writeOut(distDir, 'api/benchmarks.json', JSON.stringify(apiBenchmarksPayload, null, 2) + '\n'),
    writeOut(distDir, 'api/benchmarks.csv', buildBenchmarksCsv(benchmarksData)),
    writeOut(distDir, 'api/faqs.json', JSON.stringify(apiFaqsPayload, null, 2) + '\n'),
    writeOut(distDir, 'api/glossary.json', JSON.stringify(apiGlossaryPayload, null, 2) + '\n'),
    writeOut(distDir, 'api/site-manifest.json', JSON.stringify(siteManifestPayload, null, 2) + '\n'),
  ]);

  // 8. Emit Crawling, Indexing & GitHub Pages Metadata
  await Promise.all([
    writeOut(distDir, 'robots.txt', buildRobotsTxt(config, urlHelpers)),
    writeOut(distDir, 'sitemap.xml', buildSitemapXml(sitemapPages)),
    writeOut(distDir, 'feed.xml', buildFeedXml(config, urlHelpers, articles)),
    writeOut(distDir, '.nojekyll', ''),
    writeOut(distDir, 'CITATION.cff', buildCitationCff(config, urlHelpers)),
  ]);

  if (config.runtime.emitCname) {
    await writeOut(distDir, 'CNAME', `${config.customDomain}\n`);
  }
  if (config.seo.indexNowKey) {
    await writeOut(distDir, `${config.seo.indexNowKey}.txt`, `${config.seo.indexNowKey}\n`);
  }

  const elapsed = Date.now() - startMs;
  const totalPages = 5 + articles.length;
  console.log(
    `[geo-build] Built "${config.site.id}" in ${elapsed}ms | mode=${config.deployMode} | siteUrl=${config.runtime.siteUrl} | basePath="${config.runtime.basePath}" | pages=${totalPages} | articles=${articles.length} | mdTwins=${mdFiles.size} | assets=${copiedAssets} | CNAME=${
      config.runtime.emitCname ? config.customDomain : 'none'
    }`
  );
}

build().catch((err) => {
  console.error('[geo-build] FATAL ERROR:', err.stack || err.message);
  process.exitCode = 1;
});
