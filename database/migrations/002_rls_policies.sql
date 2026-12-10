-- Migration 002: Row Level Security (RLS) policies for Supabase PostgreSQL

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE affected_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_information ENABLE ROW LEVEL SECURITY;
ALTER TABLE relief_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE relief_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_logs ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS automatically.
-- Authenticated responders can read operational tables:
CREATE POLICY "Authenticated read suppliers" ON suppliers FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read inventory" ON inventory FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read vehicles" ON vehicles FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read affected_areas" ON affected_areas FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read emergency_alerts" ON emergency_alerts FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read route_information" ON route_information FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read relief_requests" ON relief_requests FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read relief_orders" ON relief_orders FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read deliveries" ON deliveries FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read ai_agents" ON ai_agents FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated read agent_logs" ON agent_logs FOR SELECT TO authenticated USING (TRUE);

-- Admin & Coordinator write permissions (via JWT role claim):
CREATE POLICY "Admin coordinator write orders" ON relief_orders
    FOR ALL TO authenticated
    USING ((auth.jwt() ->> 'role') IN ('admin', 'coordinator', 'service_role'))
    WITH CHECK ((auth.jwt() ->> 'role') IN ('admin', 'coordinator', 'service_role'));

CREATE POLICY "Admin manage suppliers" ON suppliers
    FOR ALL TO authenticated
    USING ((auth.jwt() ->> 'role') IN ('admin', 'coordinator', 'service_role'))
    WITH CHECK ((auth.jwt() ->> 'role') IN ('admin', 'coordinator', 'service_role'));

CREATE POLICY "Admin manage inventory" ON inventory
    FOR ALL TO authenticated
    USING ((auth.jwt() ->> 'role') IN ('admin', 'coordinator', 'service_role'))
    WITH CHECK ((auth.jwt() ->> 'role') IN ('admin', 'coordinator', 'service_role'));
