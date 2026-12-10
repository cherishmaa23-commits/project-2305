# AEGIS-GRID — AI-Powered Emergency Response & Supply Chain Coordination Platform

A full-stack, multi-agent emergency logistics coordination platform built for disaster response teams to monitor weather threats, track relief vehicles, manage regional supplier inventories, optimize evacuation/delivery routes safely, and coordinate human-approved relief dispatches.

## Key Capabilities

- **5 Specialized Collaborative AI Agents** (with optional LLM API integration + deterministic rule-based fallback):
  1. **Weather Monitoring Agent** — Evaluates rainfall, wind gusts, flood risks, and severe storm advisories (`OpenWeatherMap` API + clearly labeled `DEMO DATA` fallback).
  2. **Inventory Management Agent** — Audits regional warehouses for food, drinking water, medicines, blankets, and emergency kits; flags shortages and ranks matching suppliers.
  3. **Vehicle Tracking Agent** — Monitors fleet availability, active transit, and delay states (demo mode explicitly tagged `SIMULATED_DEMO`).
  4. **Route Optimization Agent** — Computes alternative corridors via OSRM/OpenStreetMap avoiding officially closed roads. **Safety invariant:** newly computed routes are never auto-labeled `Verified Clear` without authoritative verification and human sign-off.
  5. **Delivery Coordination Agent** — Orchestrates all agents to generate `Pending` relief orders awaiting human administrator approval before dispatch.
- **11 Command Dashboard Pages**:
  Dashboard, Live Weather Monitoring, Disaster & Affected Areas, Supply & Inventory Management, Regional Suppliers, Vehicle Tracking, Route Optimization, Relief Orders, AI Agents Monitoring, Reports & Analytics, and Settings.
- **Real-Time WebSocket Stream** (`/ws`) for instant UI synchronization across alerts, vehicle updates, routes, orders, and AI agent logs.
- **Role-Based Access Control (RBAC)** (`admin`, `coordinator`, `viewer`) + Helmet security headers + Zod server-side request validation + rate limiting.

## Project Structure

```text
├── agents/                  # Python multi-agent AI architecture modules
├── backend/                 # Node.js + Express REST API, WebSocket & AI Orchestrator
│   ├── src/
│   │   ├── agents/          # Central AI orchestrator & 5-agent engine
│   │   ├── api/             # Modular REST endpoints
│   │   ├── configuration/   # Environment & integration diagnostics
│   │   ├── services/        # Weather, routing, WebSocket, Supabase/demo store
│   │   └── utilities/       # Auth/JWT, RBAC, validation, structured logging
│   └── tests/               # Automated backend integration tests
├── database/                # PostgreSQL / Supabase schema, migrations & RLS policies
├── frontend/                # React + Vite + Tailwind CSS + Leaflet + Recharts UI
│   └── src/
│       ├── components/      # Reusable Map, Modals, StatCards, Badges, Layout
│       ├── configuration/   # Navigation & environment config
│       ├── pages/           # All 11 emergency command pages
│       ├── services/        # API client, AuthContext, WebSocketContext
│       └── utilities/       # Formatters & CSV export
├── .env.example             # Environment variable template
└── vercel.json              # Vercel SPA deployment configuration
```

## Local Setup Instructions

### 1. Environment Variables
Copy `.env.example` to `.env` (or `backend/.env` and `frontend/.env`) and fill in optional credentials:

- **Backend**: `PORT`, `FRONTEND_URL`, `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENWEATHER_API_KEY`, `LLM_API_KEY`, `LLM_MODEL`
- **Frontend**: `VITE_API_URL`, `VITE_WS_URL`

> Without `OPENWEATHER_API_KEY`, `SUPABASE_URL`, or `LLM_API_KEY`, the platform automatically operates in **resilient demonstration mode** with clearly labeled `DEMO DATA` and rule-based AI agents.

### 2. Database Setup (Supabase PostgreSQL)
Execute the SQL scripts in your Supabase SQL Editor or `psql`:
1. `database/schema.sql`
2. `database/migrations/002_rls_policies.sql`
3. `database/seed.sql` (optional demo records)

### 3. Install & Run Backend
```bash
cd backend
npm install
npm test
npm run dev
```
Backend runs at `http://localhost:4000` (`ws://localhost:4000/ws`).

### 4. Install & Run Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

### Demo Operator Credentials
- **Admin Commander:** `commander@aegisgrid.org` / `RescueOps2026!`
- **Logistics Coordinator:** `logistics@aegisgrid.org` / `RescueOps2026!`
- **Read-Only Analyst:** `analyst@aegisgrid.org` / `RescueOps2026!`

## Deployment Guide

- **Frontend (Vercel):** Connect the GitHub repository to Vercel with root directory `.` (uses `vercel.json` building `frontend/dist`), and set `VITE_API_URL` and `VITE_WS_URL` to your hosted backend URL.
- **Backend (Render / Railway / Fly.io):** Deploy `backend/` as a persistent Node.js web service (required for long-lived WebSocket `/ws` connections) with `PORT`, `JWT_SECRET`, `FRONTEND_URL`, and optional API keys configured as environment secrets.
