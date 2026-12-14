import React, { useState, useRef, useEffect } from 'react';
import {
  Cpu,
  Satellite,
  Radio,
  Usb,
  Wifi,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Terminal,
  ShieldAlert,
  RefreshCw,
  Zap,
  Unplug,
  Thermometer,
  Waves,
  Volume2,
  ToggleRight,
} from 'lucide-react';
import { HardwareNodeStatus } from '../types';
import { api } from '../services/api';

interface HardwareLinkViewProps {
  hardwareNodes: HardwareNodeStatus[];
  onRefresh: () => void;
  onLocateBoatOnMap: (boatId: string) => void;
}

export const HardwareLinkView: React.FC<HardwareLinkViewProps> = ({
  hardwareNodes,
  onRefresh,
  onLocateBoatOnMap,
}) => {
  const [serialConnected, setSerialConnected] = useState<boolean>(false);
  const [serialLogs, setSerialLogs] = useState<string[]>([]);
  const [serialError, setSerialError] = useState<string>('');
  const [packetsForwarded, setPacketsForwarded] = useState<number>(0);
  const [remoteCmdNote, setRemoteCmdNote] = useState<string>('');

  const portRef = useRef<any>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<string> | null>(null);
  const writerRef = useRef<WritableStreamDefaultWriter<string> | null>(null);
  const keepReadingRef = useRef<boolean>(false);
  const pendingLatRef = useRef<number | null>(null);

  const appendLog = (line: string) => {
    const time = new Date().toLocaleTimeString('en-IN', { hour12: false });
    setSerialLogs((prev) => [`[${time}] ${line}`, ...prev].slice(0, 80));
  };

  const webSerialSupported = typeof navigator !== 'undefined' && 'serial' in navigator;

  const handleSerialLine = async (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    if (trimmed.startsWith('HW_TELEMETRY:')) {
      const jsonStr = trimmed.slice('HW_TELEMETRY:'.length).trim();
      try {
        const payload = JSON.parse(jsonStr);
        payload.comm_mode = 'USB_SERIAL_BRIDGE';
        const ack = await api.ingestHardwareTelemetry(payload);
        setPacketsForwarded((n) => n + 1);
        if (ack?.pfz_target?.valid && writerRef.current) {
          const t = ack.pfz_target;
          const syncLine = `PFZ_SYNC:${t.lat},${t.lon},${ack.pfz_short || ''},${t.alert_now ? 1 : 0},${t.sector || 'INCOIS ZONE'}\n`;
          writerRef.current.write(syncLine).catch(() => {});
        }
        appendLog(
          `TELEMETRY -> ${payload.boat_id} | GPS: ${
            payload.gps_valid
              ? `${Number(payload.latitude).toFixed(5)}°N, ${Number(payload.longitude).toFixed(5)}°E (${payload.satellites} sats)`
              : `SEARCHING (${payload.satellites ?? 0} sats, ${payload.gps_chars ?? '?'} NMEA bytes)`
          } | ${ack?.pfz_short || 'PFZ:--'} | US: ${
            payload.ultrasonic_cm > 0 ? `${payload.ultrasonic_cm}cm` : '--'
          } | CSQ: ${payload.sim800l_csq ?? 99}`
        );
        onRefresh();
      } catch (e: any) {
        appendLog(`JSON Parse Error: ${e.message}`);
      }
    } else if (trimmed.startsWith('HW_SOS:')) {
      const jsonStr = trimmed.slice('HW_SOS:'.length).trim();
      try {
        const payload = JSON.parse(jsonStr);
        await api.ingestHardwareSos(payload);
        appendLog(`🚨 HARDWARE SOS FORWARDED -> Event ${payload.event_id}`);
        onRefresh();
      } catch (e: any) {
        appendLog(`SOS Parse Error: ${e.message}`);
      }
    } else if (trimmed.startsWith('Latitude:')) {
      const latVal = parseFloat(trimmed.slice('Latitude:'.length).trim());
      if (!isNaN(latVal)) pendingLatRef.current = latVal;
      appendLog(trimmed);
    } else if (trimmed.startsWith('Longitude:') && pendingLatRef.current !== null) {
      const lonVal = parseFloat(trimmed.slice('Longitude:'.length).trim());
      const latVal = pendingLatRef.current;
      pendingLatRef.current = null;
      if (!isNaN(lonVal)) {
        try {
          await api.ingestHardwareTelemetry({
            boat_id: 'LIVE_HW_01',
            vessel_name: 'NIE Live Hardware',
            device_id: 'ESP32-SH1106-GPS',
            comm_mode: 'USB_SERIAL_BRIDGE',
            latitude: latVal,
            longitude: lonVal,
            gps_valid: true,
          });
          setPacketsForwarded((n) => n + 1);
          appendLog(`TELEMETRY (Plain Serial) -> LIVE_HW_01 | ${latVal.toFixed(6)}°N, ${lonVal.toFixed(6)}°E`);
          onRefresh();
        } catch (e: any) {
          appendLog(`Ingest Error: ${e.message}`);
        }
      }
    } else if (trimmed.includes('Waiting for GPS fix')) {
      try {
        await api.ingestHardwareTelemetry({
          boat_id: 'LIVE_HW_01',
          vessel_name: 'NIE Live Hardware',
          device_id: 'ESP32-SH1106-GPS',
          comm_mode: 'USB_SERIAL_BRIDGE',
          latitude: 0,
          longitude: 0,
          gps_valid: false,
        });
        setPacketsForwarded((n) => n + 1);
        appendLog('ESP32 HEARTBEAT -> Connected on USB, NEO-6M searching for satellites...');
        onRefresh();
      } catch (e: any) {
        appendLog(`Ingest Error: ${e.message}`);
      }
    } else {
      appendLog(trimmed);
    }
  };

  const connectUsbSerial = async () => {
    if (!webSerialSupported) {
      setSerialError('Web Serial API requires Google Chrome or Microsoft Edge on localhost.');
      return;
    }

    setSerialError('');
    try {
      const port = await (navigator as any).serial.requestPort();
      await port.open({ baudRate: 115200 });
      portRef.current = port;
      keepReadingRef.current = true;
      setSerialConnected(true);
      appendLog('USB Serial connected at 115200 baud (ESP32 CP2102). Listening for live hardware packets...');

      // Setup writer for outgoing serial commands
      const textEncoder = new TextEncoderStream();
      textEncoder.readable.pipeTo(port.writable);
      writerRef.current = textEncoder.writable.getWriter();

      // Setup reader loop
      const textDecoder = new TextDecoderStream();
      port.readable.pipeTo(textDecoder.writable);
      const reader = textDecoder.readable.getReader();
      readerRef.current = reader;

      let buffer = '';
      while (keepReadingRef.current) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          buffer += value;
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            // Do not block serial stream on HTTP roundtrip
            handleSerialLine(line).catch(() => {});
          }
        }
      }
    } catch (err: any) {
      if (err.name !== 'NotFoundError') {
        const rawMsg = err.message || 'Failed to open COM port.';
        const friendly = rawMsg.includes('Failed to open serial port')
          ? 'COM port is locked by another app (most likely Arduino IDE Serial Monitor). Click the × close button on the Serial Monitor tab in Arduino IDE, then click Connect ESP32 via USB again.'
          : rawMsg;
        setSerialError(friendly);
        appendLog(`USB Error: ${friendly}`);
      }
      setSerialConnected(false);
    }
  };

  const disconnectUsbSerial = async () => {
    keepReadingRef.current = false;
    try {
      if (readerRef.current) {
        await readerRef.current.cancel();
        readerRef.current.releaseLock();
      }
      if (writerRef.current) {
        await writerRef.current.close();
      }
      if (portRef.current) {
        await portRef.current.close();
      }
    } catch {
      // Ignore cleanup warnings
    } finally {
      portRef.current = null;
      readerRef.current = null;
      writerRef.current = null;
      setSerialConnected(false);
      appendLog('USB Serial port disconnected.');
    }
  };

  const sendSerialCommand = async (cmd: string) => {
    const targetBoatId = hardwareNodes[0]?.boat_id || 'LIVE_HW_01';
    let dispatchedVia = '';
    if (writerRef.current) {
      try {
        await writerRef.current.write(`${cmd}\n`);
        appendLog(`USB CMD -> ${cmd}`);
        dispatchedVia = 'USB Serial';
      } catch (err: any) {
        appendLog(`USB CMD Error: ${err.message}`);
      }
    }
    try {
      await api.sendHardwareCommand(targetBoatId, cmd);
      appendLog(`WIFI CMD QUEUED (${targetBoatId}) -> ${cmd}`);
      dispatchedVia = dispatchedVia ? `${dispatchedVia} + Wi-Fi Queue` : 'Wi-Fi Queue (applies within ~3s)';
      setRemoteCmdNote(`Sent "${cmd}" to ${targetBoatId} via ${dispatchedVia}`);
      setTimeout(() => setRemoteCmdNote(''), 5000);
    } catch {
      if (!dispatchedVia) {
        setRemoteCmdNote(`Connect ESP32 via USB or Wi-Fi to run "${cmd}"`);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (portRef.current) {
        keepReadingRef.current = false;
      }
    };
  }, []);

  const activeNode = hardwareNodes[0] || null;

  return (
    <div className="space-y-6 font-sans">
      {/* Top Hardware Connection Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-blue-900 text-white text-[10px] font-mono font-bold uppercase tracking-wider">
              PHYSICAL HARDWARE INTERFACE
            </span>
            <span className="text-xs font-mono text-slate-500">
              ESP32-38Pin (CP2102) + u-blox NEO-6M + SIMCom SIM800L
            </span>
          </div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-blue-800" />
            <span>Live Hardware Telemetry &amp; USB / Wi-Fi / Cellular Link</span>
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl">
            Connect your physical ESP32 directly via <strong>USB Cable</strong> in Chrome/Edge below, or stream over{' '}
            <strong>Wi-Fi LAN</strong> (<code className="text-blue-800 font-mono">POST /api/hardware/telemetry</code>),{' '}
            <strong>SIM800L 2G GPRS</strong>, or <code className="text-blue-800 font-mono">tools/hardware_bridge.py</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!serialConnected ? (
            <button
              onClick={connectUsbSerial}
              className="px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs rounded-lg shadow flex items-center gap-2 transition-colors"
            >
              <Usb className="w-4 h-4 text-amber-300" />
              <span>Connect ESP32 via USB</span>
            </button>
          ) : (
            <button
              onClick={disconnectUsbSerial}
              className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg shadow flex items-center gap-2 transition-colors"
            >
              <Unplug className="w-4 h-4" />
              <span>Disconnect USB ({packetsForwarded} pkts)</span>
            </button>
          )}

          <button
            onClick={onRefresh}
            className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {serialError && (
        <div className="p-4 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 flex items-center gap-2.5 font-medium">
          <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{serialError}</span>
        </div>
      )}

      {/* Always-Available Two-Way Hardware Control Bar (Works via Wi-Fi Queue & USB Serial!) */}
      <div className="bg-blue-950 text-white rounded-xl p-4 space-y-3 shadow">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                serialConnected || activeNode ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
              }`}
            />
            <span className="font-bold">
              {serialConnected
                ? 'TWO-WAY LINK: USB SERIAL (115200 bps) + WI-FI QUEUE'
                : activeNode
                ? `TWO-WAY WI-FI LINK ACTIVE (${activeNode.boat_id})`
                : 'HARDWARE REMOTE COMMANDS (USB / WI-FI QUEUE)'}
            </span>
            {serialConnected && (
              <span className="text-blue-300 font-mono">USB pkts: {packetsForwarded}</span>
            )}
          </div>
          {remoteCmdNote && (
            <span className="text-[11px] font-mono text-emerald-300 bg-emerald-950/60 px-2.5 py-0.5 rounded border border-emerald-500/40">
              {remoteCmdNote}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => sendSerialCommand('BUZZER_OFF')}
            className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-[11px] font-mono font-bold"
          >
            MUTE BUZZER
          </button>
          <button
            onClick={() => sendSerialCommand('BUZZER_ON')}
            className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-[11px] font-mono font-bold"
          >
            UNMUTE BUZZER
          </button>
          <button
            onClick={() => sendSerialCommand('BUZZER_INV')}
            className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-500 rounded text-[11px] font-mono font-bold"
            title="Click once if your buzzer sounds continuously while status is SILENT (Active-LOW module)"
          >
            FLIP BUZZER POLARITY (FIX ALWAYS-ON)
          </button>
          <button
            onClick={() => sendSerialCommand('OBSTACLE_OFF')}
            className="px-2.5 py-1.5 bg-indigo-700 hover:bg-indigo-600 rounded text-[11px] font-mono font-bold"
          >
            DESK MODE (MUTE ULTRASONIC)
          </button>
          <button
            onClick={() => sendSerialCommand('PFZ')}
            className="px-2.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 rounded text-[11px] font-mono font-bold"
          >
            SHOW PFZ ON OLED
          </button>
          <button
            onClick={() => sendSerialCommand('CLEAR_SOS')}
            className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 rounded text-[11px] font-mono font-bold"
          >
            CLEAR SOS
          </button>
          <button
            onClick={() => sendSerialCommand('SOS')}
            className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 rounded text-[11px] font-mono font-bold"
          >
            TRIGGER HW SOS
          </button>
          {serialConnected && (
            <>
              <button
                onClick={() => sendSerialCommand('PING')}
                className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 rounded text-[11px] font-mono font-bold"
              >
                PING
              </button>
              <button
                onClick={() => sendSerialCommand('GPS_DIAG')}
                className="px-2.5 py-1.5 bg-sky-700 hover:bg-sky-600 rounded text-[11px] font-mono font-bold"
              >
                GPS DIAG (RAW NMEA)
              </button>
              <button
                onClick={() => sendSerialCommand('SIM_TEST')}
                className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 rounded text-[11px] font-mono font-bold"
              >
                QUERY SIM800L
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Hardware Diagnostic Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: u-blox NEO-6M GPS Module */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Satellite className="w-5 h-5 text-blue-700" />
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  u-blox NEO-6M GPS
                </h3>
                <span className="text-[10px] font-mono text-slate-500">UART2 • G16 (RX) / G17 (TX)</span>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                activeNode?.gps.fix_valid
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-amber-100 text-amber-800 border border-amber-300'
              }`}
            >
              {activeNode ? (activeNode.gps.fix_valid ? '3D FIX LOCKED' : 'SEARCHING SATS') : 'AWAITING DATA'}
            </span>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-slate-500">Latitude:</span>
              <strong className="text-slate-900">
                {activeNode?.gps.fix_valid ? `${activeNode.gps.latitude.toFixed(6)}° N` : '0.000000° (No Fix)'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Longitude:</span>
              <strong className="text-slate-900">
                {activeNode?.gps.fix_valid ? `${activeNode.gps.longitude.toFixed(6)}° E` : '0.000000° (No Fix)'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Satellites / HDOP:</span>
              <strong className="text-blue-900">
                {activeNode ? `${activeNode.gps.satellites} sats / ${activeNode.gps.hdop.toFixed(1)}` : '--'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Speed / Heading:</span>
              <strong className="text-slate-800">
                {activeNode ? `${activeNode.gps.speed_knots.toFixed(1)} kts / ${activeNode.gps.heading_deg.toFixed(0)}°` : '--'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Altitude / UTC:</span>
              <strong className="text-slate-700 text-[11px]">
                {activeNode ? `${activeNode.gps.altitude_m.toFixed(1)}m` : '--'}
              </strong>
            </div>
          </div>

          <button
            disabled={!activeNode?.gps.fix_valid}
            onClick={() => activeNode && onLocateBoatOnMap(activeNode.boat_id)}
            className="w-full py-2 bg-blue-900 hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Locate Live Boat on Satellite Map</span>
          </button>
        </div>

        {/* Card 2: SIMCom SIM800L Cellular Module */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Radio className="w-5 h-5 text-emerald-700" />
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  SIMCom SIM800L (2G)
                </h3>
                <span className="text-[10px] font-mono text-slate-500">UART1 • G26 (RX) / G27 (TX)</span>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                activeNode?.cellular.network_registered
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : activeNode?.cellular.at_ready
                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                  : 'bg-slate-100 text-slate-600 border border-slate-300'
              }`}
            >
              {activeNode ? activeNode.cellular.registration_text : 'AWAITING DATA'}
            </span>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-slate-500">Modem AT Health:</span>
              <strong className={activeNode?.cellular.at_ready ? 'text-emerald-700' : 'text-rose-600'}>
                {activeNode ? (activeNode.cellular.at_ready ? 'AT OK (RESPONSIVE)' : 'NO RESPONSE') : '--'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">SIM Card Slot:</span>
              <strong className={activeNode?.cellular.sim_inserted ? 'text-emerald-700' : 'text-amber-700'}>
                {activeNode ? (activeNode.cellular.sim_inserted ? 'READY (2G SIM)' : 'NOT INSERTED / PIN') : '--'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Signal CSQ / RSSI:</span>
              <strong className="text-blue-900">
                {activeNode
                  ? `CSQ ${activeNode.cellular.csq} (${
                      activeNode.cellular.rssi_dbm !== null ? `${activeNode.cellular.rssi_dbm} dBm` : 'N/A'
                    })`
                  : '--'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Carrier Operator:</span>
              <strong className="text-slate-800">{activeNode ? activeNode.cellular.operator_name : '--'}</strong>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-snug">
            <strong>Power &amp; SIM Note:</strong> Power SIM800L with <strong>3.7V–4.2V (2A)</strong> external battery/buck (common GND with ESP32). Uses a <strong>2G SIM</strong> (Airtel/Vi/BSNL).
          </div>
        </div>

        {/* Card 3: ESP32 Onboard Safety State & Link Transport */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Wifi className="w-5 h-5 text-indigo-700" />
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  ESP32 Local Safety Node
                </h3>
                <span className="text-[10px] font-mono text-slate-500">
                  {activeNode ? activeNode.device_id : 'ESP32-38PIN (CP2102)'}
                </span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-900 border border-blue-200">
              {activeNode ? activeNode.transport_mode : 'OFFLINE'}
            </span>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-slate-500">Mapped Vessel ID:</span>
              <strong className="text-blue-900">{activeNode ? activeNode.boat_id : 'LIVE_HW_01 (NIE Hardware)'}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">ESP32 Local Geofence:</span>
              <strong className="text-slate-900">{activeNode ? activeNode.boundary.local_state : '--'}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Coast Guard Zone:</span>
              <strong className="text-slate-800 truncate max-w-[170px]" title={activeNode?.boundary.zone_name}>
                {activeNode ? activeNode.boundary.zone_name : '--'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Live Packets:</span>
              <strong className="text-emerald-700">{activeNode ? activeNode.packet_count : 0}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Last Telemetry Seen:</span>
              <strong className="text-slate-700 text-[11px]">
                {activeNode ? new Date(activeNode.last_seen_at).toLocaleTimeString() : 'Waiting...'}
              </strong>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
            <span>
              Flip <strong>KCD1-104 Switch (G33)</strong> or press <strong>BOOT (G0)</strong> to fire a live SOS alert!
            </span>
          </div>
        </div>
      </div>

      {/* Live Onboard Marine Sensors & Actuators (DHT11 + HC-SR04 + Buzzer + KCD1-104) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 4: DHT11 Cabin / Ambient Marine Sensor */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Thermometer className="w-5 h-5 text-amber-600" />
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  DHT11 Marine Climate
                </h3>
                <span className="text-[10px] font-mono text-slate-500">GPIO 4 (Single-Wire) • 3U3</span>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                activeNode?.sensors?.dht11_ok
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-slate-100 text-slate-600 border border-slate-300'
              }`}
            >
              {activeNode?.sensors?.dht11_ok ? 'SENSOR OK' : 'WAITING DATA'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-center pt-1">
            <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
              <div className="text-[10px] font-mono text-amber-800 uppercase">Temperature</div>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                {activeNode?.sensors?.dht11_ok && activeNode.sensors.temperature_c !== null
                  ? `${activeNode.sensors.temperature_c.toFixed(1)} °C`
                  : '-- °C'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-sky-50/70 border border-sky-200">
              <div className="text-[10px] font-mono text-sky-800 uppercase">Humidity</div>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                {activeNode?.sensors?.dht11_ok && activeNode.sensors.humidity_pct !== null
                  ? `${activeNode.sensors.humidity_pct.toFixed(0)} %`
                  : '-- %'}
              </div>
            </div>
          </div>
        </div>

        {/* Card 5: HC-SR04 Ultrasonic Proximity / Hull / Bilge Sensor */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Waves className="w-5 h-5 text-cyan-700" />
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  HC-SR04 Ultrasonic Sensor
                </h3>
                <span className="text-[10px] font-mono text-slate-500">TRIG: G5 / ECHO: G18 • U5 (5V)</span>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                activeNode?.sensors?.obstacle_alert
                  ? 'bg-rose-100 text-rose-800 border border-rose-300 animate-pulse'
                  : activeNode?.sensors?.ultrasonic_cm && activeNode.sensors.ultrasonic_cm > 0
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-slate-100 text-slate-600 border border-slate-300'
              }`}
            >
              {activeNode?.sensors?.obstacle_alert
                ? 'OBSTACLE <25CM!'
                : activeNode?.sensors?.ultrasonic_cm && activeNode.sensors.ultrasonic_cm > 0
                ? 'CLEAR RANGE'
                : 'WAITING DATA'}
            </span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div>
              <div className="text-[10px] font-mono text-slate-500 uppercase">Measured Clearance</div>
              <div className="text-2xl font-black text-blue-950">
                {activeNode?.sensors?.ultrasonic_cm && activeNode.sensors.ultrasonic_cm > 0
                  ? `${activeNode.sensors.ultrasonic_cm.toFixed(1)} cm`
                  : '-- cm'}
              </div>
            </div>
            <div className="text-right text-[10px] font-mono text-slate-500">
              <div>Alert Threshold: &lt; 25 cm</div>
              <div>Triggers local Buzzer + OLED</div>
            </div>
          </div>
        </div>

        {/* Card 6: Local Piezo Buzzer & KCD1-104 Hardware SOS Switch */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Volume2 className="w-5 h-5 text-rose-700" />
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Buzzer &amp; KCD1-104 Switch
                </h3>
                <span className="text-[10px] font-mono text-slate-500">Buzzer: G13 • Switch: G33</span>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                activeNode?.sensors?.sos_switch_on
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              }`}
            >
              {activeNode?.sensors?.sos_switch_on ? 'SOS SWITCH ON' : 'SWITCH NORMAL'}
            </span>
          </div>
          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between p-2 rounded bg-slate-50 border border-slate-200">
              <span className="text-slate-600 flex items-center gap-1.5">
                <ToggleRight className="w-3.5 h-3.5 text-blue-800" /> KCD1-104 SOS Switch:
              </span>
              <strong className={activeNode?.sensors?.sos_switch_on ? 'text-rose-700' : 'text-emerald-700'}>
                {activeNode?.sensors?.sos_switch_on ? 'ENGAGED (SOS)' : 'STANDBY (OFF)'}
              </strong>
            </div>
            <div className="flex justify-between p-2 rounded bg-slate-50 border border-slate-200">
              <span className="text-slate-600">Onboard Piezo Buzzer:</span>
              <strong className={activeNode?.sensors?.buzzer_active ? 'text-rose-700 animate-pulse' : 'text-slate-700'}>
                {activeNode?.sensors?.buzzer_active ? 'ALARM SOUNDING' : 'SILENT'}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Exact Wiring Diagram & Live Serial Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Pinout Table matched to User's Photos */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-blue-950 border-b border-slate-200 pb-2 flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-600" />
            <span>Complete Pin Wiring (All 7 Modules on 38-Pin ESP32)</span>
          </h3>

          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left font-mono border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-600 text-[10px] uppercase">
                  <th className="p-2 border border-slate-200">Module Pin</th>
                  <th className="p-2 border border-slate-200">ESP32 Pin</th>
                  <th className="p-2 border border-slate-200">Notes</th>
                </tr>
              </thead>
              <tbody className="text-[11px]">
                <tr>
                  <td className="p-2 border border-slate-200 font-bold text-blue-900">NEO-6M GPS (VCC/GND/TX/RX)</td>
                  <td className="p-2 border border-slate-200 font-bold text-emerald-700">U5 / GND / G16 / G17</td>
                  <td className="p-2 border border-slate-200 text-slate-600">TX→G16, RX→G17</td>
                </tr>
                <tr>
                  <td className="p-2 border border-slate-200 font-bold text-indigo-900">SH1106 OLED (VCC/GND/SDA/SCL)</td>
                  <td className="p-2 border border-slate-200 font-bold text-emerald-700">3U3 / GND / G21 / G22</td>
                  <td className="p-2 border border-slate-200 text-slate-600">I2C 0x3C</td>
                </tr>
                <tr className="bg-amber-50/40">
                  <td className="p-2 border border-slate-200 font-bold text-rose-800">SIM800L (VCC/GND/TXD/RXD)</td>
                  <td className="p-2 border border-slate-200 font-bold text-rose-700">3.7-4.2V Ext / GND / G26 / G27</td>
                  <td className="p-2 border border-slate-200 text-rose-700">Ext 2A supply!</td>
                </tr>
                <tr>
                  <td className="p-2 border border-slate-200 font-bold text-cyan-900">HC-SR04 (VCC/GND/TRIG/ECHO)</td>
                  <td className="p-2 border border-slate-200 font-bold text-emerald-700">U5 / GND / G5 / G18</td>
                  <td className="p-2 border border-slate-200 text-amber-800">1k/2k divider on ECHO</td>
                </tr>
                <tr>
                  <td className="p-2 border border-slate-200 font-bold text-amber-900">DHT11 (VCC/GND/DATA)</td>
                  <td className="p-2 border border-slate-200 font-bold text-emerald-700">3U3 / GND / G4</td>
                  <td className="p-2 border border-slate-200 text-slate-600">Built-in driver</td>
                </tr>
                <tr>
                  <td className="p-2 border border-slate-200 font-bold text-purple-900">Buzzer (+ / -)</td>
                  <td className="p-2 border border-slate-200 font-bold text-emerald-700">G13 / GND</td>
                  <td className="p-2 border border-slate-200 text-slate-600">Offline safety alarm</td>
                </tr>
                <tr>
                  <td className="p-2 border border-slate-200 font-bold text-rose-900">KCD1-104 Switch (Pin 1 / Pin 2)</td>
                  <td className="p-2 border border-slate-200 font-bold text-emerald-700">G33 / GND</td>
                  <td className="p-2 border border-slate-200 text-slate-600">SOS Toggle ON/OFF</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Hardware Stream Console */}
        <div className="lg:col-span-7 bg-slate-950 text-slate-200 border border-slate-800 rounded-xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-400">
                <Terminal className="w-4 h-4" />
                <span>LIVE HARDWARE TELEMETRY &amp; SERIAL STREAM</span>
              </div>
              <button
                onClick={() => setSerialLogs([])}
                className="text-[10px] font-mono text-slate-400 hover:text-white px-2 py-0.5 rounded bg-slate-800"
              >
                Clear Log
              </button>
            </div>

            <div className="h-64 overflow-y-auto font-mono text-[11px] space-y-1.5 pr-1">
              {serialLogs.length === 0 ? (
                <div className="text-slate-500 py-10 text-center space-y-2">
                  <p>No USB Serial stream open in browser yet.</p>
                  <p className="text-[10px] text-slate-400">
                    Click <strong>&ldquo;Connect ESP32 via USB&rdquo;</strong> above to stream live COM data, or flash{' '}
                    <code className="text-amber-300">arduino_live_tracker.ino</code> and stream over Wi-Fi / Python Bridge.
                  </p>
                </div>
              ) : (
                serialLogs.map((log, i) => (
                  <div
                    key={i}
                    className={`leading-relaxed break-all ${
                      log.includes('SOS')
                        ? 'text-rose-400 font-bold'
                        : log.includes('TELEMETRY')
                        ? 'text-emerald-300'
                        : 'text-slate-300'
                    }`}
                  >
                    {log}
                  </div>
                ))
              )}
            </div>
          </div>

          {activeNode?.raw_nmea && (
            <div className="mt-3 pt-2.5 border-t border-slate-800 text-[10px] font-mono text-sky-300 truncate">
              LAST NMEA: {activeNode.raw_nmea}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
