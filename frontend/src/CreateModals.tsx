import { useState } from 'react';

interface Props {
  mode: 'table' | 'view' | null;
  onClose: () => void;
  onExecute: (sql: string) => Promise<void>;
}

interface ColDef {
  name: string;
  type: string;
  notNull: boolean;
  pk: boolean;
}

export function CreateModals({ mode, onClose, onExecute }: Props) {
  // Estado para Crear Tabla
  const [tableName, setTableName] = useState('');
  const [cols, setCols] = useState<ColDef[]>([
    { name: 'ID', type: 'INT', notNull: true, pk: true },
  ]);

  // Estado para Crear Vista
  const [viewName, setViewName] = useState('');
  const [viewQuery, setViewQuery] = useState('SELECT * FROM ');

  if (!mode) return null;

  // Agregar una fila de columna nueva
  const addCol = () => {
    setCols([...cols, { name: '', type: 'VARCHAR(50)', notNull: false, pk: false }]);
  };

  // Actualizar un campo de una columna específica
  const updateCol = (index: number, field: keyof ColDef, value: any) => {
    const copy = [...cols];
    copy[index] = { ...copy[index], [field]: value };
    setCols(copy);
  };

  // Armar el CREATE TABLE y enviarlo
  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = cols.map((c) => `  ${c.name} ${c.type}${c.notNull ? ' NOT NULL' : ''}`);
    const pks = cols.filter((c) => c.pk).map((c) => c.name);
    if (pks.length > 0) {
      lines.push(`  PRIMARY KEY (${pks.join(', ')})`);
    }
    const sql = `CREATE TABLE ${tableName} (\n${lines.join(',\n')}\n)`;
    await onExecute(sql);
    onClose();
  };

  // Armar el CREATE VIEW y enviarlo
  const handleCreateView = async (e: React.FormEvent) => {
    e.preventDefault();
    const sql = `CREATE VIEW ${viewName} AS\n${viewQuery}`;
    await onExecute(sql);
    onClose();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
      display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 100
    }}>
      <div style={{
        background: '#161b22', border: '1px solid #30363d', borderRadius: 8,
        padding: 20, width: 520, maxHeight: '85vh', overflowY: 'auto'
      }}>
        {mode === 'table' ? (
          <form onSubmit={handleCreateTable} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0 }}>Crear Tabla</h3>
            <input
              placeholder="Nombre de la tabla (ej. PRODUCTOS)"
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              required
            />

            {cols.map((col, i) => (
              <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input
                  placeholder="Columna"
                  value={col.name}
                  onChange={(e) => updateCol(i, 'name', e.target.value)}
                  required
                  style={{ flex: 1 }}
                />
                <select value={col.type} onChange={(e) => updateCol(i, 'type', e.target.value)}>
                  <option value="INT">INT</option>
                  <option value="VARCHAR(50)">VARCHAR(50)</option>
                  <option value="VARCHAR(100)">VARCHAR(100)</option>
                  <option value="DECIMAL(10,2)">DECIMAL(10,2)</option>
                  <option value="DATE">DATE</option>
                  <option value="TIMESTAMP">TIMESTAMP</option>
                </select>
                <label style={{ fontSize: 12 }}>
                  <input type="checkbox" checked={col.notNull} onChange={(e) => updateCol(i, 'notNull', e.target.checked)} /> NN
                </label>
                <label style={{ fontSize: 12 }}>
                  <input type="checkbox" checked={col.pk} onChange={(e) => updateCol(i, 'pk', e.target.checked)} /> PK
                </label>
              </div>
            ))}

            <button type="button" onClick={addCol} style={{ background: '#21262d' }}>+ Agregar Columna</button>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
              <button type="button" onClick={onClose} style={{ background: '#30363d' }}>Cancelar</button>
              <button type="submit">Crear Tabla</button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleCreateView} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0 }}>Crear Vista</h3>
            <input
              placeholder="Nombre de la vista (ej. V_CLIENTES)"
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              required
            />
            <textarea
              rows={5}
              placeholder="Consulta SELECT..."
              value={viewQuery}
              onChange={(e) => setViewQuery(e.target.value)}
              required
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={onClose} style={{ background: '#30363d' }}>Cancelar</button>
              <button type="submit">Crear Vista</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}