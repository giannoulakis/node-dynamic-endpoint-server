const http = require('http');
const fs = require('fs');
const path = require('path');
const https = require('https');

// Simple file cache configuration
const CACHE_DIR = path.join(__dirname, 'cache');
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function ensureCacheDir() {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  } catch (_) {
    // ignore
  }
}

function getCachePath(appName) {
  return path.join(CACHE_DIR, `${appName}.json`);
}

function readFreshCache(appName) {
  const cachePath = getCachePath(appName);
  try {
    const stat = fs.statSync(cachePath);
    const ageMs = Date.now() - stat.mtimeMs;
    if (ageMs > CACHE_TTL_MS) return null;
    const raw = fs.readFileSync(cachePath, 'utf8');
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function writeCache(appName, data) {
  try {
    ensureCacheDir();
    const cachePath = getCachePath(appName);
    fs.writeFileSync(cachePath, JSON.stringify(data));
  } catch (_) {
    // ignore cache write errors
  }
}

// --- Request parsing helpers ---
function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function parseUrlEncoded(body) {
  const params = {};
  if (!body) return params;
  for (const pair of body.split('&')) {
    if (!pair) continue;
    const [k, v] = pair.split('=');
    const key = decodeURIComponent(k || '').trim();
    const val = decodeURIComponent((v || '').replace(/\+/g, ' ')).trim();
    if (key) params[key] = val;
  }
  return params;
}

const server = http.createServer(async (req, res) => {
  // Remove leading slash and get the app name
  const urlPath = req.url.split('?')[0];
  const appName = urlPath.substring(1);

  // Serve input form
  if (req.method === 'GET' && urlPath === '/input') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Create Parser</title>
<style>body{font-family:system-ui, -apple-system, Segoe UI, Roboto, sans-serif;max-width:720px;margin:40px auto;padding:0 16px;}label{display:block;margin:12px 0 4px;}input,textarea{width:100%;padding:10px;font-size:14px;border:1px solid #ccc;border-radius:8px;}button{margin-top:16px;padding:10px 16px;border:0;border-radius:8px;background:#111;color:#fff;cursor:pointer}</style>
</head><body>
<h1>Create a Parser Endpoint</h1>
<form method="POST" action="/create">
  <label for="url">URL</label>
  <input id="url" name="url" type="url" placeholder="https://example.com/page" required />
  <label for="prompt">Prompt</label>
  <textarea id="prompt" name="prompt" rows="6" placeholder="Describe what to extract and output structure..." required></textarea>
  <button type="submit">Create Endpoint</button>
</form>
</body></html>`);
    return;
  }

  // Handle create endpoint
  if (req.method === 'POST' && urlPath === '/create') {
    try {
      const raw = await readRequestBody(req);
      const contentType = req.headers['content-type'] || '';
      let fields = {};
      if (contentType.includes('application/x-www-form-urlencoded')) {
        fields = parseUrlEncoded(raw);
      } else if (contentType.includes('application/json')) {
        try { fields = JSON.parse(raw); } catch (_) { fields = {}; }
      }

      const urlValue = (fields.url || '').trim();
      const promptValue = (fields.prompt || '').trim();
      if (!urlValue || !promptValue) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Both url and prompt are required' }));
        return;
      }

      const baseSlug = slugify(urlValue);
      let fileBase = `app-${baseSlug}`;
      let targetPath = path.join(__dirname, `${fileBase}.js`);
      let suffix = 1;
      while (fs.existsSync(targetPath)) {
        fileBase = `app-${baseSlug}-${suffix++}`;
        targetPath = path.join(__dirname, `${fileBase}.js`);
      }

      // Try LLM, with 10s timeout
      let scriptSource = null;
      const llmPromise = maybeCallLLM(urlValue, promptValue);
      const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(null), 10000));
      scriptSource = await Promise.race([llmPromise, timeoutPromise]);
      if (!scriptSource || typeof scriptSource !== 'string' || !scriptSource.includes('module.exports')) {
        scriptSource = generateTemplateScript(urlValue);
      }

      fs.writeFileSync(targetPath, scriptSource, 'utf8');

      const endpoint = `/${fileBase}`;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ endpoint, file: `${fileBase}.js` }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }
  
  if (!appName) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Server is running. Use endpoints like /app1 to execute app1.js');
    return;
  }
  
  const scriptPath = path.join(__dirname, `${appName}.js`);
  
  // Check if file exists
  if (!fs.existsSync(scriptPath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end(`Script ${appName}.js not found`);
    return;
  }
  
  try {
    // Try cache first
    const cached = readFreshCache(appName);
    if (cached !== null) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ cached: true, data: cached }));
      return;
    }

    // Clear require cache to get fresh execution
    delete require.cache[require.resolve(scriptPath)];
    
    // Execute the script
    const result = require(scriptPath);
    
    // Handle promises
    if (result instanceof Promise) {
      result
        .then(data => {
          writeCache(appName, data);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ cached: false, data }));
        })
        .catch(error => {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end(`Error executing ${appName}.js: ${error.message}`);
        });
    } else {
      writeCache(appName, result);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ cached: false, data: result }));
    }
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end(`Error executing ${appName}.js: ${error.message}`);
  }
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});