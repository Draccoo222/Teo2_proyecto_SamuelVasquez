import { useEffect, useState } from 'react';
import './App.css';

const API = 'http://localhost:3001/api';

interface Connection {
  id: string;
  alias: string;
  hostname: string;
  port: string;
  database: string;
  uid: string;
}

const OBJECT_TYPES = [
  { key: 'tables', label: 'Tablas' },
  { key: 'views', label: 'Vistas' },
  { key: 'packages', label: 'Paquetes' },
  { key: 'procedures', label: 'Procedimientos' },
  { key: 'functions', label: 'Funciones' },
  { key: 'sequences', label: 'Secuencias' },
  { key: 'triggers', label: 'Triggers' },
  { key: 'indexes', label: 'Índices' },
  { key: 'tablespaces', label: 'Tablespaces' },
  { key: 'users', label: 'Usuarios' },
];

export default function App() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [showForm, setShowForm] = useState(false);

  // Formulario de nueva conexión
  const [form, setForm] = useState({
    alias: '',
    hostname: '161.97.92.188',
    port: '50000',
    database: 'teobd',
    uid: 'db2inst1',
    pwd: '',
  });

  // Explorador de objetos
  const [objType, setObjType] = useState('tables');
  const [objects, setObjects] = useState<any[]>([]);
  const [loadingObjs, setLoadingObjs] = useState(false);

  // Editor SQL
  const [sql, setSql] = useState('SELECT CURRENT TIMESTAMP FROM SYSIBM.SYSDUMMY1');
  const [rows, setRows] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Cargar conexiones guardadas al iniciar
  const fetchConnections = async () => {
    const res = await fetch(`${API}/connections`);
    const data = await res.json();
    setConnections(data);
    if (data.length > 0 && !activeId) setActiveId(data[0].id);
  };

  useEffect(() => {
    fetchConnections();
  }, []);

  // Cargar objetos de SYSCAT cuando cambia la conexión o el tipo de objeto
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
  }, [activeId, objType]);

  // Guardar nueva conexión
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

  // Eliminar la conexión seleccionada
  const handleDeleteConn = async () => {
    if (!activeId) return;
    await fetch(`${API}/connections/${activeId}`, { method: 'DELETE' });
    setActiveId('');
    setObjects([]);
    setMessage('Conexión eliminada');
    await fetchConnections();
  };

  // Pedir el DDL al backend y cargarlo en el editor SQL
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
  };

  // Ejecutar SQL libre
  const handleRunSql = async () => {
    if (!activeId) return setError('Selecciona una conexión primero');
    setError('');
    setMessage('Ejecutando...');
    const res = await fetch(`${API}/connections/${activeId}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Error en la consulta');
      setMessage('');
      setRows([]);
      return;
    }
    setRows(data.rows || []);
    setMessage(`Consulta ejecutada (${(data.rows || []).length} filas)`);
  };

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="layout">
      {/* Barra superior */}
      <header className="topbar">
        <strong>DB2 Manager</strong>
        <div className="conn-bar">
          <select value={activeId} onChange={(e) => setActiveId(e.target.value)}>
            <option value="">-- Seleccionar conexión --</option>
            {connections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.alias} ({c.database}@{c.hostname})
              </option>
            ))}
          </select>
          <button onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Cerrar' : '+ Nueva Conexión'}
          </button>
          {activeId && (
            <button onClick={handleDeleteConn} style={{ background: '#da3633' }}>
              Eliminar
            </button>
          )}
        </div>
      </header>

      {/* Formulario visual de conexión */}
      {showForm && (
        <form className="conn-form" onSubmit={handleConnect}>
          <input placeholder="Alias (ej. DB2 Contabo)" value={form.alias} onChange={(e) => setForm({ ...form, alias: e.target.value })} required />
          <input placeholder="Host / IP" value={form.hostname} onChange={(e) => setForm({ ...form, hostname: e.target.value })} required />
          <input placeholder="Puerto" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} required />
          <input placeholder="Base de datos" value={form.database} onChange={(e) => setForm({ ...form, database: e.target.value })} required />
          <input placeholder="Usuario" value={form.uid} onChange={(e) => setForm({ ...form, uid: e.target.value })} required />
          <input type="password" placeholder="Contraseña" value={form.pwd} onChange={(e) => setForm({ ...form, pwd: e.target.value })} required />
          <button type="submit">Conectar y Guardar</button>
        </form>
      )}

      <div className="workspace">
        {/* Sidebar izquierdo: 10 objetos de SYSCAT */}
        <aside className="sidebar">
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
              <p className="muted">Cargando...</p>
            ) : objects.length === 0 ? (
              <p className="muted">Sin registros</p>
            ) : (
              objects.map((obj, idx) => {
                const fullName = obj.SCHEMA ? `${obj.SCHEMA}.${obj.NAME}` : obj.NAME;
                const soportaDDL = ['tables', 'views', 'procedures', 'functions', 'sequences', 'triggers', 'indexes'].includes(objType);

                return (
                  <div
                    key={idx}
                    className="obj-item"
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}
                  >
                    <span
                      style={{ flex: 1 }}
                      onClick={() => {
                        if (objType === 'tables' || objType === 'views') {
                          setSql(`SELECT * FROM ${fullName} FETCH FIRST 20 ROWS ONLY`);
                        }
                      }}
                    >
                      {fullName}
                    </span>

                    {soportaDDL && obj.SCHEMA && (
                      <button
                        style={{ padding: '2px 6px', fontSize: '11px', background: '#1f6feb' }}
                        onClick={() => handleLoadDDL(obj.SCHEMA, obj.NAME)}
                      >
                        DDL
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Panel central: Editor SQL + Resultados */}
        <main className="main">
          <div className="editor-box">
            <textarea value={sql} onChange={(e) => setSql(e.target.value)} rows={6} />
            <div className="editor-actions">
              <button onClick={handleRunSql}>▶ Ejecutar SQL</button>
              {message && <span className="ok">{message}</span>}
              {error && <span className="err">{error}</span>}
            </div>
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
              <p className="muted">Ejecuta una consulta SELECT para ver resultados aquí.</p>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}