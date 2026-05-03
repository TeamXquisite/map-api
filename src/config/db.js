require("dotenv").config();

const { Pool } = require("pg");

function poolConfig() {
  const url = process.env.DATABASE_URL;
  if (typeof url === "string" && url.trim() !== "") {
    return { connectionString: url };
  }

  return {
    user: String(process.env.POSTGRES_USER || "postgres"),
    password: String(process.env.POSTGRES_PASSWORD || "postgres"),
    host: process.env.POSTGRES_HOST || "127.0.0.1",
    port: Number(process.env.POSTGRES_PORT || 5432),
    database: process.env.POSTGRES_DB || "sniffies",
  };
}

const pool = new Pool({
  ...poolConfig(),
  max: Number(process.env.PG_POOL_MAX || 20),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || 2000),
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message);
});

module.exports = pool;
