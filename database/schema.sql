-- ============================================================================
-- AEGIS-GRID: Emergency Response & Supply Chain Coordination Platform
-- Master PostgreSQL / Supabase Database Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'coordinator' CHECK (role IN ('admin', 'coordinator', 'operator', 'viewer')),
    department TEXT DEFAULT 'Emergency Operations',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. SUPPLIERS
CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    region TEXT NOT NULL,
    address TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    contact_name TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Limited', 'Offline')),
    is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. INVENTORY
CREATE TABLE IF NOT EXISTS inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_id TEXT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Food', 'Drinking Water', 'Medicines', 'Blankets', 'Emergency Kits', 'Fuel & Power')),
    unit TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity >= 0),
    min_threshold INTEGER NOT NULL DEFAULT 50 CHECK (min_threshold >= 0),
    reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
    is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (supplier_id, item_name)
);

-- 4. VEHICLES
CREATE TABLE IF NOT EXISTS vehicles (
    id TEXT PRIMARY KEY,
    callsign TEXT NOT NULL,
    vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('Heavy Relief Truck', 'Refrigerated Van', 'All-Terrain 4x4', 'Medical Ambulance', 'Boat / Amphibious')),
    capacity_kg INTEGER NOT NULL CHECK (capacity_kg > 0),
    driver_name TEXT NOT NULL,
    driver_phone TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Assigned', 'In Transit', 'Delayed', 'Delivered')),
    current_lat DOUBLE PRECISION NOT NULL CHECK (current_lat BETWEEN -90 AND 90),
    current_lng DOUBLE PRECISION NOT NULL CHECK (current_lng BETWEEN -180 AND 180),
    heading_deg DOUBLE PRECISION DEFAULT 0,
    speed_kmh DOUBLE PRECISION DEFAULT 0,
    gps_source TEXT NOT NULL DEFAULT 'SIMULATED_DEMO' CHECK (gps_source IN ('LIVE_TELEMETRY', 'SIMULATED_DEMO')),
    assigned_order_id TEXT,
    last_ping TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. AFFECTED AREAS
