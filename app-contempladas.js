const https = require('https');

// Utility: simple HTML text extractor (strip tags, collapse whitespace)
function extractText(html) {
  if (!html) return '';
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return text;
}

// Utility: fetch URL over HTTPS returning a Promise<string>
function fetchHtml(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          // Follow simple redirects
          return resolve(fetchHtml(res.headers.location));
        }

        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        res.setEncoding('utf8');
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve(data));
      })
      .on('error', reject);
  });
}

// Parse the first <table> from the HTML into { headers: string[], rows: Array<Record<string,string>> }
function parseFirstTable(html) {
  const tableMatch = html.match(/<table[\s\S]*?<\/table>/i);
  if (!tableMatch) {
    return { headers: [], rows: [] };
  }
  const tableHtml = tableMatch[0];

  // Extract header cells: prefer <thead> then <tr> first row
  let headerCells = [];
  const theadMatch = tableHtml.match(/<thead[\s\S]*?<\/thead>/i);
  if (theadMatch) {
    const thMatches = [...theadMatch[0].matchAll(/<th[\s\S]*?>([\s\S]*?)<\/th>/gi)];
    headerCells = thMatches.map((m) => extractText(m[1]));
  }
  if (headerCells.length === 0) {
    const firstRowMatch = tableHtml.match(/<tr[\s\S]*?<\/tr>/i);
    if (firstRowMatch) {
      const thMatches = [...firstRowMatch[0].matchAll(/<t[hd][\s\S]*?>([\s\S]*?)<\/t[hd]>/gi)];
      headerCells = thMatches.map((m) => extractText(m[1]));
    }
  }

  // Extract body rows: all <tr> after header
  const rowMatches = [...tableHtml.matchAll(/<tr[\s\S]*?<\/tr>/gi)];
  const dataRows = [];
  for (let i = 0; i < rowMatches.length; i += 1) {
    // Skip header row if we used the first row as header
    if (i === 0 && headerCells.length > 0) continue;
    const rowHtml = rowMatches[i][0];
    const cellMatches = [...rowHtml.matchAll(/<t[hd][\s\S]*?>([\s\S]*?)<\/t[hd]>/gi)];
    const cellTexts = cellMatches.map((m) => extractText(m[1]));
    if (cellTexts.length === 0) continue;

    const rowObject = {};
    const maxLen = Math.max(headerCells.length, cellTexts.length);
    for (let c = 0; c < maxLen; c += 1) {
      const key = headerCells[c] && headerCells[c].length > 0 ? headerCells[c] : `col_${c + 1}`;
      rowObject[key] = cellTexts[c] ?? '';
    }
    dataRows.push(rowObject);
  }

  return { headers: headerCells, rows: dataRows };
}

module.exports = (async () => {
  const url = 'https://tococonsorcios.com.br/contempladas/';
  const html = await fetchHtml(url);
  const table = parseFirstTable(html);
  return {
    source: url,
    extractedAt: new Date().toISOString(),
    headers: table.headers,
    count: table.rows.length,
    rows: table.rows,
  };
})();


