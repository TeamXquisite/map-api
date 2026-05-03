const db = require('../config/db');

async function initializeDatabase() {
  try {
    console.log('Wiping old database and rebuilding schema...');
    
    const query = `
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
      CREATE EXTENSION IF NOT EXISTS postgis;

      -- Drop the old Web3 tables
      DROP TABLE IF EXISTS user_locations CASCADE;
      DROP TABLE IF EXISTS pi_transactions CASCADE;
      DROP TABLE IF EXISTS users CASCADE;

      -- Create the new Web2 Auth tables
      CREATE TABLE users (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        username VARCHAR(50) UNIQUE NOT NULL,
        membership_tier VARCHAR(20) DEFAULT 'free',
        stripe_customer_id VARCHAR(255),
        is_stealth_mode BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE user_locations (
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        fuzzed_location GEOMETRY(Point, 4326),
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id)
      );

      CREATE INDEX IF NOT EXISTS location_gix ON user_locations USING GIST (fuzzed_location);
    `;
    
    await db.query(query);
    console.log('✅ Database schema completely rebuilt for Web2 Auth!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Failed to initialize database:', err);
    process.exit(1);
  }
}

initializeDatabase();