const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { getJwtSecret } = require("./config/security");

const clients = new Set();

function rejectUpgrade(socket, statusLine) {
  try {
    socket.write(`HTTP/1.1 ${statusLine}\r\nConnection: close\r\n\r\n`);
  } catch {
    // Ignore write errors on closed sockets
  }
  socket.destroy();
}

function encodeTextFrame(text) {
  const payload = Buffer.from(text, "utf8");
  const len = payload.length;
  let header;

  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text frame
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, payload]);
}

function broadcast(event, payload) {
  const message = JSON.stringify({
    event,
    payload,
    timestamp: new Date().toISOString(),
  });
  const frame = encodeTextFrame(message);

  for (const socket of clients) {
    if (socket.destroyed || !socket.writable) {
      clients.delete(socket);
      continue;
    }
    try {
      socket.write(frame);
    } catch {
      clients.delete(socket);
    }
  }
}

function sendToUser(userId, event, payload) {
  if (!userId) return;
  const message = JSON.stringify({
    event,
    payload,
    timestamp: new Date().toISOString(),
  });
  const frame = encodeTextFrame(message);

  for (const socket of clients) {
    if (socket.destroyed || !socket.writable) {
      clients.delete(socket);
      continue;
    }
    if (socket.user?.id !== userId) continue;
    try {
      socket.write(frame);
    } catch {
      clients.delete(socket);
    }
  }
}

function attachWebSocketServer(server, path = "/ws") {
  const allowedOrigin = process.env.CLIENT_URL || "http://localhost:5173";

  server.on("upgrade", (req, socket) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || "/", "http://localhost");
    } catch {
      rejectUpgrade(socket, "400 Bad Request");
      return;
    }
    if (parsedUrl.pathname !== path) {
      rejectUpgrade(socket, "404 Not Found");
      return;
    }

    const origin = req.headers.origin;
    if (origin && origin !== allowedOrigin) {
      rejectUpgrade(socket, "403 Forbidden");
      return;
    }

    const authHeader = req.headers.authorization || "";
    const [scheme, headerToken] = authHeader.split(" ");
    const token =
      parsedUrl.searchParams.get("token") ||
      (scheme === "Bearer" ? headerToken : "");

    if (!token) {
      rejectUpgrade(socket, "401 Unauthorized");
      return;
    }

    let payload;
    try {
      payload = jwt.verify(token, getJwtSecret());
    } catch {
      rejectUpgrade(socket, "401 Unauthorized");
      return;
    }

    const key = req.headers["sec-websocket-key"];
    if (!key) {
      rejectUpgrade(socket, "400 Bad Request");
      return;
    }

    const accept = crypto
      .createHash("sha1")
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest("base64");

    const responseHeaders = [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Accept: ${accept}`,
      "\r\n",
    ];

    socket.user = {
      id: payload.sub,
      role: payload.role,
      email: payload.email,
    };

    socket.write(responseHeaders.join("\r\n"));
    clients.add(socket);

    const welcome = JSON.stringify({
      event: "connected",
      payload: { message: "CineBook live WebSocket connected" },
      timestamp: new Date().toISOString(),
    });
    socket.write(encodeTextFrame(welcome));

    socket.on("data", (buffer) => {
      if (buffer.length < 2) return;
      const opcode = buffer[0] & 0x0f;
      if (opcode === 0x08) {
        // Close frame
        clients.delete(socket);
        socket.end();
      } else if (opcode === 0x09) {
        // Ping -> Pong
        try {
          socket.write(Buffer.from([0x8a, 0x00]));
        } catch {
          clients.delete(socket);
        }
      }
    });

    socket.on("close", () => clients.delete(socket));
    socket.on("error", () => clients.delete(socket));
  });
}

function getConnectedCount() {
  return clients.size;
}

module.exports = {
  attachWebSocketServer,
  broadcast,
  sendToUser,
  getConnectedCount,
};
