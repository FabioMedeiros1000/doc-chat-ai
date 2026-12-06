# Etapa 1: compila o site (Vite) em arquivos estáticos
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Endereço da API como o navegador enxerga. "/api" é entregue pelo nginx (veja nginx.conf),
# então o site e a API ficam na mesma origem. O valor é gravado no código na hora do build.
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# Etapa 2: nginx entrega o site e repassa /api para o backend
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
