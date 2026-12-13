import express from 'express';
import cors from 'cors';
import { DbConfig, runQuery } from './db';
import { getObjectDDL } from './ddl';


const app = express();
app.use(cors());
app.use(express.json());

const connections = new Map<string, DbConfig>();

app.post('/api/connections', async (req, res) => {
  const cfg: DbConfig = req.body;
  try {
    await runQuery(cfg, 'SELECT 1 AS OK FROM SYSIBM.SYSDUMMY1');
    const id = Date.now().toString();
    connections.set(id, cfg);
    res.json({ id, alias: cfg.alias, status: 'connected' });
  } catch (err: any) {
    res.status(401).json({ error: err.message });
  }
});


// Obtener el DDL de cualquier objeto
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


app.get('/api/connections/:id/tables', async (req, res) => {
  const cfg = connections.get(req.params.id);
  if (!cfg) return res.status(404).json({ error: 'Conexión no encontrada' });

  const sql = `
    SELECT TRIM(TABSCHEMA) AS SCHEMA, TRIM(TABNAME) AS NAME
    FROM SYSCAT.TABLES
    WHERE TYPE = 'T' AND TABSCHEMA NOT LIKE 'SYS%'
    ORDER BY TABSCHEMA, TABNAME
  `;

  try {
    const rows = await runQuery(cfg, sql);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


app.post('/api/connections/:id/query', async (req, res) => {
  const cfg = connections.get(req.params.id);
  if (!cfg) return res.status(404).json({ error: 'Conexión no encontrada' });

  try {
    const rows = await runQuery(cfg, req.body.sql);
    res.json({ rows });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.listen(3001, () => console.log('Backend DB2 corriendo en puerto 3001'));