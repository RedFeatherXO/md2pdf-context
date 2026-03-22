const fs = require('fs');
const path = require('path');
const { marked } = require('marked');
const { gfmHeadingId } = require('marked-gfm-heading-id');
const yaml = require('js-yaml');
const sanitizeHtml = require('sanitize-html');

// ── Marked Setup ─────────────────────────────────────────────────────────────
marked.use(gfmHeadingId());
marked.setOptions({ gfm: true, breaks: false });

// ── Default Config ────────────────────────────────────────────────────────────
const DEFAULT_CONFIG = {
  theme: 'github',
  format: 'A4',
  margins: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' },
  highlight: true,
  mermaid: true,
  math: true,
  toc: false,
  tocDepth: 3,
  headerTemplate: '',
  footerTemplate: '',
  landscape: false,
};

// ── Load Config ───────────────────────────────────────────────────────────────
function loadConfig(startDir) {
  const configNames = ['md2pdf.config.json', '.md2pdf.json', 'md2pdf.json'];
  let dir = startDir;
  while (true) {
    for (const name of configNames) {
      const candidate = path.join(dir, name);
      if (fs.existsSync(candidate)) {
        try {
          const raw = JSON.parse(fs.readFileSync(candidate, 'utf8'));
          return { ...DEFAULT_CONFIG, ...raw, margins: { ...DEFAULT_CONFIG.margins, ...(raw.margins || {}) } };
        } catch {
          console.warn(`[WARN] Could not parse config at ${candidate}`);
        }
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return { ...DEFAULT_CONFIG };
}

// ── Parse Frontmatter ─────────────────────────────────────────────────────────
function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) return { meta: {}, body: content };
  try {
    const meta = yaml.load(match[1]) || {};
    return { meta, body: content.slice(match[0].length) };
  } catch {
    return { meta: {}, body: content };
  }
}

// ── Generate TOC ──────────────────────────────────────────────────────────────
function generateTOC(html, maxDepth) {
  const headingRegex = /<h([1-6])\s+id="([^"]+)"[^>]*>(.*?)<\/h[1-6]>/gi;
  const entries = [];
  let match;
  while ((match = headingRegex.exec(html)) !== null) {
    const level = parseInt(match[1]);
    if (level <= maxDepth)
      entries.push({ level, id: match[2], text: match[3].replace(/<[^>]+>/g, '') });
  }
  if (entries.length === 0) return '';

  const minLevel = Math.min(...entries.map(e => e.level));
  let currentLevel = minLevel;
  const parts = ['<nav class="toc"><h2>Table of Contents</h2><ul>'];

  for (const entry of entries) {
    if (entry.level > currentLevel) {
      for (let i = currentLevel; i < entry.level; i++) parts.push('<ul>');
    } else if (entry.level < currentLevel) {
      for (let i = currentLevel; i > entry.level; i--) parts.push('</li></ul>');
      parts.push('</li>');
    } else if (parts[parts.length - 1] !== '<ul>') {
      parts.push('</li>');
    }
    parts.push('<li><a href="#' + entry.id + '">' + entry.text + '</a>');
    currentLevel = entry.level;
  }

  for (let i = currentLevel; i >= minLevel; i--) parts.push('</li></ul>');
  parts.push('</nav>');
  return parts.join('\n');
}


// ── Load Theme CSS ─────────────────────────────────────────────────────────────
// Handles: absolute paths, relative paths (./foo.css), named themes (github)
function loadThemeCSS(theme, inputFileDir) {
  // Prevent arbitrary local file read
  if ((theme.startsWith('./') || theme.startsWith('../') || path.isAbsolute(theme)) && !theme.endsWith('.css')) {
    console.warn(`[WARN] Custom themes must have a .css extension: ${theme}`);
    theme = 'github';
  }

  // Absolute path
  if (path.isAbsolute(theme)) {
    if (fs.existsSync(theme)) return fs.readFileSync(theme, 'utf8');
    console.warn(`[WARN] Theme not found: ${theme}`);
  }
  // Relative path (e.g. ./my-theme.css or ../shared/theme.css)
  else if (theme.startsWith('./') || theme.startsWith('../')) {
    const resolved = path.resolve(inputFileDir || process.cwd(), theme);
    if (fs.existsSync(resolved)) return fs.readFileSync(resolved, 'utf8');
    console.warn(`[WARN] Custom theme not found: ${resolved}`);
  }
  // Named theme (github, dark, minimal)
  else {
    const themeName = theme.endsWith('.css') ? theme : `${theme}.css`;
    const locations = [
      path.join(__dirname, '..', 'themes', themeName),
      path.join(process.cwd(), 'themes', themeName),
    ];
    for (const loc of locations) {
      if (fs.existsSync(loc)) return fs.readFileSync(loc, 'utf8');
    }
    console.warn(`[WARN] Theme "${theme}" not found, falling back to github`);
  }

  // Fallback to github
  const fallback = path.join(__dirname, '..', 'themes', 'github.css');
  return fs.existsSync(fallback) ? fs.readFileSync(fallback, 'utf8') : '';
}

