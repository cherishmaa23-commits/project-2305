import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './services/AuthContext.jsx';
import { WebSocketProvider } from './services/WebSocketContext.jsx';
import { Layout } from './components/Layout.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { WeatherPage } from './pages/WeatherPage.jsx';
import { DisastersPage } from './pages/DisastersPage.jsx';
import { InventoryPage } from './pages/InventoryPage.jsx';
import { SuppliersPage } from './pages/SuppliersPage.jsx';
import { VehiclesPage } from './pages/VehiclesPage.jsx';
import { RoutesPage } from './pages/RoutesPage.jsx';
import { OrdersPage } from './pages/OrdersPage.jsx';
import { AgentsPage } from './pages/AgentsPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <WebSocketProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/weather" element={<WeatherPage />} />
              <Route path="/disasters" element={<DisastersPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/suppliers" element={<SuppliersPage />} />
              <Route path="/vehicles" element={<VehiclesPage />} />
              <Route path="/routes" element={<RoutesPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/agents" element={<AgentsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </WebSocketProvider>
    </AuthProvider>
  );
}
