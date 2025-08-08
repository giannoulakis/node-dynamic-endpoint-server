# Node.js Dynamic Endpoint Server

A simple Node.js web server that dynamically executes JavaScript files based on URL endpoints.

## Features

- Dynamic endpoint routing based on JavaScript files
- Support for both synchronous and asynchronous operations
- JSON response format
- No external dependencies (uses only Node.js built-in modules)

## Getting Started

### Prerequisites

- Node.js installed on your system

### Installation

1. Clone or download this project
2. Navigate to the project directory

### Running the Server

```bash
node server.js
```

The server will start on `http://localhost:3000`

## How It Works

When you access an endpoint like `/app1`, the server will:
1. Look for a file named `app1.js` in the root directory
2. Execute the file
3. Return the exported result as JSON

## Creating Endpoints

To create a new endpoint, simply add a new `.js` file to the root directory. The filename becomes the endpoint path.

For detailed instructions on creating endpoints, see [ENDPOINTS.md](./ENDPOINTS.md)

### Quick Example

Create a file `hello.js`:

```javascript
module.exports = {
  message: "Hello World!",
  timestamp: new Date()
};
```

Access it at: `http://localhost:3000/hello`

## Available Endpoints

- `/` - Server status message
- `/app1` - Sample endpoint returning static data
- `/app2` - Sample endpoint that fetches data from an external API

## Project Structure

```
├── server.js       # Main server file
├── app1.js        # Sample endpoint
├── app2.js        # Sample async endpoint
├── ENDPOINTS.md   # Endpoint creation documentation
└── README.md      # This file
```

## Error Handling

- **404 Not Found**: When the requested `.js` file doesn't exist
- **500 Internal Server Error**: When there's an error executing the script

## License

MIT