/**
 * Main Server Entry Point: Initializes HTTP, WebSockets, and MQTT Telemetry
 * Integrated Safety & Fishing Advisory System
 * The National Institute of Engineering, Mysuru
 */

import http from 'http';
import { app } from './app';
import { config } from './config';
import { wsService } from './websocket/ws-service';
import { mqttService } from './mqtt/mqtt-service';

async function bootstrap() {
  console.log('================================================================');
  console.log('   INTEGRATED SAFETY & FISHING ADVISORY SYSTEM - BACKEND CORE  ');
  console.log('   The National Institute of Engineering, Mysuru - Dept of ECE ');
  console.log('================================================================');

  // Create HTTP Server
  const server = http.createServer(app);

  // Initialize WebSocket Gateway
  wsService.initialize(server);
  console.log(' [WS] WebSocket Gateway mounted on /ws');

  // Initialize MQTT Gateway (Embedded or External)
  await mqttService.initialize();

  // Start HTTP Listening
  server.listen(config.port, config.host, () => {
    console.log(` [HTTP] Backend REST Server running on http://${config.host}:${config.port}`);
    console.log(` [SYS] System ready for ESP32 and Dashboard telemetry links.`);
  });
}

bootstrap().catch((err) => {
  console.error(' [FATAL] Server bootstrap failed:', err);
  process.exit(1);
});
