import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const publicDir = path.join(root, 'public');
const sitemapPath = path.join(publicDir, 'sitemap.xml');
const ignoredPages = new Set();

function fail(message) {
  console.error(`SEO validation failed: ${message}`);
  process.exitCode = 1;
}

function extract(text, regex) {
  const match = text.match(regex);
  return match ? match[1].trim() : '';
}

function canonicalToFile(url) {
  if (url === 'https://www.ateamdrainsinc.com/' || url === 'https://www.ateamdrainsinc.com') {
    return 'index.html';
  }

  return url.replace('https://www.ateamdrainsinc.com/', '');
}

if (!fs.existsSync(sitemapPath)) {
  fail('public/sitemap.xml is missing.');
} else {
  const htmlFiles = fs
    .readdirSync(root)
    .filter((name) => name.endsWith('.html') && !ignoredPages.has(name))
    .sort();

  const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
  const sitemapUrls = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => canonicalToFile(match[1]));
  const sitemapSet = new Set(sitemapUrls);

  for (const file of htmlFiles) {
    const filePath = path.join(root, file);
    const html = fs.readFileSync(filePath, 'utf8');
    const title = extract(html, /<title>(.*?)<\/title>/is);
    const description = extract(html, /<meta name="description"\s+content="([^"]*)"/i);
    const canonical = extract(html, /<link rel="canonical" href="([^"]*)"/i);

    if (!title) fail(`${file} is missing a <title>.`);
    if (!description) fail(`${file} is missing a meta description.`);
    if (!canonical) {
      fail(`${file} is missing a canonical tag.`);
    } else if (!canonical.startsWith('https://www.ateamdrainsinc.com/')) {
      fail(`${file} canonical does not use the canonical host: ${canonical}`);
    }

    if (html.includes('â€') || html.includes('â€™') || html.includes('â€œ')) {
      fail(`${file} still contains mojibake characters.`);
    }

    if (!sitemapSet.has(file)) {
      fail(`${file} is missing from public/sitemap.xml.`);
    }
  }

  for (const file of sitemapUrls) {
    if (!htmlFiles.includes(file)) {
      fail(`public/sitemap.xml references a page that does not exist at the repo root: ${file}`);
    }
  }
}

if (process.exitCode) {
  process.exit(process.exitCode);
}

console.log('SEO validation passed.');
