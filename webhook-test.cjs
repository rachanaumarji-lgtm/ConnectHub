const http = require('http');

const server = http.createServer((req, res) => {
  let body = '';

  req.on('data', (chunk) => {
    body += chunk.toString();
  });

  req.on('end', () => {
    console.log('\nWebhook received!');
    console.log('Event:', req.headers['x-connecthub-event']);
    console.log('Signature:', req.headers['x-connecthub-signature']);
    console.log('Payload:', body);

    if (req.url === '/fail') {
      res.writeHead(500);
      res.end('Simulated failure');
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'application/json',
    });

    res.end(JSON.stringify({
      received: true,
    }));
  });
});

server.listen(5050, '127.0.0.1', () => {
  console.log(
    'Webhook test server running on http://127.0.0.1:5050'
  );
});