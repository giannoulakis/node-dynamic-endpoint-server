# Endpoint Documentation

## How to Create an Endpoint

To create a new endpoint, simply create a JavaScript file with the name matching the endpoint path.

### Basic Structure

Create a file named `[endpoint-name].js` in the root directory. The endpoint will be accessible at `/[endpoint-name]`.

### Synchronous Endpoint

For simple data returns:

```javascript
// example.js
module.exports = {
  message: "Your response here",
  data: {
    // your data object
  }
};
```

### Asynchronous Endpoint

For operations that require async operations (API calls, database queries, etc.):

```javascript
// async-example.js
const https = require('https');

module.exports = new Promise((resolve, reject) => {
  // Your async operation
  https.get('https://api.example.com/data', (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      resolve(JSON.parse(data));
    });
  }).on('error', reject);
});
```

## Examples

- `/app1` → executes `app1.js`
- `/app2` → executes `app2.js`
- `/users` → would execute `users.js` (if it exists)

## Response Format

All responses are automatically converted to JSON format.

## Error Handling

- **404**: Returned when the corresponding `.js` file doesn't exist
- **500**: Returned when there's an error executing the script