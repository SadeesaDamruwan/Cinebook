require("dotenv").config();
const http = require("http");
const app = require("./app");
const { connectDB } = require("./db");
const { attachWebSocketServer } = require("./realtime");
const { hydrateStoreFromDB } = require("./services/persistence");

const PORT = process.env.PORT || 5001;

async function start() {
  const connected = await connectDB();
  if (connected) {
    await hydrateStoreFromDB();
  }

  const server = http.createServer(app);
  attachWebSocketServer(server, "/ws");

  server.listen(PORT, () => {
    console.log(`CineBook backend listening on http://localhost:${PORT}`);
    console.log(`CineBook WebSocket ready on ws://localhost:${PORT}/ws`);
  });
}

start();
