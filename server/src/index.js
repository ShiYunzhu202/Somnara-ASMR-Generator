import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { BioSimulator } from './simulator.js';
import { analyzeBio, composeSound } from './composer.js';
import { PRESETS } from './presets.js';
import { getSoundLibrary, getSoundAsset } from './soundLibrary.js';

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const simulator = new BioSimulator();
const port = Number(process.env.PORT || 8787);

app.use(express.json());
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'SomnaLoop backend' }));
app.get('/api/presets', (_req, res) => res.json(PRESETS));
app.get('/api/sounds', (req, res) => {
  const database = getSoundLibrary();
  const { category, type, state } = req.query;
  const assets = database.assets.filter((asset) =>
    (!category || asset.category === category) &&
    (!type || asset.type === type) &&
    (!state || asset.recommendedStates.includes(state))
  );
  res.json({ ...database, assetCount: assets.length, assets });
});
app.get('/api/sounds/:id', (req, res) => {
  const asset = getSoundAsset(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Sound asset not found' });
  return res.json(asset);
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientDist));
app.get(/.*/, (_req, res, next) => {
  if (process.env.NODE_ENV === 'production') return res.sendFile(path.join(clientDist, 'index.html'));
  next();
});

function broadcast(message) {
  const text = JSON.stringify(message);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(text);
  }
}

wss.on('connection', (socket) => {
  socket.send(JSON.stringify({ type: 'connected', payload: { message: 'WebSocket connected' } }));
  socket.send(JSON.stringify({ type: 'library', payload: getSoundLibrary() }));
  socket.on('message', (raw) => {
    try {
      const message = JSON.parse(raw.toString());
      if (message.type === 'setMode') simulator.setMode(message.payload);
      if (message.type === 'setSpeed') simulator.setSpeed(message.payload);
      if (message.type === 'setPreset') simulator.setPreset(message.payload);
      if (message.type === 'setManual') simulator.setManual(message.payload);
    } catch (error) {
      socket.send(JSON.stringify({ type: 'error', payload: error.message }));
    }
  });
});

setInterval(() => {
  const bio = simulator.tick(1);
  const analysis = analyzeBio(bio);
  const soundPlan = composeSound(bio, analysis);
  broadcast({
    type: 'frame',
    payload: { timestamp: Date.now(), bio, analysis, soundPlan }
  });
}, 1000);

server.listen(port, () => {
  console.log(`SomnaLoop backend running on http://localhost:${port}`);
});
