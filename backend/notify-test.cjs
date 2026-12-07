const { io } = require('socket.io-client');

const token = process.env.NOTIFY_TOKEN;

if (!token) {
  console.error('NOTIFY_TOKEN is required');
  process.exit(1);
}

const socket = io('http://localhost:4000/notify', {
  auth: { token },
  transports: ['websocket'],
  reconnection: false,
});

socket.on('connect', () => {
  console.log('Notification socket connected');
});

socket.on('notification:connected', (data) => {
  console.log('Listening for notifications:', data.userId);
});

socket.on('notification:new', (notification) => {
  console.log('\nNEW NOTIFICATION');
  console.log('Type:', notification.type);
  console.log('Title:', notification.title);
  console.log('Body:', notification.body);
  console.log('Link:', notification.link);
});

socket.on('connect_error', (error) => {
  console.error(error.message);
  socket.disconnect();
});

process.on('SIGINT', () => {
  socket.disconnect();
  process.exit(0);
});