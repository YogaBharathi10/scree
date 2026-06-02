const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  transports: ['websocket', 'polling']
});

app.use(express.static(path.join(__dirname, 'public')));

// Room state
const rooms = new Map();
// { roomId: { hostId, members: Set<socketId>, isSharing: bool } }

function generateRoomId() {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

io.on('connection', (socket) => {
  console.log('Connected:', socket.id);

  // HOST creates a room
  socket.on('create-room', (cb) => {
    const roomId = generateRoomId();
    rooms.set(roomId, { hostId: socket.id, members: new Set([socket.id]), isSharing: false });
    socket.join(roomId);
    socket.roomId = roomId;
    socket.isHost = true;
    console.log(`Room created: ${roomId} by ${socket.id}`);
    cb({ roomId });
  });

  // VIEWER joins a room
  socket.on('join-room', ({ roomId }, cb) => {
    const room = rooms.get(roomId);
    if (!room) return cb({ error: 'Room not found' });
    room.members.add(socket.id);
    socket.join(roomId);
    socket.roomId = roomId;
    socket.isHost = false;
    // Tell the host someone joined so host can send offer
    socket.to(room.hostId).emit('viewer-joined', { viewerId: socket.id });
    console.log(`${socket.id} joined room ${roomId}`);
    cb({ ok: true, isSharing: room.isSharing });
  });

  // ---- WebRTC Signaling ----

  // Host sends offer to a specific viewer
  socket.on('offer', ({ to, offer }) => {
    io.to(to).emit('offer', { from: socket.id, offer });
  });

  // Viewer sends answer back to host
  socket.on('answer', ({ to, answer }) => {
    io.to(to).emit('answer', { from: socket.id, answer });
  });

  // ICE candidates forwarded between peers
  socket.on('ice-candidate', ({ to, candidate }) => {
    io.to(to).emit('ice-candidate', { from: socket.id, candidate });
  });

  // Host starts sharing — tell all viewers
  socket.on('sharing-started', () => {
    const room = rooms.get(socket.roomId);
    if (!room || room.hostId !== socket.id) return;
    room.isSharing = true;
    socket.to(socket.roomId).emit('host-sharing-started', { hostId: socket.id });
    console.log(`Sharing started in ${socket.roomId}`);
  });

  // Host requests existing viewers to re-signal so host can create offers for them
  socket.on('request-viewers-reconnect', () => {
    const room = rooms.get(socket.roomId);
    if (!room || room.hostId !== socket.id) return;
    // Notify every viewer (except host) to initiate a reconnect
    room.members.forEach(memberId => {
      if (memberId !== socket.id) {
        io.to(memberId).emit('host-sharing-started', { hostId: socket.id });
      }
    });
  });

  // Host stops sharing
  socket.on('sharing-stopped', () => {
    const room = rooms.get(socket.roomId);
    if (!room) return;
    room.isSharing = false;
    socket.to(socket.roomId).emit('host-sharing-stopped');
    console.log(`Sharing stopped in ${socket.roomId}`);
  });

  // Play/Pause sync
  socket.on('sync-play', ({ roomId }) => {
    socket.to(roomId).emit('sync-play');
  });

  socket.on('sync-pause', ({ roomId }) => {
    socket.to(roomId).emit('sync-pause');
  });

  socket.on('sync-seek', ({ roomId, time }) => {
    socket.to(roomId).emit('sync-seek', { time });
  });

  // Disconnect cleanup
  socket.on('disconnect', () => {
    const roomId = socket.roomId;
    if (!roomId) return;
    const room = rooms.get(roomId);
    if (!room) return;
    room.members.delete(socket.id);

    if (room.hostId === socket.id) {
      // Host left — close room
      io.to(roomId).emit('room-closed');
      rooms.delete(roomId);
      console.log(`Room ${roomId} closed (host left)`);
    } else {
      // Viewer left
      io.to(room.hostId).emit('viewer-left', { viewerId: socket.id });
      console.log(`${socket.id} left room ${roomId}`);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
