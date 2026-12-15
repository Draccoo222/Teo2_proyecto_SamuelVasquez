Aquí tienes el **`README.md`** actualizado con la sección completa de **Despliegue en Producción (VPS Linux / Contabo)**, incluyendo firewall, verificación y cómo actualizarlo después:

```markdown
# IBM DB2 Manager

Gestor web para **IBM DB2** desarrollado con una arquitectura orientada a metadatos (`SYSCAT`). Permite administrar múltiples conexiones, explorar objetos del catálogo del sistema, reconstruir sentencias DDL automáticamente y ejecutar scripts SQL con soporte para delimitadores dinámicos desde una interfaz oscura inspirada en pgAdmin 4.

---

## Características Principales

- **Gestión de Conexiones (CRUD):** Validación de credenciales contra `SYSIBM.SYSDUMMY1` antes de guardar y persistencia local en servidor sin exponer contraseñas al cliente.
- **Explorador de Metadatos (`SYSCAT`):** Navegación por 10 categorías de objetos de DB2 filtrando esquemas internos del sistema:
  - Tablas, Vistas, Procedimientos, Funciones, Triggers, Secuencias, Índices, Paquetes, Tablespaces y Usuarios.
- **Generador Automático de DDL:**
  - Extracción directa de código fuente (`TEXT`) para Vistas, Procedimientos, Funciones y Triggers.
  - Reconstrucción estructural de `CREATE TABLE` (tipos de datos, longitudes, `NOT NULL`, `DEFAULT`, columnas `IDENTITY`, `PRIMARY KEY`, `UNIQUE`, `CHECK` y `FOREIGN KEY` compuestas con reglas `ON DELETE` / `ON UPDATE`).
  - Reconstrucción de `CREATE SEQUENCE`, `CREATE INDEX` (con soporte para orden `ASC`/`DESC`), `CREATE TABLESPACE` y sentencias `GRANT` para usuarios.
- **Editor SQL y Motor de Scripts:**
  - Ejecución de múltiples sentencias en bloque.
  - Selector de delimitador (`;` para SQL estándar y `@` para bloques compuestos como procedimientos y triggers, con cambio automático al cargar DDL).
- **Creación Visual:** Modales integrados para generar y ejecutar `CREATE TABLE` y `CREATE VIEW` sin escribir el código manualmente.

---

## Arquitectura y Stack Tecnológico

| Capa | Tecnologías | Puerto |
| :--- | :--- | :---: |
| **Frontend** | React, TypeScript, Vite, CSS puro, Nginx | `3000` |
| **Backend** | Node.js, Express, TypeScript, `ibm_db` (CLI Driver) | `3001` |
| **Base de Datos** | IBM DB2 (Linux) | `50000` |
| **Despliegue** | Docker & Docker Compose (Multi-stage build en frontend) | — |

---

## Estructura del Proyecto

```text
db2-manager/
├── backend/
│   ├── src/
│   │   ├── db.ts            # Conexión ODBC/CLI con ibm_db y manejo seguro de cierre
│   │   ├── ddl.ts           # Motor de ingeniería inversa de DDL desde SYSCAT
│   │   ├── index.ts         # API REST (Express) y ejecutor de scripts SQL
│   │   ├── storage.ts       # Persistencia de conexiones en connections.json
│   │   └── syscat.ts        # Consultas al catálogo del sistema (10 categorías)
│   ├── Dockerfile           # Imagen node:20-bookworm (soporte glibc para ibm_db)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # Interfaz principal, explorador y Query Tool
│   │   ├── App.css          # Estilos oscuros tipo pgAdmin 4
│   │   └── CreateModals.tsx # Modales de creación visual de tablas y vistas
│   ├── Dockerfile           # Multi-stage build (Node build -> Nginx)
│   └── package.json
└── docker-compose.yml       # Orquestación de backend y frontend

```

---

## Ejecución en Desarrollo Local

**Requisitos:** Node.js 20+ y acceso a una instancia de IBM DB2.

**1. Backend:**

```bash
cd backend
npm install
npx tsx src/index.ts

```

**2. Frontend:**

```bash
cd frontend
npm install
npm run dev

```

Abrir en el navegador: `http://localhost:5173` (Vite) consumiendo la API en `http://localhost:3001/api`.

---

## Despliegue en Producción (VPS Linux / Docker)

**Requisitos en el servidor:** `git`, `docker` y `docker compose`.

### 1. Conectar al servidor y clonar el repositorio

```bash
ssh root@<IP_DEL_SERVIDOR>
cd /root
git clone <URL_DEL_REPOSITORIO>
cd db2-manager

```

### 2. Construir y levantar los contenedores en segundo plano

```bash
docker compose up -d --build

```

* El **backend** usa `node:20-bookworm` (Debian) para garantizar compatibilidad con `glibc` requerida por el driver nativo `ibm_db`.
* El **frontend** utiliza un *multi-stage build*: compila React con Vite y sirve los archivos estáticos mediante **Nginx**.
* Ambos servicios cuentan con `restart: unless-stopped` para mantenerse activos tras reinicios del servidor.

### 3. Abrir los puertos en el firewall (UFW)

```bash
ufw allow 3000/tcp
ufw allow 3001/tcp

```

### 4. Verificar el estado de los contenedores

```bash
docker ps

```

Confirmar que `db2-manager-frontend` (puerto `3000`) y `db2-manager-backend` (puerto `3001`) aparezcan en estado `Up`.

### 5. Acceder a la aplicación

Abrir en cualquier navegador:

```text
http://<IP_DEL_SERVIDOR>:3000

```

*(El frontend detecta automáticamente el host mediante `window.location.hostname`, por lo que apunta al backend en el puerto `3001` sin configuración adicional).*

### 6. Actualizar el despliegue tras nuevos cambios

```bash
cd /root/db2-manager
git pull && docker compose up -d --build

```

### Comandos útiles de diagnóstico

* Ver logs del backend: `docker logs -f db2-manager-backend`
* Ver logs del frontend: `docker logs -f db2-manager-frontend`
* Detener servicios: `docker compose down`

---

## Limitaciones Conocidas

* **Sesión por sentencia:** Cada sentencia de un script abre y cierra su propia conexión en `runQuery`, por lo que cambios de estado de sesión (como `SET SCHEMA` o tablas temporales) no persisten entre sentencias del mismo bloque.
* **Separación simple por delimitador:** El motor divide el script usando `.split(delimiter)`, por lo que un carácter delimitador dentro de una cadena literal (por ejemplo, `'texto; prueba'`) puede dividir la sentencia de forma inesperada.
* **Funciones sobrecargadas:** En DB2 pueden coexistir varias funciones con el mismo nombre y distinta firma (`SPECIFICNAME`); el generador de DDL consulta por `ROUTINENAME` y devuelve la primera coincidencia.
