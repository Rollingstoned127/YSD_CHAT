const http = require('http');
const WebSocket = require('ws');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'data.json');

// ── Simple file-based database ──────────────────────────────────────────────
function loadDB() {
  if (!fs.existsSync(DB_FILE)) return { users: {}, messages: {} };
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { return { users: {}, messages: {} }; }
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function hashPassword(pw) {
  return crypto.createHash('sha256').update(pw).digest('hex');
}

function chatKey(a, b) {
  return [a, b].sort().join('::');
}

// ── HTTP server — serves the frontend HTML ───────────────────────────────────
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    const file = path.join(__dirname, 'public', 'index.html');
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
  } else {
    res.writeHead(404); res.end();
  }
});

// ── WebSocket server ─────────────────────────────────────────────────────────
const wss = new WebSocket.Server({ server });

// username → ws
const online = {};

wss.on('connection', (ws) => {
  let currentUser = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    const db = loadDB();

    // ── REGISTER ──────────────────────────────────────────────────────────
    if (msg.type === 'register') {
      const { username, password } = msg;
      if (!username || !password) return send(ws, { type: 'error', text: 'Username and password required.' });
      if (username.length < 3) return send(ws, { type: 'error', text: 'Username must be at least 3 characters.' });
      if (db.users[username.toLowerCase()]) return send(ws, { type: 'error', text: 'Username already taken.' });
      db.users[username.toLowerCase()] = {
        username: username.toLowerCase(),
        displayName: username,
        password: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      saveDB(db);
      return send(ws, { type: 'register_ok', username: username.toLowerCase(), displayName: username });
    }

    // ── LOGIN ─────────────────────────────────────────────────────────────
    if (msg.type === 'login') {
      const { username, password } = msg;
      const user = db.users[username.toLowerCase()];
      if (!user) return send(ws, { type: 'error', text: 'Username not found.' });
      if (user.password !== hashPassword(password)) return send(ws, { type: 'error', text: 'Wrong password.' });

      currentUser = user.username;
      online[currentUser] = ws;

      // Send user list
      const users = Object.values(db.users).map(u => ({
        username: u.username,
        displayName: u.displayName,
        online: !!online[u.username],
      }));

      send(ws, { type: 'login_ok', username: currentUser, displayName: user.displayName, users });

      // Notify others this user came online
      broadcast({ type: 'user_online', username: currentUser }, currentUser);
      return;
    }

    // ── GET HISTORY ───────────────────────────────────────────────────────
    if (msg.type === 'get_history') {
      if (!currentUser) return;
      const key = chatKey(currentUser, msg.with);
      const history = (db.messages[key] || []).slice(-100);
      return send(ws, { type: 'history', with: msg.with, messages: history });
    }

    // ── SEND MESSAGE ──────────────────────────────────────────────────────
    if (msg.type === 'send_message') {
      if (!currentUser) return;
      const { to, text } = msg;
      if (!text || !text.trim()) return;

      const message = {
        id: crypto.randomUUID(),
        from: currentUser,
        to,
        text: text.trim(),
        time: new Date().toISOString(),
      };

      const key = chatKey(currentUser, to);
      if (!db.messages[key]) db.messages[key] = [];
      db.messages[key].push(message);
      saveDB(db);

      // Deliver to recipient if online
      if (online[to]) send(online[to], { type: 'new_message', message });
      // Echo back to sender
      send(ws, { type: 'new_message', message });
      return;
    }

    // ── GET USERS ─────────────────────────────────────────────────────────
    if (msg.type === 'get_users') {
      if (!currentUser) return;
      const users = Object.values(db.users).map(u => ({
        username: u.username,
        displayName: u.displayName,
        online: !!online[u.username],
      }));
      return send(ws, { type: 'user_list', users });
    }
  });

  ws.on('close', () => {
    if (currentUser) {
      delete online[currentUser];
      broadcast({ type: 'user_offline', username: currentUser }, currentUser);
      currentUser = null;
    }
  });
});

function send(ws, obj) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
}

function broadcast(obj, exceptUser) {
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      // send to all logged-in users except the sender
      for (const [uname, sock] of Object.entries(online)) {
        if (uname !== exceptUser && sock === client) {
          send(client, obj);
        }
      }
    }
  });
}

server.listen(PORT, () => console.log(`YSD Chat server running on port ${PORT}`));
