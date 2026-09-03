// Simple static server for testing the PWA locally
// Run: node serve.js
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 9999;
const DIR = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

http.createServer((req, res) => {
  let filePath = path.normalize(path.join(DIR, req.url === '/' ? 'index.html' : req.url.split('?')[0]));
  // 防止目录穿越：确保解析后的路径仍在站点目录内
  if (!filePath.startsWith(DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => {
  console.log('PWA 测试服务器已启动: http://localhost:' + PORT);
  console.log('在手机浏览器中打开此地址即可使用');
  console.log('按 Ctrl+C 停止');
});