CREATE TABLE IF NOT EXISTS affected_areas (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    region TEXT NOT NULL,
    disaster_type TEXT NOT NULL CHECK (disaster_type IN ('Flood', 'Cyclone', 'Earthquake', 'Landslide', 'Supply Disruption', 'Heatwave')),
    severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Moderate', 'Low')),
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    radius_km DOUBLE PRECISION NOT NULL DEFAULT 10 CHECK (radius_km > 0),
    affected_population INTEGER NOT NULL DEFAULT 0 CHECK (affected_population >= 0),
    access_status TEXT NOT NULL DEFAULT 'Restricted' CHECK (access_status IN ('Open', 'Restricted', 'Cut Off')),
    summary TEXT NOT NULL,
    is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
    reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. EMERGENCY ALERTS
CREATE TABLE IF NOT EXISTS emergency_alerts (
    id TEXT PRIMARY KEY,
    area_id TEXT REFERENCES affected_areas(id) ON DELETE SET NULL,
    source TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Weather', 'Flood', 'Cyclone', 'Earthquake', 'Road Closure', 'Inventory Shortage', 'Dispatch')),
    severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Medium', 'Low')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
    acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL,
    is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. ROUTE INFORMATION
CREATE TABLE IF NOT EXISTS route_information (
    id TEXT PRIMARY KEY,
    origin_name TEXT NOT NULL,
    origin_lat DOUBLE PRECISION NOT NULL,
    origin_lng DOUBLE PRECISION NOT NULL,
    destination_name TEXT NOT NULL,
    destination_lat DOUBLE PRECISION NOT NULL,
    destination_lng DOUBLE PRECISION NOT NULL,
    distance_km DOUBLE PRECISION NOT NULL CHECK (distance_km >= 0),
    estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes >= 0),
    verification_status TEXT NOT NULL DEFAULT 'Unverified - Field Caution' CHECK (verification_status IN ('Verified Clear', 'Unverified - Field Caution', 'Officially Closed', 'Restricted')),
    authority_source TEXT NOT NULL,
    restrictions TEXT,
    waypoints JSONB NOT NULL DEFAULT '[]'::jsonb,
    requires_human_approval BOOLEAN NOT NULL DEFAULT TRUE,
    approved_by TEXT,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. RELIEF REQUESTS
CREATE TABLE IF NOT EXISTS relief_requests (
    id TEXT PRIMARY KEY,
    area_id TEXT REFERENCES affected_areas(id) ON DELETE SET NULL,
    requester_name TEXT NOT NULL,
    requester_contact TEXT NOT NULL,
    category TEXT NOT NULL,
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    priority TEXT NOT NULL DEFAULT 'High' CHECK (priority IN ('Critical', 'High', 'Medium', 'Low')),
    status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Matched', 'Fulfilled', 'Cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. RELIEF ORDERS
CREATE TABLE IF NOT EXISTS relief_orders (
    id TEXT PRIMARY KEY,
    request_id TEXT REFERENCES relief_requests(id) ON DELETE SET NULL,
    area_id TEXT REFERENCES affected_areas(id) ON DELETE SET NULL,
    emergency_location TEXT NOT NULL,
    destination_lat DOUBLE PRECISION NOT NULL,
    destination_lng DOUBLE PRECISION NOT NULL,
    required_supplies JSONB NOT NULL,
    total_quantity INTEGER NOT NULL CHECK (total_quantity > 0),
    assigned_supplier_id TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
    assigned_vehicle_id TEXT REFERENCES vehicles(id) ON DELETE SET NULL,
    route_id TEXT REFERENCES route_information(id) ON DELETE SET NULL,
    priority TEXT NOT NULL DEFAULT 'High' CHECK (priority IN ('Critical', 'High', 'Medium', 'Low')),
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Processing', 'Dispatched', 'In Transit', 'Delivered', 'Cancelled')),
    recommended_by_agent BOOLEAN NOT NULL DEFAULT FALSE,
    approval_required BOOLEAN NOT NULL DEFAULT TRUE,
    approved_by TEXT,
    approved_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. DELIVERIES
CREATE TABLE IF NOT EXISTS deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id TEXT NOT NULL REFERENCES relief_orders(id) ON DELETE CASCADE,
    vehicle_id TEXT REFERENCES vehicles(id) ON DELETE SET NULL,
    dispatched_at TIMESTAMPTZ,
    eta TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
    delay_reason TEXT,
    proof_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. AI AGENTS
CREATE TABLE IF NOT EXISTS ai_agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Running', 'Idle', 'Degraded', 'Error')),
    mode TEXT NOT NULL DEFAULT 'Rule-Based Fallback' CHECK (mode IN ('LLM + Rules', 'Rule-Based Fallback')),
    current_task TEXT,
    tasks_completed INTEGER NOT NULL DEFAULT 0,
    last_run_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. AGENT LOGS
CREATE TABLE IF NOT EXISTS agent_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    correlation_id TEXT NOT NULL,
    agent_id TEXT NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
    target_agent_id TEXT,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'Info' CHECK (severity IN ('Info', 'Warning', 'Alert', 'Decision')),
    message TEXT NOT NULL,
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for operational queries
CREATE INDEX IF NOT EXISTS idx_inventory_supplier ON inventory(supplier_id);
CREATE INDEX IF NOT EXISTS idx_inventory_category ON inventory(category);
CREATE INDEX IF NOT EXISTS idx_orders_status ON relief_orders(status);
CREATE INDEX IF NOT EXISTS idx_alerts_severity ON emergency_alerts(severity, acknowledged);
CREATE INDEX IF NOT EXISTS idx_agent_logs_corr ON agent_logs(correlation_id, created_at DESC);
