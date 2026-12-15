import { useEffect, useState } from 'react';
import './App.css';
import { CreateModals } from './CreateModals';

const API = `http://${window.location.hostname}:3001/api`;

interface Connection {
  id: string;
  alias: string;
  hostname: string;
  port: string;
  database: string;
  uid: string;
}

const OBJECT_TYPES = [
  { key: 'tables', label: '▦ Tablas' },
  { key: 'views', label: '◫ Vistas' },
  { key: 'procedures', label: '⚙ Procesos' },
  { key: 'functions', label: 'ƒ Funciones' },
  { key: 'triggers', label: '⚡ Triggers' },
  { key: 'sequences', label: '# Secuencias' },
  { key: 'indexes', label: '⌕ Índices' },
  { key: 'packages', label: '◰ Paquetes' },
  { key: 'tablespaces', label: '⛁ Tablespaces' },
  { key: 'users', label: '♟ Usuarios' },
];

export default function App() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    alias: '',
    hostname: '161.97.92.188',
    port: '50000',
    database: 'teobd',
    uid: 'db2inst1',
    pwd: '',
  });

  const [objType, setObjType] = useState('tables');
  const [objects, setObjects] = useState<any[]>([]);
  const [loadingObjs, setLoadingObjs] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [sql, setSql] = useState('SELECT CURRENT TIMESTAMP AS FECHA_HORA FROM SYSIBM.SYSDUMMY1');
  const [delimiter, setDelimiter] = useState(';');
  const [modalMode, setModalMode] = useState<'table' | 'view' | null>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const activeConn = connections.find((c) => c.id === activeId);

  const fetchConnections = async () => {
    const res = await fetch(`${API}/connections`);
    const data = await res.json();
    setConnections(data);
    if (data.length > 0 && !activeId) setActiveId(data[0].id);
  };

  useEffect(() => {
    fetchConnections();
  }, []);

  useEffect(() => {
    if (!activeId) return;
    setLoadingObjs(true);
    setError('');
    fetch(`${API}/connections/${activeId}/objects/${objType}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setObjects(Array.isArray(data) ? data : []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoadingObjs(false));
  }, [activeId, objType, refreshKey]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('Probando conexión...');
    const res = await fetch(`${API}/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Error al conectar');
      setMessage('');
      return;
    }
    setMessage(`Conectado a ${data.alias}`);
    setShowForm(false);
    setForm({ ...form, alias: '', pwd: '' });
    await fetchConnections();
    setActiveId(data.id);
  };

  const handleDeleteConn = async () => {
    if (!activeId) return;
    await fetch(`${API}/connections/${activeId}`, { method: 'DELETE' });
    setActiveId('');
    setObjects([]);
    setMessage('Conexión eliminada');
    await fetchConnections();
  };

  const handleLoadDDL = async (schema: string, name: string) => {
    if (!activeId || !schema) return;
    setError('');
    setMessage('Generando DDL...');
    const res = await fetch(`${API}/connections/${activeId}/ddl/${objType}/${schema}/${name}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Error al obtener DDL');
      setMessage('');
      return;
    }
    setSql(data.ddl);
    setMessage(`DDL cargado: ${schema}.${name}`);
    const usaArroba = objType === 'procedures' || objType === 'triggers';
    if (usaArroba) setDelimiter('@');
    setSql(data.ddl);
    setMessage(
      usaArroba
        ? `DDL cargado (${name}) — Delimitador cambiado a @ automáticamente`
        : `DDL cargado: ${name}`
    );
  };

  const handleRunSql = async (customSql?: string) => {
    if (!activeId) return setError('Selecciona una conexión primero');
    const queryToRun = typeof customSql === 'string' ? customSql : sql;
    setError('');
    setMessage('Ejecutando...');
    const res = await fetch(`${API}/connections/${activeId}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql: queryToRun, delimiter }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Error en la consulta');
      setMessage('');
      setRows([]);
      return;
    }
    setRows(data.rows || []);
    setMessage(`Listo (${data.executed} sentencia(s), ${(data.rows || []).length} filas)`);
    setRefreshKey((k) => k + 1); // Refresca el árbol automáticamente
  };

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="layout">
      {/* Barra superior */}
      <header className="topbar">
        <div className="brand">
          <span className="brand-badge">DB2</span>
          <span>IBM DB2 Manager</span>
        </div>
        <div className="conn-bar">
          <select value={activeId} onChange={(e) => setActiveId(e.target.value)}>
            <option value="">-- Seleccionar servidor --</option>
            {connections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.alias} ({c.database}@{c.hostname})
              </option>
            ))}
          </select>
          <button className="btn-primary" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Cerrar' : '+ Nueva Conexión'}
          </button>
          {activeId && (
            <button className="btn-danger" onClick={handleDeleteConn}>
              Eliminar
            </button>
          )}
        </div>
      </header>

      {/* Formulario desplegable */}
      {showForm && (
        <form className="conn-form" onSubmit={handleConnect}>
          <input placeholder="Alias (ej. DB2 Contabo)" value={form.alias} onChange={(e) => setForm({ ...form, alias: e.target.value })} required />
          <input placeholder="Host / IP" value={form.hostname} onChange={(e) => setForm({ ...form, hostname: e.target.value })} required />
          <input placeholder="Puerto" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} required style={{ width: 80 }} />
          <input placeholder="Base de datos" value={form.database} onChange={(e) => setForm({ ...form, database: e.target.value })} required style={{ width: 120 }} />
          <input placeholder="Usuario" value={form.uid} onChange={(e) => setForm({ ...form, uid: e.target.value })} required style={{ width: 120 }} />
          <input type="password" placeholder="Contraseña" value={form.pwd} onChange={(e) => setForm({ ...form, pwd: e.target.value })} required />
          <button type="submit" className="btn-run">Conectar y Guardar</button>
        </form>
      )}

      <div className="workspace">
        {/* Sidebar: Explorador de Objetos */}
        <aside className="sidebar">
          <div className="panel-header">
            <span>Explorador (SYSCAT)</span>
            <button
              title="Refrescar lista"
              style={{ padding: '1px 6px', fontSize: 11 }}
              onClick={() => setRefreshKey((k) => k + 1)}
            >
              ↻
            </button>
          </div>

          <div className="tabs">
            {OBJECT_TYPES.map((t) => (
              <button
                key={t.key}
                className={objType === t.key ? 'active' : ''}
                onClick={() => setObjType(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="obj-list">
            {loadingObjs ? (
              <p className="muted">Cargando objetos...</p>
            ) : objects.length === 0 ? (
              <p className="muted">Sin registros</p>
            ) : (
              objects.map((obj, idx) => {
                const fullName = obj.SCHEMA ? `${obj.SCHEMA}.${obj.NAME}` : obj.NAME;
                const soportaDDL = ['tables', 'views', 'procedures', 'functions', 'sequences', 'triggers', 'indexes', 'tablespaces', 'users'].includes(objType);
                
                return (
                  <div key={idx} className="obj-item">
                    <span
                      className="obj-name"
                      title={fullName}
                      onClick={() => {
                        if (objType === 'tables' || objType === 'views') {
                          setSql(`SELECT * FROM ${fullName} FETCH FIRST 20 ROWS ONLY`);
                        }
                      }}
                    >
                      {fullName}
                    </span>
                   {soportaDDL && (
                     <button className="btn-ddl" onClick={() => handleLoadDDL(obj.SCHEMA || '_', obj.NAME)}>
                      DDL
                     </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Panel central: Query Tool + Data Output */}
        <main className="main">
          <div className="toolbar">
            <button className="btn-run" onClick={() => handleRunSql()}>▶ Ejecutar</button>
            <select value={delimiter} onChange={(e) => setDelimiter(e.target.value)} title="Delimitador de script">
              <option value=";">Delimitador: ;</option>
              <option value="@">Delimitador: @</option>
            </select>
            <div className="toolbar-sep" />
            <button className="btn-primary" onClick={() => setModalMode('table')}>+ Tabla</button>
            <button className="btn-primary" onClick={() => setModalMode('view')}>+ Vista</button>
            <button onClick={() => setSql('')}>Limpiar</button>

            <div className="status-msg">
              {message && <span className="ok">{message}</span>}
              {error && <span className="err">{error}</span>}
            </div>
          </div>

          <div className="editor-box">
            <textarea
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              placeholder="Escribe tus sentencias SQL aquí..."
              spellCheck={false}
            />
          </div>

          <section className="results-section">
            <div className="panel-header">
              <span>Data Output</span>
              <span>{rows.length} filas</span>
            </div>
            <div className="results-box">
              {columns.length > 0 ? (
                <table>
                  <thead>
                    <tr>
                      {columns.map((col) => <th key={col}>{col}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i}>
                        {columns.map((col) => <td key={col}>{String(r[col] ?? 'NULL')}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="muted">Ejecuta una consulta SELECT para ver los resultados aquí.</p>
              )}
            </div>
          </section>
        </main>
      </div>

      {/* Barra de estado inferior */}
      <footer className="statusbar">
        <span>
          {activeConn
            ? `● Conectado: ${activeConn.uid}@${activeConn.hostname}:${activeConn.port} / ${activeConn.database}`
            : '○ Sin conexión activa'}
        </span>
        <span>IBM DB2 SYSCAT Manager</span>
      </footer>

      <CreateModals
        mode={modalMode}
        onClose={() => setModalMode(null)}
        onExecute={async (generatedSql) => {
          setSql(generatedSql);
          await handleRunSql(generatedSql);
        }}
      />
    </div>
  );
}