const http = require('node:http');
const dgram = require('node:dgram');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { app } = require('electron');

const MDNS_ADDR = '224.0.0.251';
const MDNS_PORT = 5353;
const SERVICE_NAME = '_mlutsav._tcp.local';

let server = null;
let mdnsSocket = null;
let announceTimer = null;
let serverPort = 0;
let serviceRunning = false;
let autoSyncEnabled = true;

let localDeviceId = 'desktop-ml';
let localDeviceName = os.hostname() || 'Desktop PC';
let localPayloadJson = '{}';
let pairingPin = String(Math.floor(1000 + Math.random() * 9000));
let lastSyncedPeerName = null;
let lastSyncedAt = null;
let emitEvent = () => {};

const discoveredPeers = new Map(); // deviceId -> { deviceId, deviceName, host, port, platform, lastSeenAt }

function getPeersFile() {
  const dir = path.join(app.getPath('userData'), 'lan-sync');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'trusted-peers.json');
}

function loadTrustedPeers() {
  try {
    return JSON.parse(fs.readFileSync(getPeersFile(), 'utf8'));
  } catch {
    return {};
  }
}

function saveTrustedPeers(peers) {
  fs.writeFileSync(getPeersFile(), JSON.stringify(peers, null, 2), 'utf8');
}

function getLocalLanIp() {
  const ifaces = os.networkInterfaces();
  for (const list of Object.values(ifaces)) {
    if (!list) continue;
    for (const addr of list) {
      if (addr.family === 'IPv4' && !addr.internal) return addr.address;
    }
  }
  return '127.0.0.1';
}

// ── Minimal RFC 6762 mDNS DNS-SD packet builder & parser for _mlutsav._tcp.local ──

function encodeDnsName(name) {
  const parts = name.replace(/\.$/, '').split('.');
  const bufs = [];
  for (const p of parts) {
    const b = Buffer.from(p, 'utf8');
    bufs.push(Buffer.from([b.length]), b);
  }
  bufs.push(Buffer.from([0]));
  return Buffer.concat(bufs);
}

function buildMdnsQuery() {
  const header = Buffer.alloc(12);
  header.writeUInt16BE(0, 0); // ID
  header.writeUInt16BE(0, 2); // Standard query
  header.writeUInt16BE(1, 4); // QDCOUNT = 1
  const qname = encodeDnsName(SERVICE_NAME);
  const qtail = Buffer.alloc(4);
  qtail.writeUInt16BE(12, 0); // PTR
  qtail.writeUInt16BE(1, 2); // IN
  return Buffer.concat([header, qname, qtail]);
}

function buildMdnsAnnouncement() {
  const ip = getLocalLanIp();
  const instanceName = `${localDeviceId}.${SERVICE_NAME}`;
  const hostName = `${localDeviceId}.local`;

  const header = Buffer.alloc(12);
  header.writeUInt16BE(0, 0);
  header.writeUInt16BE(0x8400, 2); // Authoritative response
  header.writeUInt16BE(4, 6); // ANCOUNT = 4 (PTR, SRV, TXT, A)

  const makeRR = (name, type, cls, ttl, rdata) => {
    const n = encodeDnsName(name);
    const meta = Buffer.alloc(10);
    meta.writeUInt16BE(type, 0);
    meta.writeUInt16BE(cls, 2);
    meta.writeUInt32BE(ttl, 4);
    meta.writeUInt16BE(rdata.length, 8);
    return Buffer.concat([n, meta, rdata]);
  };

  // PTR
  const ptrRr = makeRR(SERVICE_NAME, 12, 1, 120, encodeDnsName(instanceName));

  // SRV
  const srvHead = Buffer.alloc(6);
  srvHead.writeUInt16BE(0, 0);
  srvHead.writeUInt16BE(0, 2);
  srvHead.writeUInt16BE(serverPort, 4);
  const srvRr = makeRR(instanceName, 33, 0x8001, 120, Buffer.concat([srvHead, encodeDnsName(hostName)]));

  // TXT
  const kv = [
    `id=${localDeviceId}`,
    `name=${localDeviceName.slice(0, 32)}`,
    `port=${serverPort}`,
    `platform=desktop`,
    `ip=${ip}`,
  ];
  const txtBufs = kv.map((entry) => {
    const b = Buffer.from(entry, 'utf8');
    return Buffer.concat([Buffer.from([b.length]), b]);
  });
  const txtRr = makeRR(instanceName, 16, 0x8001, 120, Buffer.concat(txtBufs));

  // A
  const ipBytes = Buffer.from(ip.split('.').map((x) => Number(x) & 255));
  const aRr = makeRR(hostName, 1, 0x8001, 120, ipBytes);

  return Buffer.concat([header, ptrRr, srvRr, txtRr, aRr]);
}

