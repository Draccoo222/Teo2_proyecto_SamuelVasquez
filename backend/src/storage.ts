import fs from 'fs';
import path from 'path';
import { DbConfig } from './db';

const FILE = path.join(__dirname, '..', 'connections.json');

// Leer todas las conexiones guardadas
export function loadConnections(): DbConfig[] {
  if (!fs.existsSync(FILE)) return [];
  const raw = fs.readFileSync(FILE, 'utf-8').trim();
  return raw ? JSON.parse(raw) : [];
}

// Guardar la lista completa en connections.json
export function saveConnections(list: DbConfig[]) {
  fs.writeFileSync(FILE, JSON.stringify(list, null, 2));
}

// Buscar una conexión específica por su ID
export function getConnectionById(id: string): DbConfig | undefined {
  return loadConnections().find((c) => c.id === id);
}