import { PositionRecord, SosEventRecord } from '../types';

export type WsEventListener = (type: string, data: any) => void;

class WebSocketClient {
  private ws: WebSocket | null = null;
  private listeners: Set<WsEventListener> = new Set();
  private reconnectInterval = 3000;
  private isIntentionalClose = false;

  public connect() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const url = `${protocol}//${host}/ws`;

    try {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        console.log(' Tactical Maritime WebSocket connected.');
      };

      this.ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          this.notifyListeners(payload.type, payload.data);
        } catch {}
      };

      this.ws.onclose = () => {
        if (!this.isIntentionalClose) {
          setTimeout(() => this.connect(), this.reconnectInterval);
        }
      };

      this.ws.onerror = () => {
        this.ws?.close();
      };
    } catch {
      setTimeout(() => this.connect(), this.reconnectInterval);
    }
  }

  public subscribe(listener: WsEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners(type: string, data: any) {
    for (const listener of this.listeners) {
      listener(type, data);
    }
  }

  public disconnect() {
    this.isIntentionalClose = true;
    this.ws?.close();
  }
}

export const wsClient = new WebSocketClient();