function parseTxtStrings(buf) {
  const text = buf.toString('utf8');
  if (!text.includes('_mlutsav')) return null;
  const extract = (key) => {
    const re = new RegExp(`${key}=([\\x20-\\x7E]{1,64})`);
    const m = text.match(re);
    if (!m) return null;
    // Trim at control/length bytes if adjacent TXT entries follow
    return m[1].split(/[\x00-\x1F]/)[0];
  };
  const id = extract('id');
  const portStr = extract('port');
  if (!id || !portStr) return null;
  const port = Number(portStr);
  if (!Number.isFinite(port) || port <= 0) return null;
  return {
    deviceId: id,
    deviceName: extract('name') || id,
    port,
    platform: extract('platform') || 'lan',
    ip: extract('ip') || null,
  };
}

function httpPostJson(host, port, route, bodyObj, token) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(bodyObj);
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const req = http.request(
      { host, port, path: route, method: 'POST', headers, timeout: 8000 },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(text || `HTTP ${res.statusCode}`));
          }
          try {
            resolve(JSON.parse(text));
          } catch {
            resolve({});
          }
        });
      },
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('LAN sync request timed out'));
    });
    req.write(payload);
    req.end();
  });
}

function readReqBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function getStatus() {
  const trusted = loadTrustedPeers();
  const now = Date.now();
  const peers = [];
  for (const [id, peer] of discoveredPeers.entries()) {
    if (now - Date.parse(peer.lastSeenAt) > 120000) {
      discoveredPeers.delete(id);
      continue;
    }
    peers.push({
      ...peer,
      paired: Boolean(trusted[id]),
    });
  }
  return {
    supported: true,
    platform: 'desktop',
    enabled: serviceRunning,
    deviceId: localDeviceId,
    deviceName: localDeviceName,
    port: serverPort,
    localIp: getLocalLanIp(),
    pairingPin,
    discoveredPeers: peers,
    trustedPeers: Object.values(trusted).map((p) => ({
      deviceId: p.deviceId,
      deviceName: p.deviceName,
      platform: p.platform || 'lan',
      lastSyncedAt: p.lastSyncedAt,
    })),
    lastSyncedPeerName,
    lastSyncedAt,
  };
}

async function autoSyncTrustedPeer(peer) {
  if (!autoSyncEnabled) return;
  const trusted = loadTrustedPeers();
  const record = trusted[peer.deviceId];
  if (!record?.token) return;
  try {
    const res = await httpPostJson(
      peer.host,
      peer.port,
      '/sync',
      {
        deviceId: localDeviceId,
        deviceName: localDeviceName,
        payloadJson: localPayloadJson,
      },
      record.token,
    );
    const nowIso = new Date().toISOString();
    record.lastSyncedAt = nowIso;
    saveTrustedPeers(trusted);
    lastSyncedPeerName = peer.deviceName;
    lastSyncedAt = nowIso;
    if (res?.payloadJson) {
      emitEvent({
        type: 'progress-received',
        peerName: peer.deviceName,
        remoteJson: res.payloadJson,
        status: getStatus(),
      });
    } else {
      emitEvent({ type: 'status-updated', status: getStatus() });
    }
  } catch {
    // Peer temporarily unreachable
  }
}

