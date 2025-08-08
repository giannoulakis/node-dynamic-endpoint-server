const https = require('https');

module.exports = new Promise((resolve, reject) => {
  https.get('https://jsonplaceholder.typicode.com/todos/1', (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      try {
        resolve(JSON.parse(data));
      } catch (error) {
        reject(error);
      }
    });
  }).on('error', (error) => {
    reject(error);
  });
});