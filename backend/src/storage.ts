import express from 'express';
import cors from 'cors';
import { DbConfig, runQuery } from './db';
import { loadConnections, saveConnections, getConnectionById } from './storage';
import { SYSCAT_QUERIES } from './syscat';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/connections', (_req, res) => {
  const list = loadConnections().map(({ pwd, ...safe }) => safe);
  res.json(list);
});

app.post('/api/connections', async (req, res) => {
  const cfg: DbConfig = req.body;
  try {
    await runQuery(cfg, 'SELECT 1 AS OK FROM SYSIBM.SYSDUMMY1');
    const list = loadConnections();
    const newConn = { ...cfg, id: Date.now().toString() };
    list.push(newConn);
    saveConnections(list);
    res.json({ id: newConn.id, alias: newConn.alias, status: 'connected' });
  } catch (err: any) {
    res.status(401).json({ error: err.message });
  }
});

app.delete('/api/connections/:id', (req, res) => {
  const list = loadConnections().filter((c) => c.id !== req.params.id);
  saveConnections(list);
  res.json({ deleted: true });
});

app.get('/api/connections/:id/objects/:type', async (req, res) => {
  const cfg = getConnectionById(req.params.id);
  if (!cfg) return res.status(404).json({ error: 'Conexión no encontrada' });

  const sql = SYSCAT_QUERIES[req.params.type];
  if (!sql) return res.status(400).json({ error: 'Tipo de objeto no válido' });

  try {
    const rows = await runQuery(cfg, sql);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/connections/:id/query', async (req, res) => {
  const cfg = getConnectionById(req.params.id);
  if (!cfg) return res.status(404).json({ error: 'Conexión no encontrada' });

  try {
    const rows = await runQuery(cfg, req.body.sql);
    res.json({ rows });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.listen(3001, () => console.log('Backend DB2 corriendo en puerto 3001'));