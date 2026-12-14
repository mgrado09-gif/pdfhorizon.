import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const origin = 'https://pdfhorizon.app';
const distRoot = path.join(root, 'dist');
const hasBuildOutput = fs.existsSync(distRoot);
const sitemapPath = path.join(root, 'public', 'sitemap.xml');
const sitemap = fs.readFileSync(sitemapPath, 'utf8');
const urlBlocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
assert.ok(urlBlocks.length > 0, 'Sitemap must contain at least one URL.');

const locations = [];
for (const [index, block] of urlBlocks.entries()) {
  const location = block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim();
  assert.ok(location, `Sitemap URL entry ${index + 1} has no <loc>.`);
  locations.push(location);

  const links = [...block.matchAll(/<xhtml:link\b[^>]*href="([^"]+)"[^>]*\/>/g)].map((match) => match[1]);
  for (const href of [location, ...links]) {
    assert.ok(href.startsWith(`${origin}/`), `Non-canonical host or protocol in sitemap: ${href}`);
    assert.ok(!/\/https?:\/\//i.test(href), `Malformed protocol-as-path URL in sitemap: ${href}`);
    const parsed = new URL(href);
    assert.equal(parsed.origin, origin, `Sitemap URL must use the canonical origin: ${href}`);
  }

  if (hasBuildOutput) {
    const pathname = new URL(location).pathname;
    const pageFile = path.join(distRoot, pathname.replace(/^\/+/, ''), 'index.html');
    assert.ok(fs.existsSync(pageFile), `Prerendered page missing for ${location}`);
    const html = fs.readFileSync(pageFile, 'utf8');
    const canonicals = [...html.matchAll(/<link\s+rel="canonical"\s+href="([^"]+)"\s*\/?\s*>/g)].map((match) => match[1]);
    assert.equal(canonicals.length, 1, `Expected exactly one canonical link in ${pageFile}`);
    assert.equal(canonicals[0], location, `Canonical does not match sitemap location: ${location}`);
  }
}

assert.equal(new Set(locations).size, locations.length, 'Sitemap contains duplicate <loc> URLs.');

const redirects = fs.readFileSync(path.join(root, 'public', '_redirects'), 'utf8')
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean);
for (const legacyPath of [
  '/https://www.pdfhorizon.app',
  '/http://www.pdfhorizon.app',
  '/http://pdfhorizon.app'
]) {
  assert.ok(redirects.includes(`${legacyPath} /en/ 301`), `Missing permanent legacy redirect for ${legacyPath}`);
}
assert.ok(redirects.includes('/ /en/ 301'), 'Root route must redirect permanently to /en/.');
assert.ok(redirects.includes('/* /404.html 404'), 'Unknown routes must retain the 404 fallback.');

const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
assert.ok(vercel.redirects?.some((rule) =>
  rule.has?.some((condition) => condition.type === 'host' && condition.value === 'www\\.pdfhorizon\\.app')
  && rule.destination === 'https://pdfhorizon.app/:path*'
  && rule.permanent === true
), 'Vercel config must permanently redirect www to the apex host while preserving the path.');

const sourceFiles = ['index.html', ...walk(path.join(root, 'src')), ...walk(path.join(root, 'scripts'))];
for (const file of sourceFiles) {
  const content = fs.readFileSync(file, 'utf8');
  assert.ok(!/\b(?:href|src)\s*=\s*["']\/https?:\/\//i.test(content), `Protocol was incorrectly embedded in a relative link: ${file}`);
}

console.log(`SEO verification passed: ${locations.length} unique canonical sitemap URLs${hasBuildOutput ? ` and ${locations.length} prerendered canonical pages` : ''}, plus redirect/link checks.`);

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(entryPath) : [entryPath];
  });
}
