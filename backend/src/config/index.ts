import dotenv from 'dotenv';
import path from 'path';

// Load .env from project root or backend root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  host: process.env.HOST || '0.0.0.0',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  jwtSecret: process.env.JWT_SECRET || 'maritime_safety_jwt_secret_dev_key_nie_mysuru_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',

  // Database
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'maritime_safety_db',
    url: process.env.DATABASE_URL,
    useFallback: process.env.DB_USE_FALLBACK !== 'false',
  },

  // MQTT
  mqtt: {
    brokerUrl: process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883',
    port: parseInt(process.env.MQTT_PORT || '1883', 10),
    embedded: process.env.MQTT_EMBEDDED_ENABLED !== 'false',
    username: process.env.MQTT_USER || 'maritime_boat',
    password: process.env.MQTT_PASSWORD || 'boat_secure_pass',
  },

  // Telemetry intervals & freshness (in seconds)
  telemetry: {
    liveThresholdSec: parseInt(process.env.TELEMETRY_LIVE_THRESHOLD_SEC || '60', 10),
    recentThresholdSec: parseInt(process.env.TELEMETRY_RECENT_THRESHOLD_SEC || '300', 10),
    staleThresholdSec: parseInt(process.env.TELEMETRY_STALE_THRESHOLD_SEC || '900', 10),
  },

  // Boundary thresholds
  geofence: {
    yellowBufferMeters: parseFloat(process.env.BOUNDARY_YELLOW_THRESHOLD_METERS || '1000'),
    redBufferMeters: parseFloat(process.env.BOUNDARY_RED_THRESHOLD_METERS || '0'),
  }
};
