import { WebSocketServer } from 'ws';
import { verifySessionToken } from './authService.js';

const rooms = new Map(); // roomId -> Map<peerId, { ws, peerId, userId, name, role, initials, camOn, micOn, screenOn }>
const eventClients = new Set(); // Set<{ ws, userId, email, role }>

function sendJson(ws, payload) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(roomId, payload, excludePeerId = null) {
  const room = rooms.get(roomId);
  if (!room) return;
  for (const [peerId, client] of room.entries()) {
    if (peerId !== excludePeerId) {
      sendJson(client.ws, payload);
    }
  }
}

function roomParticipantsList(roomId, excludePeerId = null) {
  const room = rooms.get(roomId);
  if (!room) return [];
  return [...room.values()]
    .filter((p) => p.peerId !== excludePeerId)
    .map(({ ws, ...publicInfo }) => publicInfo);
}

/**
 * Push a real-time JSON event to any connected dashboard/session client matching userId, email, or role.
 */
export function notifyUser({ userId = null, email = null, role = null }, payload) {
  const normalizedEmail = email ? String(email).toLowerCase() : null;
  for (const client of eventClients) {
    const matchesUser = userId && String(client.userId) === String(userId);
    const matchesEmail = normalizedEmail && client.email === normalizedEmail;
    const matchesRole = !userId && !normalizedEmail && role && client.role === role;
    if (matchesUser || matchesEmail || matchesRole) {
      sendJson(client.ws, payload);
    }
  }
}

/**
 * Attach WebSocket servers for:
 * 1) /ws/live?room=<sessionId>&token=<jwt>   (WebRTC signaling, chat, transcripts)
 * 2) /ws/events?token=<jwt>                  (Real-time session requests & live notifications)
 */
export function attachLiveSignalingServer(httpServer) {
  const wssLive = new WebSocketServer({ noServer: true });
  const wssEvents = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      if (url.pathname === '/ws/live') {
        wssLive.handleUpgrade(req, socket, head, (ws) => {
          wssLive.emit('connection', ws, req);
        });
        return;
      }
      if (url.pathname === '/ws/events') {
        wssEvents.handleUpgrade(req, socket, head, (ws) => {
          wssEvents.emit('connection', ws, req);
        });
        return;
      }
      socket.destroy();
    } catch {
      socket.destroy();
    }
  });

  wssEvents.on('connection', async (ws, req) => {
    let clientRecord = null;
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const token = url.searchParams.get('token');
      if (!token) {
        ws.close(4001, 'Missing token');
        return;
      }
      const verified = await verifySessionToken(token);
      if (!verified) {
        ws.close(4003, 'Invalid or expired session token');
        return;
      }
      clientRecord = {
        ws,
        userId: String(verified.user.id),
        email: String(verified.user.email || '').toLowerCase(),
        role: verified.user.role,
      };
      eventClients.add(clientRecord);
      sendJson(ws, { type: 'connected', userId: clientRecord.userId, role: clientRecord.role });

      ws.on('close', () => {
        if (clientRecord) eventClients.delete(clientRecord);
      });
    } catch {
      ws.close(1011, 'Events initialization error');
    }
  });

  wssLive.on('connection', async (ws, req) => {
    let currentRoomId = null;
    let currentPeerId = null;

    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const roomId = url.searchParams.get('room');
      const token = url.searchParams.get('token');

      if (!roomId || !token) {
        ws.close(4001, 'Missing room or token');
        return;
      }

      const verified = await verifySessionToken(token);
      if (!verified) {
        ws.close(4003, 'Invalid or expired session token');
        return;
      }

      const { user } = verified;
      currentRoomId = roomId;
      currentPeerId = `${user.id}-${Math.random().toString(36).slice(2, 8)}`;

      if (!rooms.has(roomId)) {
        rooms.set(roomId, new Map());
      }

      const peerRecord = {
        ws,
        peerId: currentPeerId,
        userId: String(user.id),
        name: user.name,
        role: user.role,
        initials: user.initials || 'U',
        camOn: true,
        micOn: true,
        screenOn: false,
      };

      const existingPeers = roomParticipantsList(roomId);
      rooms.get(roomId).set(currentPeerId, peerRecord);

      sendJson(ws, {
        type: 'joined',
        peerId: currentPeerId,
        peers: existingPeers,
      });

      const { ws: _ignore, ...publicSelf } = peerRecord;
      broadcastToRoom(
        roomId,
        {
          type: 'peer-joined',
          peer: publicSelf,
        },
        currentPeerId,
      );

      ws.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(String(raw));
        } catch {
          return;
        }

        if (msg.type === 'signal' && msg.targetPeerId) {
          const room = rooms.get(currentRoomId);
          const target = room?.get(msg.targetPeerId);
          if (target) {
            sendJson(target.ws, {
              type: 'signal',
              fromPeerId: currentPeerId,
              data: msg.data,
            });
          }
          return;
        }

        if (msg.type === 'media-state') {
          const room = rooms.get(currentRoomId);
          const self = room?.get(currentPeerId);
          if (self) {
            if (typeof msg.camOn === 'boolean') self.camOn = msg.camOn;
            if (typeof msg.micOn === 'boolean') self.micOn = msg.micOn;
            if (typeof msg.screenOn === 'boolean') self.screenOn = msg.screenOn;
            broadcastToRoom(
              currentRoomId,
              {
                type: 'media-state',
                peerId: currentPeerId,
                camOn: self.camOn,
                micOn: self.micOn,
                screenOn: self.screenOn,
              },
              currentPeerId,
            );
          }
          return;
        }

        if (msg.type === 'chat' && msg.message) {
          broadcastToRoom(
            currentRoomId,
            {
              type: 'chat',
              message: msg.message,
            },
            currentPeerId,
          );
          return;
        }

        if (msg.type === 'transcript' && msg.entry) {
          broadcastToRoom(
            currentRoomId,
            {
              type: 'transcript',
              entry: msg.entry,
            },
            currentPeerId,
          );
        }
      });

      ws.on('close', () => {
        if (!currentRoomId || !currentPeerId) return;
        const room = rooms.get(currentRoomId);
        if (room) {
          room.delete(currentPeerId);
          if (room.size === 0) {
            rooms.delete(currentRoomId);
          } else {
            broadcastToRoom(currentRoomId, {
              type: 'peer-left',
              peerId: currentPeerId,
            });
          }
        }
      });
    } catch {
      ws.close(1011, 'Signaling initialization error');
    }
  });

  return { wssLive, wssEvents };
}
