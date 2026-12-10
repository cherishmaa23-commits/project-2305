-- Demonstration seed data for AEGIS-GRID Emergency Response Platform
-- Note: All records are clearly flagged is_demo_data = TRUE / SIMULATED_DEMO.

INSERT INTO suppliers (id, name, region, address, latitude, longitude, contact_name, contact_phone, contact_email, status, is_demo_data)
VALUES
    ('SUP-101', 'Central Bay Relief Depot', 'Bay Metro North', '450 Harbor Logistics Pkwy, Oakland, CA', 37.7955, -122.2792, 'Elena Vance', '+1-555-0142', 'dispatch@centralbayrelief.demo', 'Active', TRUE),
    ('SUP-102', 'Pacific Medical & Cold Chain Hub', 'Peninsula Corridor', '1280 Airport Blvd, South San Francisco, CA', 37.6547, -122.4077, 'Dr. Marcus Chen', '+1-555-0188', 'ops@pacificmedhub.demo', 'Active', TRUE),
    ('SUP-103', 'Valley Agri-Food & Water Reserve', 'East Valley', '890 Logistics Way, Livermore, CA', 37.6819, -121.7680, 'Priya Nair', '+1-555-0164', 'supply@valleyreserve.demo', 'Active', TRUE),
    ('SUP-104', 'Sierra Emergency Shelter Warehouse', 'North Ridge', '210 Foothill Blvd, Walnut Creek, CA', 37.9101, -122.0652, 'David Ortiz', '+1-555-0199', 'warehouse@sierrashelter.demo', 'Limited', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO ai_agents (id, name, role, status, mode, current_task, tasks_completed)
VALUES
    ('weather-agent', 'Weather Monitoring Agent', 'Monitors meteorological feeds, rainfall, wind & storm risk', 'Active', 'Rule-Based Fallback', 'Scanning regional precipitation & cyclone advisories', 14),
    ('inventory-agent', 'Inventory Management Agent', 'Tracks supplier stock, detects shortages & matches relief demand', 'Active', 'Rule-Based Fallback', 'Auditing regional drinking water & medical stock thresholds', 21),
    ('vehicle-agent', 'Vehicle Tracking Agent', 'Monitors fleet GPS telemetry, availability & transit delays', 'Active', 'Rule-Based Fallback', 'Tracking 6 emergency fleet units across active corridors', 32),
    ('route-agent', 'Route Optimization Agent', 'Evaluates road closures, disaster zones & proposes safe detours', 'Active', 'Rule-Based Fallback', 'Verifying bridge & highway access notices against authoritative feeds', 11),
    ('delivery-agent', 'Delivery Coordination Agent', 'Orchestrates multi-agent relief orders & awaits human dispatch sign-off', 'Active', 'Rule-Based Fallback', 'Coordinating priority water & trauma kit dispatch queue', 18)
ON CONFLICT (id) DO NOTHING;
