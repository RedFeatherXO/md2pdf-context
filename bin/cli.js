#!/usr/bin/env node
'use strict';

const { program } = require('commander');
const path = require('path');
const fs = require('fs');
const { convertFile, DEFAULT_CONFIG } = require('../src/convert');

// ── Chalk laden (CommonJS compat) ─────────────────────────────────────────────
let chalk;
try { chalk = require('chalk'); } catch { chalk = { green: s => s, red: s => s, yellow: s => s, cyan: s => s, bold: s => s, gray: s => s }; }

// ── Batch Konvertierung ───────────────────────────────────────────────────────
async function convertBatch(inputs, options) {
  const files = [];
  let success = 0;
  let failed = 0;

  for (const input of inputs) {
    let stat;
    try {
      stat = fs.statSync(input);
    } catch (err) {
      console.error(chalk.red(`[ERROR] File or directory not found: ${input}`));
      failed++;
      continue;
    }

    if (stat.isDirectory()) {
      const mdFiles = fs.readdirSync(input)
        .filter(f => f.endsWith('.md') || f.endsWith('.markdown'))
        .map(f => path.join(input, f));
      files.push(...mdFiles);
    } else if (input.endsWith('.md') || input.endsWith('.markdown')) {
      files.push(input);
    } else {
      console.warn(chalk.yellow(`[SKIP] Not a Markdown file: ${input}`));
    }
  }

  if (files.length === 0) {
    console.error(chalk.red('No Markdown files found.'));
    process.exit(1);
  }

  if (options.output && files.length > 1) {
    console.warn(chalk.yellow('[WARN] --output is ignored when converting multiple files.'));
    delete options.output;
  }

  console.log(chalk.cyan(`\nConverting ${files.length} file(s)...\n`));

  for (const file of files) {
    const name = path.basename(file);
    process.stdout.write(`  ${chalk.bold(name)} ... `);
    try {
      const out = await convertFile(file, options);
      console.log(chalk.green(`OK → ${path.basename(out)}`));
      success++;
    } catch (err) {
      console.log(chalk.red(`FAILED: ${err.message}`));
      failed++;
    }
  }

  console.log(`\n${chalk.green(`✓ ${success} converted`)}${failed > 0 ? chalk.red(`, ✗ ${failed} failed`) : ''}\n`);
  if (failed > 0) process.exit(1);
}

// ── CLI Definition ────────────────────────────────────────────────────────────
program
  .name('md2pdf')
  .description('Convert Markdown files to PDF with Mermaid, syntax highlighting, math and more.')
  .version('1.0.0')
  .argument('[files...]', 'Markdown file(s) or folder(s) to convert')
  .option('-o, --output <path>', 'Output PDF path (single file only)')
  .option('-t, --theme <name>', `Theme: github | dark | minimal (default: ${DEFAULT_CONFIG.theme})`)
  .option('-f, --format <format>', `Page format: A4 | A3 | Letter (default: ${DEFAULT_CONFIG.format})`)
  .option('--landscape', 'Landscape orientation')
  .option('--no-mermaid', 'Disable Mermaid diagram rendering')
  .option('--no-highlight', 'Disable syntax highlighting')
  .option('--no-math', 'Disable KaTeX math rendering')
  .option('--toc', 'Generate Table of Contents')
  .option('--toc-depth <n>', 'TOC heading depth (default: 3)', parseInt)
  .option('--margin-top <mm>', 'Top margin (default: 20mm)')
  .option('--margin-bottom <mm>', 'Bottom margin (default: 20mm)')
  .option('--margin-left <mm>', 'Left margin (default: 20mm)')
  .option('--margin-right <mm>', 'Right margin (default: 20mm)')
  .action(async (files, opts) => {
    if (files.length === 0) {
      program.help();
      return;
    }

    // Optionen zusammenbauen
    const options = {};
    if (opts.theme) options.theme = opts.theme;
    if (opts.format) options.format = opts.format;
    if (opts.landscape) options.landscape = true;
    if (opts.mermaid === false) options.mermaid = false;
    if (opts.highlight === false) options.highlight = false;
    if (opts.math === false) options.math = false;
    if (opts.toc) options.toc = true;
    if (opts.tocDepth) options.tocDepth = opts.tocDepth;
    if (opts.output) options.output = opts.output;
    if (opts.marginTop || opts.marginBottom || opts.marginLeft || opts.marginRight) {
      options.margins = {
        top: opts.marginTop || '20mm',
        bottom: opts.marginBottom || '20mm',
        left: opts.marginLeft || '20mm',
        right: opts.marginRight || '20mm',
      };
    }

    await convertBatch(files, options);
  });

program.parse();
