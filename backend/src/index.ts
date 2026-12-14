import express from 'express';
import cors from 'cors';
import { DbConfig, runQuery } from './db';
import { loadConnections, saveConnections, getConnectionById } from './storage';
import { SYSCAT_QUERIES } from './syscat';
import { getObjectDDL } from './ddl';

const app = express();
app.use(cors());
app.use(express.json());

// 1. Listar conexiones guardadas
app.get('/api/connections', (_req, res) => {
  const list = loadConnections().map(({ pwd, ...safe }) => safe);
  res.json(list);
});

// 2. Probar y guardar una nueva conexión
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

// 3. Eliminar una conexión guardada
app.delete('/api/connections/:id', (req, res) => {
  const list = loadConnections().filter((c) => c.id !== req.params.id);
  saveConnections(list);
  res.json({ deleted: true });
});

// 4. Listar cualquiera de los 10 objetos desde SYSCAT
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

// 5. Generar DDL de un objeto
app.get('/api/connections/:id/ddl/:type/:schema/:name', async (req, res) => {
  const cfg = getConnectionById(req.params.id);
  if (!cfg) return res.status(404).json({ error: 'Conexión no encontrada' });

  const { type, schema, name } = req.params;
  try {
    const ddl = await getObjectDDL(cfg, type, schema, name);
    res.json({ ddl });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Ejecutar scripts SQL (una o varias sentencias)
app.post('/api/connections/:id/query', async (req, res) => {
  const cfg = getConnectionById(req.params.id);
  if (!cfg) return res.status(404).json({ error: 'Conexión no encontrada' });

  const rawSql: string = req.body.sql || '';
  const delimiter: string = req.body.delimiter || ';';

  const statements = rawSql
    .split(delimiter)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (statements.length === 0) {
    return res.status(400).json({ error: 'No hay sentencias para ejecutar' });
  }

  try {
    let lastRows: any[] = [];
    for (const stmt of statements) {
      const result: any = await runQuery(cfg, stmt);
      if (Array.isArray(result) && result.length > 0) {
        lastRows = result;
      }
    }
    res.json({ rows: lastRows, executed: statements.length });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.listen(3001, () => console.log('Backend DB2 corriendo en puerto 3001'));