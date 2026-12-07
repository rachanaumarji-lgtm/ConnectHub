const { io } = require('socket.io-client');
const readline = require('readline');
const { randomUUID } = require('crypto');

const token = process.env.CHAT_TOKEN;
const roomId = process.env.CHAT_ROOM_ID;

if (!token || !roomId) {
  console.error('CHAT_TOKEN and CHAT_ROOM_ID required');
  process.exit(1);
}

const socket = io('http://localhost:4000/chat', {
  auth: { token },
  transports: ['websocket'],
  reconnection: false,
});

let joined = false;

function joinRoom() {
  socket.timeout(5000).emit(
    'conversation:join',
    { roomId },
    (error, response) => {
      if (error) {
        console.error('Join failed or timed out');
        return;
      }

      joined = Boolean(response?.success);
      console.log('Join response:', response);
    },
  );
}

socket.on('connect', () => {
  console.log('Socket connected');
  joinRoom();
});

socket.on('connection:success', (data) => {
  console.log('Authenticated as:', data.username);
});

socket.on('connect_error', (error) => {
  console.error('Connection error:', error.message);
});

socket.on('room:user-joined', (data) => {
  console.log(data.username + ' joined the room');
});

socket.on('room:user-left', (data) => {
  console.log('User left:', data.userId);
});

socket.on('typing:start', (data) => {
  console.log(data.username + ' is typing...');
});

socket.on('typing:stop', (data) => {
  console.log('Typing stopped:', data.userId);
});

socket.on('message:new', (message) => {
  console.log(
    `[${message.sender.username}]: ${message.content}`,
  );
});

socket.on('exception', (error) => {
  console.error('Socket exception:', error);
});

socket.on('disconnect', () => {
  joined = false;
  console.log('Disconnected');
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

console.log('Commands:');
console.log('/typing - Start typing');
console.log('/stop - Stop typing');
console.log('/leave - Leave room');
console.log('/join - Join room');
console.log('/exit - Exit');
console.log('Type any other text to send a message.');

rl.on('line', (line) => {
  const text = line.trim();

  if (text === '/exit') {
    rl.close();
    return;
  }

  if (text === '/join') {
    joinRoom();
    return;
  }

  if (text === '/leave') {
    socket.timeout(5000).emit(
      'conversation:leave',
      { roomId },
      (error, response) => {
        if (!error && response?.success) {
          joined = false;
        }

        console.log('Leave response:', response);
      },
    );

    return;
  }

  if (!joined) {
    console.log('Join the room first');
    return;
  }

  if (text === '/typing') {
    socket.emit('typing:start', { roomId });
    return;
  }

  if (text === '/stop') {
    socket.emit('typing:stop', { roomId });
    return;
  }

  if (!text) return;

  socket.timeout(5000).emit(
    'message:send',
    {
      roomId,
      content: text,
      clientMessageId: randomUUID(),
    },
    (error, response) => {
      if (error) {
        console.error('Message acknowledgement timed out');
        return;
      }

      console.log('Message acknowledged:', response?.success);
    },
  );
});

rl.on('close', () => {
  socket.disconnect();
  process.exit(0);
});