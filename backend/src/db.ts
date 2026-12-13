import ibmdb from 'ibm_db';

export interface DbConfig {
  alias: string;
  hostname: string;
  port: string;
  database: string;
  uid: string;
  pwd: string;
}

export function buildConnStr(cfg: DbConfig): string {
  return `DATABASE=${cfg.database};HOSTNAME=${cfg.hostname};PORT=${cfg.port};PROTOCOL=TCPIP;UID=${cfg.uid};PWD=${cfg.pwd};`;
}

export async function runQuery(cfg: DbConfig, sql: string, params: any[] = []) {
  const conn = await ibmdb.open(buildConnStr(cfg));
  try {
    const result = await conn.query(sql, params);
    return result;
  } finally {
    await conn.close();
  }
}