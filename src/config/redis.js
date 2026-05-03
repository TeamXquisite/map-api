const { createClient } = require("redis");

const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";

/** Publisher client for Socket.io adapter and general writes */
const pubClient = createClient({ url: redisUrl });

/** Subscriber duplicate — required by @socket.io/redis-adapter */
const subClient = pubClient.duplicate();

pubClient.on("error", (err) => {
  console.error("Redis pub client error:", err.message);
});

subClient.on("error", (err) => {
  console.error("Redis sub client error:", err.message);
});

async function connectRedis() {
  await Promise.all([pubClient.connect(), subClient.connect()]);
}

module.exports = {
  pubClient,
  subClient,
  connectRedis,
};
