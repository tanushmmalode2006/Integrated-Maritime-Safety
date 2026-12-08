# Deployment, Startup & Maintenance Guide
## Integrated Safety & Fishing Advisory System

### 1. Zero-Dependency Local Developer Startup
The system includes built-in fallbacks (embedded Aedes MQTT broker on port 1883 + embedded PostGIS in-memory spatial engine) so that the entire stack runs smoothly on any laptop without requiring external PostgreSQL or Mosquitto installations.

#### Option A: One-Click Startup (Windows PowerShell)
Run the automated launch script from the project root:
```powershell
.\start-all.ps1
```

#### Option B: Individual Service Startup
1. **Backend Service** (starts REST API on :5000, WebSockets on /ws, and MQTT on :1883):
   ```bash
   cd backend
   npm run dev
   ```
2. **Operations Dashboard** (Vite Dev Server on :5173):
   ```bash
   cd frontend
   npm run dev
   ```
3. **Virtual Fleet Simulator** (Generates real-time movement and test scenarios):
   ```bash
   cd simulator
   npm run dev
   ```

---

### 2. Production Docker Compose Deployment
When deploying to a dedicated server or cloud instance with Docker:
```bash
# Build and start all 4 services: PostgreSQL/PostGIS, Mosquitto, Backend, Frontend
docker compose up -d --build

# View container logs
docker compose logs -f backend
```
Access endpoints:
- Dashboard UI: `http://localhost:3000`
- Backend REST API: `http://localhost:5000/api`
- MQTT Broker: `mqtt://localhost:1883`
- PostgreSQL/PostGIS: `localhost:5432`
