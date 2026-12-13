/**
 * WebSocket Service: Real-time Bi-directional Push to Tactical Dashboards
 * Integrated Safety & Fishing Advisory System
 * NIE Mysuru - Dept of ECE
 */

import { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';

export type WsMessageType =
  | 'FLEET_UPDATE'
  | 'POSITION_UPDATE'
  | 'HARDWARE_TELEMETRY'
  | 'PFZ_UPDATE'
  | 'PFZ_GUIDANCE'
  | 'SOS_ALERT'
  | 'BOUNDARY_ALERT'
  | 'WEATHER_ALERT'
  | 'ACK_UPDATE'
  | 'HEARTBEAT';

export interface WsMessagePayload {
  type: WsMessageType;
  timestamp: string;
  data: any;
}

class WebSocketService {
  private wss: WebSocketServer | null = null;
  private clients: Set<WebSocket> = new Set();

  public initialize(server: HttpServer) {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws: WebSocket, req) => {
      this.clients.add(ws);
      console.log(` [WS] Dashboard client connected (${this.clients.size} active)`);

      // Send initial welcome/handshake
      ws.send(
        JSON.stringify({
          type: 'CONNECTED',
          timestamp: new Date().toISOString(),
          message: 'Tactical Maritime Monitoring WebSocket Connected',
        })
      );

      ws.on('message', (message: string) => {
        try {
          const parsed = JSON.parse(message.toString());
          if (parsed.type === 'PING') {
            ws.send(JSON.stringify({ type: 'PONG', timestamp: new Date().toISOString() }));
          }
        } catch {
          // Ignore invalid client frame
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
        console.log(` [WS] Dashboard client disconnected (${this.clients.size} active)`);
      });

      ws.on('error', (err) => {
        console.error(' [WS] Client error:', err.message);
        this.clients.delete(ws);
      });
    });

    // Periodic heartbeat to keep connections alive through proxies
    setInterval(() => {
      this.broadcast('HEARTBEAT', { activeClients: this.clients.size });
    }, 30000);
  }

  public broadcast(type: WsMessageType, data: any) {
    if (!this.wss || this.clients.size === 0) return;

    const payload: WsMessagePayload = {
      type,
      timestamp: new Date().toISOString(),
      data,
    };

    const serialized = JSON.stringify(payload);
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  }

  public getConnectedCount(): number {
    return this.clients.size;
  }
}

export const wsService = new WebSocketService();