function startMdns() {
  try {
    mdnsSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    mdnsSocket.on('error', () => {
      // Non-fatal if OS firewall restricts multicast
    });
    mdnsSocket.on('message', (msg, rinfo) => {
      const parsed = parseTxtStrings(msg);
      if (!parsed || parsed.deviceId === localDeviceId) return;
      const host = parsed.ip || rinfo.address;
      const prev = discoveredPeers.get(parsed.deviceId);
      const peer = {
        deviceId: parsed.deviceId,
        deviceName: parsed.deviceName,
        host,
        port: parsed.port,
        platform: parsed.platform,
        lastSeenAt: new Date().toISOString(),
      };
      discoveredPeers.set(parsed.deviceId, peer);
      if (!prev) {
        emitEvent({ type: 'peer-discovered', peerName: peer.deviceName, status: getStatus() });
        void autoSyncTrustedPeer(peer);
      }
    });
    mdnsSocket.bind(MDNS_PORT, () => {
      try {
        mdnsSocket.addMembership(MDNS_ADDR);
        mdnsSocket.setMulticastTTL(255);
        mdnsSocket.setMulticastLoopback(true);
      } catch {
        // ignore multicast interface error
      }
      const broadcast = () => {
        if (!mdnsSocket || !serverPort) return;
        try {
          const ann = buildMdnsAnnouncement();
          const qry = buildMdnsQuery();
          mdnsSocket.send(ann, 0, ann.length, MDNS_PORT, MDNS_ADDR);
          mdnsSocket.send(qry, 0, qry.length, MDNS_PORT, MDNS_ADDR);
        } catch {
          // ignore transient network errors
        }
      };
      broadcast();
      announceTimer = setInterval(broadcast, 15000);
    });
  } catch {
    // Graceful degradation without mDNS
  }
}

async function startService(params, onEvent) {
  emitEvent = onEvent || emitEvent;
  localDeviceId = params.deviceId || localDeviceId;
  localDeviceName = params.deviceName || localDeviceName;
  autoSyncEnabled = params.autoSync !== false;
  if (params.payloadJson) localPayloadJson = params.payloadJson;

  if (serviceRunning && server) {
    return getStatus();
  }

  server = http.createServer(async (req, res) => {
    try {
      const bodyRaw = await readReqBody(req);
      const body = bodyRaw ? JSON.parse(bodyRaw) : {};

      if (req.url === '/ping') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, deviceId: localDeviceId, deviceName: localDeviceName }));
        return;
      }

      if (req.url === '/pair' && req.method === 'POST') {
        if (String(body.pin || '').trim() !== pairingPin) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid 4-digit pairing PIN.' }));
          return;
        }
        const token = crypto.randomBytes(24).toString('hex');
        const trusted = loadTrustedPeers();
        const peerId = body.deviceId || `peer-${Date.now()}`;
        const peerName = body.deviceName || 'Paired Device';
        trusted[peerId] = {
          deviceId: peerId,
          deviceName: peerName,
          platform: body.platform || 'android',
          token,
          lastSyncedAt: new Date().toISOString(),
        };
        saveTrustedPeers(trusted);
        lastSyncedPeerName = peerName;
        lastSyncedAt = new Date().toISOString();
        // Rotate PIN after pairing for safety
        pairingPin = String(Math.floor(1000 + Math.random() * 9000));

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            paired: true,
            token,
            deviceId: localDeviceId,
            deviceName: localDeviceName,
            payloadJson: localPayloadJson,
          }),
        );
        emitEvent({ type: 'status-updated', status: getStatus() });
        return;
      }

      if (req.url === '/sync' && req.method === 'POST') {
        const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
        const trusted = loadTrustedPeers();
        const peer = trusted[body.deviceId];
        if (!peer || !peer.token || peer.token !== auth) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Untrusted peer or invalid sync token.' }));
          return;
        }
        const nowIso = new Date().toISOString();
        peer.lastSyncedAt = nowIso;
        saveTrustedPeers(trusted);
        lastSyncedPeerName = peer.deviceName;
        lastSyncedAt = nowIso;

        if (body.payloadJson) {
          emitEvent({
            type: 'progress-received',
            peerName: peer.deviceName,
            remoteJson: body.payloadJson,
            status: getStatus(),
          });
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            synced: true,
            deviceId: localDeviceId,
            deviceName: localDeviceName,
            payloadJson: localPayloadJson,
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  await new Promise((resolve) => {
    server.listen(0, '0.0.0.0', () => {
      const addr = server.address();
      serverPort = typeof addr === 'object' && addr ? addr.port : 0;
      serviceRunning = true;
      resolve();
    });
  });

  startMdns();
  return getStatus();
}

