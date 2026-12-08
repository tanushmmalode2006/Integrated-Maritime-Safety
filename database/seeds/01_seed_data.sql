-- Phase 2: Seed Data for Realistic Coastal Karnataka Maritime Sector
-- Integrated Safety & Fishing Advisory System
-- NIE Mysuru Dept. of ECE

-- Initial Users (Passwords hashed for: admin123, operator123, owner123)
-- Using standard bcrypt hash: $2a$10$7ZkQeB6B/24y01zK42Vz3eYh626bN... or demo token
INSERT INTO users (id, username, password_hash, role, full_name, email, phone) VALUES
('a0000000-0000-0000-0000-000000000001', 'admin', '$2a$10$wTqS82e4f0r7yR6Z5U1k3uL2x8aVvE/Vv0.wUjX5oG6p9pPq1v8yK', 'ADMIN', 'NIE System Administrator', 'admin@maritime-nie.ac.in', '+91-821-2480475'),
('a0000000-0000-0000-0000-000000000002', 'operator_mangalore', '$2a$10$wTqS82e4f0r7yR6Z5U1k3uL2x8aVvE/Vv0.wUjX5oG6p9pPq1v8yK', 'OPERATOR', 'Dhakka Port Operations Officer', 'dhakka.ops@maritime-nie.ac.in', '+91-824-2421234'),
('a0000000-0000-0000-0000-000000000003', 'owner_sagar', '$2a$10$wTqS82e4f0r7yR6Z5U1k3uL2x8aVvE/Vv0.wUjX5oG6p9pPq1v8yK', 'BOAT_OWNER', 'Sanjeeva Mendon', 'sagar.fishing@example.com', '+91-9845012345')
ON CONFLICT (username) DO NOTHING;

-- Initial Registered Boats (Operating out of Dhakka Port Mangalore)
INSERT INTO boats (boat_id, name, registration_number, category, owner_name, owner_phone, length_meters, crew_capacity, base_port, device_id) VALUES
('BOAT_001', 'Sagar Kanya', 'IND-KA-01-MM-1024', 'TRADITIONAL_MOTORIZED', 'Sanjeeva Mendon', '+91-9845012345', 11.5, 6, 'Dhakka Fishing Port, Mangalore', 'DEV_ESP32_001'),
('BOAT_002', 'Matsya Ganga', 'IND-KA-01-MM-2048', 'FIBER_BOAT', 'Venkatesh Karkera', '+91-9845123456', 9.8, 5, 'Dhakka Fishing Port, Mangalore', 'DEV_ESP32_002'),
('BOAT_003', 'Vikramaditya', 'IND-KA-01-MM-3096', 'MECHANIZED_TRAWLER', 'Anand Suvarna', '+91-9845234567', 18.2, 11, 'Old Port, Mangalore', 'DEV_ESP32_003'),
('BOAT_004', 'Samudra Ratna', 'IND-KA-02-ML-4120', 'GILLNETTER', 'Girish Kharvi', '+91-9845345678', 12.0, 6, 'Malpe Port, Udupi', 'DEV_ESP32_004'),
('BOAT_005', 'Karavali Pragati', 'IND-KA-01-MM-5500', 'TRADITIONAL_MOTORIZED', 'Ramesh Kotian', '+91-9845456789', 10.2, 5, 'Dhakka Fishing Port, Mangalore', 'DEV_ESP32_005')
ON CONFLICT (boat_id) DO NOTHING;

-- Initial Boat Devices
INSERT INTO boat_devices (device_id, boat_id, hardware_version, esp32_mac, modem_imei, fw_version, is_active) VALUES
('DEV_ESP32_001', 'BOAT_001', 'ESP32_V1_A7670C_SX1262', '24:6F:28:B4:7C:10', '867543051234567', 'v1.0.0', true),
('DEV_ESP32_002', 'BOAT_002', 'ESP32_V1_A7670C_SX1262', '24:6F:28:B4:7C:20', '867543051234568', 'v1.0.0', true),
('DEV_ESP32_003', 'BOAT_003', 'ESP32_V1_A7670C_SX1262', '24:6F:28:B4:7C:30', '867543051234569', 'v1.0.0', true),
('DEV_ESP32_004', 'BOAT_004', 'ESP32_V1_A7670C_SX1262', '24:6F:28:B4:7C:40', '867543051234570', 'v1.0.0', true),
('DEV_ESP32_005', 'BOAT_005', 'ESP32_V1_A7670C_SX1262', '24:6F:28:B4:7C:50', '867543051234571', 'v1.0.0', true)
ON CONFLICT (device_id) DO NOTHING;

