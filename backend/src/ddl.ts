import { DbConfig, runQuery } from './db';

// Función principal: decide cómo sacar el DDL según el tipo de objeto
export async function getObjectDDL(cfg: DbConfig, type: string, schema: string, name: string): Promise<string> {
  // 1. Vistas: el SQL está directo en SYSCAT.VIEWS
  if (type === 'views') {
    const rows: any = await runQuery(
      cfg,
      `SELECT TEXT FROM SYSCAT.VIEWS WHERE TRIM(VIEWSCHEMA) = ? AND TRIM(VIEWNAME) = ?`,
      [schema, name]
    );
    return rows[0]?.TEXT || '-- No se encontró el DDL de la vista';
  }

  // 2. Procedimientos y Funciones: el SQL está directo en SYSCAT.ROUTINES
  if (type === 'procedures' || type === 'functions') {
    const rows: any = await runQuery(
      cfg,
      `SELECT TEXT FROM SYSCAT.ROUTINES WHERE TRIM(ROUTINESCHEMA) = ? AND TRIM(ROUTINENAME) = ?`,
      [schema, name]
    );
    return rows[0]?.TEXT || '-- No se encontró el DDL de la rutina';
  }

  // 3. Triggers: el SQL está directo en SYSCAT.TRIGGERS
  if (type === 'triggers') {
    const rows: any = await runQuery(
      cfg,
      `SELECT TEXT FROM SYSCAT.TRIGGERS WHERE TRIM(TRIGSCHEMA) = ? AND TRIM(TRIGNAME) = ?`,
      [schema, name]
    );
    return rows[0]?.TEXT || '-- No se encontró el DDL del trigger';
  }

  // 4. Secuencias: armamos el CREATE SEQUENCE con sus propiedades
  if (type === 'sequences') {
    const rows: any = await runQuery(
      cfg,
      `SELECT START, INCREMENT, MINVALUE, MAXVALUE FROM SYSCAT.SEQUENCES WHERE TRIM(SEQSCHEMA) = ? AND TRIM(SEQNAME) = ?`,
      [schema, name]
    );
    if (!rows[0]) return '-- Secuencia no encontrada';
    const s = rows[0];
    return `CREATE SEQUENCE ${schema}.${name}\n  START WITH ${s.START}\n  INCREMENT BY ${s.INCREMENT}\n  MINVALUE ${s.MINVALUE}\n  MAXVALUE ${s.MAXVALUE};`;
  }

  // 5. Índices: armamos el CREATE INDEX
  if (type === 'indexes') {
    const rows: any = await runQuery(
      cfg,
      `SELECT TRIM(TABSCHEMA) AS TABSCHEMA, TRIM(TABNAME) AS TABNAME, COLNAMES, UNIQUERULE
       FROM SYSCAT.INDEXES WHERE TRIM(INDSCHEMA) = ? AND TRIM(INDNAME) = ?`,
      [schema, name]
    );
    if (!rows[0]) return '-- Índice no encontrado';
    const idx = rows[0];
    const unique = idx.UNIQUERULE === 'U' || idx.UNIQUERULE === 'P' ? 'UNIQUE ' : '';
    // DB2 guarda las columnas así: "+COL1+COL2", aquí lo convertimos a "COL1, COL2"
    const cols = idx.COLNAMES.replace(/^\+/, '').replace(/\+/g, ', ');
    return `CREATE ${unique}INDEX ${schema}.${name} ON ${idx.TABSCHEMA}.${idx.TABNAME} (${cols});`;
  }

  // 6. Tablas: llamamos a la función que ensambla columnas, PK y FK
  if (type === 'tables') {
    return await buildTableDDL(cfg, schema, name);
  }

  return `-- Generación de DDL no aplica para: ${type}`;
}

// Reconstruye el CREATE TABLE paso a paso desde SYSCAT
async function buildTableDDL(cfg: DbConfig, schema: string, name: string): Promise<string> {
  // Paso A: Traer las columnas en orden
  const cols: any = await runQuery(
    cfg,
    `SELECT TRIM(COLNAME) AS COLNAME, TRIM(TYPENAME) AS TYPENAME, LENGTH, SCALE, NULLS, DEFAULT
     FROM SYSCAT.COLUMNS
     WHERE TRIM(TABSCHEMA) = ? AND TRIM(TABNAME) = ?
     ORDER BY COLNO`,
    [schema, name]
  );

  if (cols.length === 0) return '-- Tabla no encontrada';

  const lines: string[] = [];

  for (const col of cols) {
    let tipo = col.TYPENAME;
    // Tipos que llevan tamaño entre paréntesis
    if (['VARCHAR', 'CHARACTER', 'CHAR'].includes(tipo)) {
      tipo = `${tipo}(${col.LENGTH})`;
    } else if (tipo === 'DECIMAL') {
      tipo = `DECIMAL(${col.LENGTH}, ${col.SCALE})`;
    }

    const notNull = col.NULLS === 'N' ? ' NOT NULL' : '';
    const defVal = col.DEFAULT ? ` DEFAULT ${col.DEFAULT}` : '';

    lines.push(`  ${col.COLNAME} ${tipo}${notNull}${defVal}`);
  }

  // Paso B: Traer la Llave Primaria (si tiene)
  const pkRows: any = await runQuery(
    cfg,
    `SELECT TRIM(k.COLNAME) AS COLNAME
     FROM SYSCAT.TABCONST c
     JOIN SYSCAT.KEYCOLUSE k ON c.CONSTNAME = k.CONSTNAME AND c.TABSCHEMA = k.TABSCHEMA AND c.TABNAME = k.TABNAME
     WHERE TRIM(c.TABSCHEMA) = ? AND TRIM(c.TABNAME) = ? AND c.TYPE = 'P'
     ORDER BY k.COLSEQ`,
    [schema, name]
  );

  if (pkRows.length > 0) {
    const pkCols = pkRows.map((r: any) => r.COLNAME).join(', ');
    lines.push(`  PRIMARY KEY (${pkCols})`);
  }

  // Paso C: Traer las Llaves Foráneas (si tiene)
  const fkRows: any = await runQuery(
    cfg,
    `SELECT TRIM(r.CONSTNAME) AS CONSTNAME, TRIM(k.COLNAME) AS COLNAME,
            TRIM(r.REFTABSCHEMA) AS REFTABSCHEMA, TRIM(r.REFTABNAME) AS REFTABNAME
     FROM SYSCAT.REFERENCES r
     JOIN SYSCAT.KEYCOLUSE k ON r.CONSTNAME = k.CONSTNAME AND r.TABSCHEMA = k.TABSCHEMA AND r.TABNAME = k.TABNAME
     WHERE TRIM(r.TABSCHEMA) = ? AND TRIM(r.TABNAME) = ?`,
    [schema, name]
  );

  for (const fk of fkRows) {
    lines.push(`  CONSTRAINT ${fk.CONSTNAME} FOREIGN KEY (${fk.COLNAME}) REFERENCES ${fk.REFTABSCHEMA}.${fk.REFTABNAME}`);
  }

  return `CREATE TABLE ${schema}.${name} (\n${lines.join(',\n')}\n);`;
}