// ── Build HTML ────────────────────────────────────────────────────────────────
function buildHTML(body, meta, config, themeCSS) {
  const escapeHtml = (unsafe) => (unsafe || '').toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  const title = escapeHtml(meta.title || 'Document');
  const tocHTML = config.toc ? generateTOC(body, config.tocDepth) : '';

  const highlightCSS = config.highlight
    ? '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css">'
    : '';
  const highlightJS = config.highlight
    ? '<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"></script>'
    : '';
  const mermaidJS = config.mermaid
    ? '<script src="https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.9.0/mermaid.min.js"></script>'
    : '';
  const katexCSS = config.math
    ? '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css">'
    : '';
  const katexJS = config.math ? `
    <script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/contrib/auto-render.min.js"></script>
  ` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
${highlightCSS}
${katexCSS}
${mermaidJS}
${highlightJS}
${katexJS}
<style>
${themeCSS}
@media print {
  .mermaid, pre, blockquote, table, img, figure { page-break-inside: avoid; break-inside: avoid; }
  h1, h2, h3, h4, h5, h6 { page-break-after: avoid; break-after: avoid; }
  tr { page-break-inside: avoid; break-inside: avoid; }
}
</style>
</head>
<body>
${tocHTML}
${body}
<script>
  if (typeof mermaid !== 'undefined') {
    document.querySelectorAll('pre code.language-mermaid, code.language-mermaid').forEach(el => {
      const div = document.createElement('div');
      div.className = 'mermaid';
      div.textContent = el.textContent;
      (el.closest('pre') || el).replaceWith(div);
    });
    mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'strict' });
    window.__mermaidDone = false;
    mermaid.run({ nodes: document.querySelectorAll('.mermaid') })
      .then(() => { window.__mermaidDone = true; })
      .catch(() => { window.__mermaidDone = true; });
  } else {
    window.__mermaidDone = true;
  }

  if (typeof hljs !== 'undefined') {
    document.querySelectorAll('pre code:not(.language-mermaid)').forEach(el => hljs.highlightElement(el));
  }

  if (typeof renderMathInElement !== 'undefined') {
    renderMathInElement(document.body, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
      ],
      throwOnError: false
    });
  }

  document.querySelectorAll('li').forEach(li => {
    const t = li.textContent;
    if (t.startsWith('[ ] ') || t.startsWith('[x] ') || t.startsWith('[X] ')) {
      const checked = t.startsWith('[x]') || t.startsWith('[X]');
      const cb = Object.assign(document.createElement('input'), { type: 'checkbox', checked, disabled: true });
      cb.style.marginRight = '6px';
      li.innerHTML = li.innerHTML.replace(/^\[[ xX]\] /, '');
      li.prepend(cb);
    }
  });
</script>
</body>
</html>`;
}

// ── Main Convert Function ─────────────────────────────────────────────────────
async function convertFile(inputPath, options = {}) {
  const inputDir = path.dirname(path.resolve(inputPath));
  const config = { ...loadConfig(inputDir), ...options };
  const rawContent = fs.readFileSync(inputPath, 'utf8');
  const { meta, body } = parseFrontmatter(rawContent);

  if (meta.theme)               config.theme     = meta.theme;
  if (meta.format)              config.format    = meta.format;
  if (meta.toc      !== undefined) config.toc       = meta.toc;
  if (meta.landscape !== undefined) config.landscape = meta.landscape;

  const htmlBody = marked.parse(body);

  // Sanitize HTML to prevent malicious scripts in untrusted Markdown files
  // Keeps all normal formatting, images, links — strips only dangerous scripts/event handlers
  const cleanBody = sanitizeHtml(htmlBody, {
    allowedTags: [
      'h1','h2','h3','h4','h5','h6','p','br','hr','strong','em','del','u','s',
      'a','img','code','pre','blockquote','ul','ol','li','table','thead','tbody',
      'tr','th','td','figure','figcaption','div','span','input','nav',
    ],
    allowedAttributes: {
      '*': ['href','src','alt','title','class','id','type','checked','disabled','target']
    },
    allowDataAttributes: false,
  });
  const themeCSS = loadThemeCSS(config.theme, inputDir);
  const html = buildHTML(cleanBody, meta, config, themeCSS);

  const outputPath = options.output || path.join(
    inputDir,
    path.basename(inputPath, path.extname(inputPath)) + '.pdf'
  );

  const puppeteer = require('puppeteer');

  // FIX #5: --disable-web-security removed
  // Local images load via <base href> tag injected below
  const browser = await puppeteer.launch({
    headless: true,
    args: process.platform === 'linux' ? ['--disable-setuid-sandbox'] : []
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    // Inject base href so relative local images resolve without web-security flag
    await page.evaluate((dir) => {
      const base = document.createElement('base');
      base.href = 'file:///' + dir.replace(/\\/g, '/') + '/';
      document.head.prepend(base);
    }, inputDir);

    await page.waitForFunction('window.__mermaidDone === true', { timeout: 20000 })
      .catch(() => console.log('[WARN] Mermaid timeout, continuing...'));

    await new Promise(r => setTimeout(r, 800));

    await page.pdf({
      path: outputPath,
      format: config.format,
      landscape: config.landscape,
      margin: config.margins,
      printBackground: true,
      displayHeaderFooter: !!(config.headerTemplate || config.footerTemplate),
      headerTemplate: config.headerTemplate || '<span></span>',
      footerTemplate: config.footerTemplate || '<span></span>',
    });
  } finally {
    await browser.close();
  }

  return outputPath;
}

module.exports = { convertFile, loadConfig, DEFAULT_CONFIG };