-- Synthetic Test Maritime Boundary Polygons (Arabian Sea off Karnataka Coast)
-- 1. Safe Coastal Fishing Zone (nearshore to ~20 nautical miles offshore)
INSERT INTO boundaries (boundary_code, name, description, region, zone_type, coordinates_json, warning_buffer_meters) VALUES
('ZONE_SAFE_MANGALORE', 'South Karnataka Permitted Fishing Zone', 'Authorized operational fishing zone for small and mechanized craft operating from Mangalore', 'Mangalore Sector', 'SAFE_FISHING_ZONE',
'[[74.75, 12.75], [74.50, 12.75], [74.45, 13.15], [74.70, 13.15], [74.83, 12.85], [74.75, 12.75]]'::jsonb, 1000.0),

('ZONE_WARN_BUFFER', 'Offshore Warning Buffer Corridor', '1000m warning corridor preceding synthetic boundary zone', 'Mangalore Sector', 'WARNING_BUFFER_ZONE',
'[[74.50, 12.70], [74.35, 12.70], [74.30, 13.20], [74.45, 13.20], [74.50, 12.70]]'::jsonb, 500.0),

('ZONE_CRITICAL_SYNTHETIC_BORDER', 'Synthetic Test Maritime Exclusion Boundary', 'Clearly marked synthetic boundary simulating a national/international maritime boundary line for testing local alert triggering', 'Arabian Sea Test Grid', 'SYNTHETIC_TEST_BOUNDARY',
'[[74.35, 12.60], [74.00, 12.60], [73.95, 13.30], [74.30, 13.30], [74.35, 12.60]]'::jsonb, 1500.0)
ON CONFLICT (boundary_code) DO NOTHING;

-- Sample Potential Fishing Zone (PFZ) Advisories (Simulated INCOIS Feed based on Chlorophyll-a / SST Fronts)
INSERT INTO pfz_advisories (advisory_id, source, sector, publication_date, valid_until, category, depth_contour_range_m, bearing_from_port_deg, distance_from_port_km, coordinates_json, data_freshness_hrs) VALUES
('PFZ_KA_20261124_01', 'INCOIS_SIMULATED_FEED', 'Mangalore Offshore (WNW)', NOW() - INTERVAL '4 hours', NOW() + INTERVAL '20 hours', 'CHLOROPHYLL_SST_FRONT', '35m - 50m', 290.0, 28.5,
'[[74.60, 12.95], [74.68, 12.98], [74.70, 12.92], [74.62, 12.88], [74.60, 12.95]]'::jsonb, 4.0),

('PFZ_KA_20261124_02', 'INCOIS_SIMULATED_FEED', 'Malpe Sector Offshore', NOW() - INTERVAL '6 hours', NOW() + INTERVAL '18 hours', 'THERMAL_CONVERGENCE_ZONE', '40m - 65m', 315.0, 42.0,
'[[74.48, 13.12], [74.55, 13.16], [74.58, 13.08], [74.50, 13.05], [74.48, 13.12]]'::jsonb, 6.0)
ON CONFLICT (advisory_id) DO NOTHING;

-- Sample Marine Weather Advisory
INSERT INTO weather_forecasts (forecast_id, region, source, severity, wind_speed_knots, wind_direction_deg, wave_height_m, sea_condition, advisory_text, published_at, valid_from, valid_until) VALUES
('WX_20261124_01', 'South Karnataka Coast', 'IMD_INCOIS_SIMULATED', 'MODERATE', 16.5, 240.0, 1.8, 'Moderate Chop', 'Squally wind speed reaching 16-20 knots gusting to 25 knots likely along Karnataka coast. Fishermen advised to exercise caution in deep waters.', NOW() - INTERVAL '2 hours', NOW(), NOW() + INTERVAL '24 hours')
ON CONFLICT (forecast_id) DO NOTHING;

-- Initial Position Seeds (representing vessels at sea near Mangalore)
INSERT INTO positions (boat_id, latitude, longitude, speed_knots, heading_deg, gps_valid, battery_pct, comm_mode, boundary_status, recorded_at) VALUES
('BOAT_001', 12.895000, 74.685000, 5.2, 285.0, true, 84.5, 'CELLULAR_MQTT', 'SAFE', NOW() - INTERVAL '30 seconds'),
('BOAT_002', 12.942000, 74.620000, 4.8, 305.0, true, 78.0, 'CELLULAR_MQTT', 'SAFE', NOW() - INTERVAL '45 seconds'),
('BOAT_003', 13.021000, 74.485000, 7.1, 270.0, true, 92.0, 'CELLULAR_MQTT', 'APPROACHING_YELLOW', NOW() - INTERVAL '20 seconds'),
('BOAT_004', 13.185000, 74.520000, 3.4, 210.0, true, 65.0, 'CELLULAR_MQTT', 'SAFE', NOW() - INTERVAL '120 seconds'),
('BOAT_005', 12.852000, 74.821000, 0.0, 0.0, true, 99.0, 'CELLULAR_MQTT', 'SAFE', NOW() - INTERVAL '15 seconds');
