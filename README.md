# ArenaPass — Interactive 3D Stadium Ticketing

**An original full-stack software engineering portfolio project by Umud Alizada.**

[**Live demo → ArenaPass**](https://arenapass.onrender.com/) · [Service health](https://arenapass.onrender.com/healthz)

Explore Araz Horizon Arena, a fictional football stadium in Nakhchivan, Azerbaijan. Select a match, explore the venue in 3D, choose an individual seat, preview its field view, and complete a simulated ticket purchase or resale.

![ArenaPass interactive stadium](preview/arena-overview.png)

## Features

- 26,088 individually bookable seats per match, including all four corners and both seating tiers.
- 40 selectable blocks with interactive 3D geometry, camera animations, seat-level perspective, and day/night views.
- Responsive English-language interface, USD pricing and accessible 2D backup seat selection.
- Server-controlled prices and seat inventory, serialized purchases, conflict detection and isolated demo sessions.
- QR-coded digital ticket wallet, printing, resale listings and ticket transfers with regenerated codes.

![Upper-tier seat selection](preview/upper-seat-selection.png)

## Technology

JavaScript (ES modules), Three.js WebGL, HTML/CSS, Node.js HTTP server, REST API, and local JSON storage. The original stadium is procedurally modeled. Three.js is bundled with its MIT license. No API keys or third-party services are required to run the application.

## Run locally

Node.js 22 or newer is recommended.

```bash
npm ci
npm start
```

Open http://127.0.0.1:3000. Windows users can also run `Start.ps1`.

Run the integration tests:

```bash
npm test
```

## Architecture

The frontend uses a shared seat catalog, instanced seat geometry for efficient rendering, and a WebGL fallback. The backend handles event inventory, purchasing, ticket ownership and resale through REST endpoints. A server-side write queue and atomic JSON replacement enforce single-process purchase consistency. An HTTP-only, same-site session cookie separates demo buyers; HTTPS hosting enables the Secure flag.

## Deploy on Render

Create a Node.js Web Service linked to this GitHub repository.

| Setting | Value |
| --- | --- |
| Build command | `npm ci && npm test` |
| Start command | `npm start` |
| Health check path | `/healthz` |
| Environment | `HOST=0.0.0.0`, `NODE_ENV=production` |

The server uses the provided `PORT` and the Render external URL to validate HTTPS origins. Enable automatic deployment on pushes to main.

## Demo boundaries

This is a portfolio demonstration, not a commercial ticketing platform. All matches, tickets, reservations and payments are simulated. No actual money is collected. The stadium is an original procedural visualization, not a photographic scan. Free Render instances can sleep and have ephemeral storage: demo inventory and ticket wallets can reset during restarts or redeployments. Production use would require authenticated accounts, transactional persistent storage, inventory holds, payment integration, secure validated gate entry and security review. Do not enter real customer or payment data.

## Author

Umud Alizada — [GitHub](https://github.com/umudusa) · [LinkedIn](https://www.linkedin.com/in/umud-alizada-250577450/)
