const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer((req, res) => {
  // Remove leading slash and get the app name
  const appName = req.url.substring(1);
  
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
    // Clear require cache to get fresh execution
    delete require.cache[require.resolve(scriptPath)];
    
    // Execute the script
    const result = require(scriptPath);
    
    // Handle promises
    if (result instanceof Promise) {
      result
        .then(data => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(data));
        })
        .catch(error => {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end(`Error executing ${appName}.js: ${error.message}`);
        });
    } else {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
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