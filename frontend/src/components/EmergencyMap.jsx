import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { APP_CONFIG } from '../configuration/config.js';

function makeMarkerIcon(color, label) {
  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `<div style="background:${color};color:#fff;border:2px solid #fff;border-radius:9999px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,0.35);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function EmergencyMap({
  affectedAreas = [],
  suppliers = [],
  vehicles = [],
  routes = [],
  orders = [],
  heightClass = 'h-96',
  selectedRouteId = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: APP_CONFIG.mapDefaultCenter,
      zoom: APP_CONFIG.mapDefaultZoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Affected Disaster Zones
    affectedAreas.forEach((area) => {
      const color = area.severity === 'Critical' ? '#DC2626' : area.severity === 'High' ? '#F97316' : '#D97706';
      L.circle([area.latitude, area.longitude], {
        radius: (area.radius_km || 5) * 1000,
        color,
        fillColor: color,
        fillOpacity: 0.16,
        weight: 2,
      })
        .bindPopup(
          `<div style="min-width:190px">
            <strong>${area.name}</strong><br/>
            <span style="color:${color};font-weight:600">${area.disaster_type} (${area.severity})</span><br/>
            Access: ${area.access_status}<br/>
            Pop. Affected: ${Number(area.affected_population || 0).toLocaleString()}<br/>
            <small><em>${area.is_demo_data ? 'DEMO DATA' : 'LIVE'}</em></small>
          </div>`
        )
        .addTo(group);
    });

    // 2. Routes
    routes.forEach((route) => {
      if (!Array.isArray(route.waypoints) || route.waypoints.length < 2) return;
      const status = route.verification_status;
      const color =
        status === 'Verified Clear'
          ? '#059669'
          : status === 'Officially Closed'
          ? '#DC2626'
          : '#D97706';
      const isSelected = selectedRouteId && route.id === selectedRouteId;

      L.polyline(route.waypoints, {
        color,
        weight: isSelected ? 6 : 4,
        opacity: isSelected ? 0.95 : 0.78,
        dashArray: status === 'Verified Clear' ? undefined : '8 6',
      })
        .bindPopup(
          `<div style="min-width:210px">
            <strong>${route.id}: ${route.origin_name} → ${route.destination_name}</strong><br/>
            Status: <strong style="color:${color}">${status}</strong><br/>
            Distance: ${route.distance_km} km (${route.estimated_minutes} min)<br/>
            Source: ${route.authority_source}<br/>
            <small>${route.restrictions || ''}</small>
          </div>`
        )
        .addTo(group);
    });

    // 3. Regional Suppliers / Warehouses
    suppliers.forEach((sup) => {
      L.marker([sup.latitude, sup.longitude], {
        icon: makeMarkerIcon('#0F172A', 'W'),
      })
        .bindPopup(
          `<div>
            <strong>${sup.name}</strong> (${sup.id})<br/>
            Status: ${sup.status}<br/>
            Region: ${sup.region}<br/>
            Contact: ${sup.contact_name} (${sup.contact_phone})
          </div>`
        )
        .addTo(group);
    });

    // 4. Delivery Destinations from Orders
    orders.forEach((ord) => {
      if (ord.destination_lat == null || ord.destination_lng == null) return;
      L.marker([ord.destination_lat, ord.destination_lng], {
        icon: makeMarkerIcon('#7C3AED', 'D'),
      })
        .bindPopup(
          `<div>
            <strong>Destination: ${ord.emergency_location}</strong><br/>
            Order: ${ord.id} (${ord.status})<br/>
            Priority: ${ord.priority}
          </div>`
        )
        .addTo(group);
    });

    // 5. Vehicles (clearly labeled simulated GPS in demo mode)
    vehicles.forEach((veh) => {
      const color =
        veh.status === 'Delayed'
          ? '#DC2626'
          : veh.status === 'In Transit'
          ? '#0284C7'
          : veh.status === 'Available'
          ? '#059669'
          : '#475569';
      L.marker([veh.current_lat, veh.current_lng], {
        icon: makeMarkerIcon(color, 'V'),
      })
        .bindPopup(
          `<div>
            <strong>${veh.callsign}</strong> (${veh.vehicle_type})<br/>
            Status: <strong>${veh.status}</strong><br/>
            Driver: ${veh.driver_name}<br/>
            Order: ${veh.assigned_order_id || 'Unassigned'}<br/>
            <small>GPS Source: <strong>${veh.gps_source}</strong></small>
          </div>`
        )
        .addTo(group);
    });
  }, [affectedAreas, suppliers, vehicles, routes, orders, selectedRouteId]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="bg-white/95 backdrop-blur border-t border-slate-200 px-3 py-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-navy-900 inline-block" /> Warehouse / Supplier (W)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-sky-600 inline-block" /> Vehicle GPS - Demo Simulated (V)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-purple-600 inline-block" /> Relief Destination (D)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-red-600/30 border border-red-600 inline-block" /> Affected Zone
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 bg-emerald-600 inline-block" /> Verified Clear
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 bg-amber-600 inline-block" /> Unverified Caution
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 bg-red-600 inline-block" /> Officially Closed
        </span>
      </div>
    </div>
  );
}
