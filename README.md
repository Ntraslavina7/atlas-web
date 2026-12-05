# atlas-web

Aplicación web en Node.js (Express) para explorar los países del mundo sobre un mapa interactivo de **OpenStreetMap** (con [Leaflet](https://leafletjs.com)). Obtiene los datos de **atlas-api**.

## Funcionalidades

- Mapa del mundo coloreado por población, superficie o densidad (escala logarítmica)
- Búsqueda de países o capitales, sin importar tildes
- Filtro por región
- Ficha del país: bandera, capital, población, superficie, idiomas, moneda
- Resaltado de los países vecinos en el mapa
- Comparador entre dos países
- Ranking top 10 según la métrica elegida
- Indicador de conexión con la API

## Arquitectura

```
Navegador ──▶ atlas-web (:3000) ──/api/*──▶ atlas-api (:4000)
   │
   └── tiles del mapa ◀── tile.openstreetmap.org
```

El navegador sólo se comunica con atlas-web. atlas-web reenvía las rutas `/api/*` hacia atlas-api usando la variable `API_URL`.

## Requisitos

- Node.js 20 o superior
- pnpm 11 (`npm install -g pnpm`)
- atlas-api en ejecución

## Uso

```bash
pnpm install
pnpm start          # http://localhost:3000
pnpm dev        # con recarga automática
pnpm test           # tests + cobertura (coverage/lcov.info)
pnpm lint
```

Variables de entorno:

| Variable | Por defecto | Descripción |
|---|---|---|
| `PORT` | `3000` | Puerto HTTP |
| `API_URL` | `http://localhost:4000` | URL de atlas-api |

## Rutas

| Ruta | Descripción |
|---|---|
| `/` | Aplicación (mapa) |
| `/health` | Estado de atlas-web |
| `/health/api` | Estado de la conexión con atlas-api |
| `/api/*` | Proxy hacia atlas-api |

## Estructura

```
src/
├── app.js        # Express: estáticos, health y proxy
├── proxy.js      # reenvío de /api/* hacia atlas-api
└── server.js     # arranque del servidor
public/
├── index.html
├── css/styles.css
└── js/
    ├── utils.js  # funciones puras (formato, colores); testeadas
    └── main.js   # lógica del mapa y la interfaz
tests/            # Jest + supertest
```

Mapa: © colaboradores de OpenStreetMap. Fronteras: Natural Earth.