async function stopService() {
  serviceRunning = false;
  if (announceTimer) {
    clearInterval(announceTimer);
    announceTimer = null;
  }
  if (mdnsSocket) {
    try {
      mdnsSocket.close();
    } catch {
      // ignore
    }
    mdnsSocket = null;
  }
  if (server) {
    await new Promise((resolve) => server.close(() => resolve()));
    server = null;
    serverPort = 0;
  }
}

async function updateLocalProgress(payloadJson) {
  localPayloadJson = payloadJson;
  if (!autoSyncEnabled || !serviceRunning) return;
  for (const peer of discoveredPeers.values()) {
    void autoSyncTrustedPeer(peer);
  }
}

async function pairWithPeer({ host, port, pin, deviceId, deviceName }) {
  const res = await httpPostJson(host, port, '/pair', {
    pin: String(pin).trim(),
    deviceId: localDeviceId,
    deviceName: localDeviceName,
    platform: 'desktop',
  });
  if (!res?.paired || !res?.token) {
    throw new Error('Pairing rejected by remote device.');
  }
  const trusted = loadTrustedPeers();
  const remoteId = res.deviceId || deviceId || `peer-${host}`;
  const remoteName = res.deviceName || deviceName || host;
  const nowIso = new Date().toISOString();
  trusted[remoteId] = {
    deviceId: remoteId,
    deviceName: remoteName,
    platform: 'android',
    token: res.token,
    lastSyncedAt: nowIso,
  };
  saveTrustedPeers(trusted);
  lastSyncedPeerName = remoteName;
  lastSyncedAt = nowIso;
  emitEvent({ type: 'status-updated', status: getStatus() });
  return { paired: true, peerName: remoteName, remoteJson: res.payloadJson };
}

async function syncWithPeer({ host, port, deviceId, payloadJson }) {
  if (payloadJson) localPayloadJson = payloadJson;
  const trusted = loadTrustedPeers();
  const record = trusted[deviceId];
  if (!record?.token) {
    throw new Error('Device is not paired yet. Enter its 4-digit PIN first.');
  }
  const res = await httpPostJson(
    host,
    port,
    '/sync',
    {
      deviceId: localDeviceId,
      deviceName: localDeviceName,
      payloadJson: localPayloadJson,
    },
    record.token,
  );
  const nowIso = new Date().toISOString();
  record.lastSyncedAt = nowIso;
  saveTrustedPeers(trusted);
  lastSyncedPeerName = record.deviceName;
  lastSyncedAt = nowIso;
  emitEvent({ type: 'status-updated', status: getStatus() });
  return { synced: true, peerName: record.deviceName, remoteJson: res.payloadJson };
}

function unpairPeer(deviceId) {
  const trusted = loadTrustedPeers();
  delete trusted[deviceId];
  saveTrustedPeers(trusted);
  emitEvent({ type: 'status-updated', status: getStatus() });
}

module.exports = {
  startService,
  stopService,
  getStatus,
  updateLocalProgress,
  pairWithPeer,
  syncWithPeer,
  unpairPeer,
};
