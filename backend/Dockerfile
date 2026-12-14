FROM node:20-bookworm

WORKDIR /app

# Copiamos dependencias e instalamos (incluye el driver CLI de IBM DB2)
COPY package*.json ./
RUN npm install

# Copiamos el código fuente
COPY . .

EXPOSE 3001

CMD ["npx", "tsx", "src/index.ts"]