export const APP_CONFIG = {
  apiBaseUrl: import.meta.env.VITE_API_URL || '/api',
  wsUrl:
    import.meta.env.VITE_WS_URL ||
    `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`,
  mapDefaultCenter: [37.62, -122.12],
  mapDefaultZoom: 9,
};

export const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: 'LayoutDashboard', section: 'Command' },
  { path: '/weather', label: 'Live Weather Monitoring', icon: 'CloudRain', section: 'Situational Awareness' },
  { path: '/disasters', label: 'Disaster & Affected Areas', icon: 'AlertTriangle', section: 'Situational Awareness' },
  { path: '/inventory', label: 'Supply & Inventory', icon: 'Package', section: 'Supply Chain' },
  { path: '/suppliers', label: 'Regional Suppliers', icon: 'Warehouse', section: 'Supply Chain' },
  { path: '/vehicles', label: 'Vehicle Tracking', icon: 'Truck', section: 'Logistics & Routing' },
  { path: '/routes', label: 'Route Optimization', icon: 'Route', section: 'Logistics & Routing' },
  { path: '/orders', label: 'Relief Orders', icon: 'ClipboardCheck', section: 'Operations' },
  { path: '/agents', label: 'AI Agents Monitoring', icon: 'Bot', section: 'Intelligence' },
  { path: '/reports', label: 'Reports & Analytics', icon: 'BarChart3', section: 'Intelligence' },
  { path: '/settings', label: 'Settings', icon: 'Settings', section: 'System' },
];
