// Fallback sample data, shown only when the backend API is unreachable.
// Mirrors the shapes returned by /api/assets and /api/stats.

export const STATUSES = [
  { key: 'Sanctioned', color: '#2a78d6' },
  { key: 'Under Construction', color: '#eda100' },
  { key: 'Completed', color: '#008300' }
];

export const CATEGORIES = ['Road', 'Bridge', 'Culvert', 'Flyover'];
export const SCHEMES = ['RCD State Plan', 'PMGSY', 'REO', 'DMFT', '15th Finance Commission'];
export const BLOCKS = ['Pakur', 'Hiranpur', 'Littipara', 'Amrapara', 'Maheshpur', 'Pakuria'];

export const sampleAssets = [
  { id: 1, name: 'Pakur–Hiranpur Road Widening', category: 'Road', scheme: 'RCD State Plan', block: 'Pakur', lengthKm: 14.2, costLakh: 2450, contractor: 'M/s Santhal Infra Pvt Ltd', status: 'Under Construction', progress: 68, path: [[24.633, 87.849], [24.622, 87.812], [24.607, 87.762]], sanctionedOn: '2025-11-10', completedOn: null },
  { id: 2, name: 'Pakur Bypass Flyover', category: 'Flyover', scheme: 'RCD State Plan', block: 'Pakur', lengthKm: 1.8, costLakh: 5600, contractor: '', status: 'Sanctioned', progress: 0, path: [[24.641, 87.860], [24.652, 87.842]], sanctionedOn: '2026-03-02', completedOn: null },
  { id: 3, name: 'Sitapahari–Kalidaspur Rural Road', category: 'Road', scheme: 'PMGSY', block: 'Pakur', lengthKm: 6.5, costLakh: 480, contractor: 'M/s Rajmahal Constructions', status: 'Completed', progress: 100, path: [[24.655, 87.835], [24.676, 87.815]], sanctionedOn: '2025-08-18', completedOn: '2026-05-20' },
  { id: 4, name: 'Bakshpur Culvert on Torai Nala', category: 'Culvert', scheme: 'REO', block: 'Pakur', lengthKm: 0.1, costLakh: 38, contractor: 'M/s Bansloi Builders', status: 'Completed', progress: 100, path: [[24.615, 87.868]], sanctionedOn: '2025-10-05', completedOn: '2026-02-11' },
  { id: 5, name: 'Hiranpur–Bara Kanali Link Road', category: 'Road', scheme: 'PMGSY', block: 'Hiranpur', lengthKm: 8.4, costLakh: 610, contractor: 'M/s Rajmahal Constructions', status: 'Under Construction', progress: 45, path: [[24.605, 87.760], [24.612, 87.748], [24.618, 87.741]], sanctionedOn: '2025-12-01', completedOn: null },
  { id: 6, name: 'Brahmani River Bridge, Hiranpur', category: 'Bridge', scheme: 'RCD State Plan', block: 'Hiranpur', lengthKm: 0.4, costLakh: 1250, contractor: 'M/s Santhal Infra Pvt Ltd', status: 'Under Construction', progress: 52, path: [[24.596, 87.752]], sanctionedOn: '2025-09-22', completedOn: null },
  { id: 7, name: 'Littipara–Karmatanr Road Upgradation', category: 'Road', scheme: 'PMGSY', block: 'Littipara', lengthKm: 9.8, costLakh: 720, contractor: 'M/s Damin Roadways', status: 'Completed', progress: 100, path: [[24.518, 87.627], [24.526, 87.618], [24.531, 87.612]], sanctionedOn: '2025-06-14', completedOn: '2026-04-08' },
  { id: 8, name: 'Dhanghara Ghat Culvert', category: 'Culvert', scheme: 'REO', block: 'Littipara', lengthKm: 0.1, costLakh: 42, contractor: 'M/s Bansloi Builders', status: 'Under Construction', progress: 80, path: [[24.507, 87.638]], sanctionedOn: '2026-01-19', completedOn: null },
  { id: 9, name: 'Littipara–Amrapara Road', category: 'Road', scheme: 'DMFT', block: 'Littipara', lengthKm: 11.6, costLakh: 980, contractor: '', status: 'Sanctioned', progress: 0, path: [[24.516, 87.625], [24.470, 87.600], [24.430, 87.578]], sanctionedOn: '2026-04-27', completedOn: null },
  { id: 10, name: 'Pachuwara Coal Road Strengthening', category: 'Road', scheme: 'DMFT', block: 'Amrapara', lengthKm: 7.2, costLakh: 1450, contractor: 'M/s Damin Roadways', status: 'Under Construction', progress: 30, path: [[24.428, 87.575], [24.417, 87.588]], sanctionedOn: '2026-02-09', completedOn: null },
  { id: 11, name: 'Amrapara Chowk–Bazar Path', category: 'Road', scheme: '15th Finance Commission', block: 'Amrapara', lengthKm: 1.4, costLakh: 95, contractor: 'GP Amrapara', status: 'Completed', progress: 100, path: [[24.427, 87.573], [24.433, 87.569]], sanctionedOn: '2025-09-03', completedOn: '2026-01-28' },
  { id: 12, name: 'Maheshpur–Pakur Road Recarpeting', category: 'Road', scheme: 'RCD State Plan', block: 'Maheshpur', lengthKm: 16.5, costLakh: 1980, contractor: 'M/s Santhal Infra Pvt Ltd', status: 'Under Construction', progress: 74, path: [[24.449, 87.790], [24.520, 87.815], [24.600, 87.835], [24.633, 87.849]], sanctionedOn: '2025-10-30', completedOn: null },
  { id: 13, name: 'Bansloi River Bridge, Maheshpur', category: 'Bridge', scheme: 'RCD State Plan', block: 'Maheshpur', lengthKm: 0.6, costLakh: 2200, contractor: '', status: 'Sanctioned', progress: 0, path: [[24.442, 87.796]], sanctionedOn: '2026-05-12', completedOn: null },
  { id: 14, name: 'Dumaria Panchayat Road', category: 'Road', scheme: '15th Finance Commission', block: 'Maheshpur', lengthKm: 2.3, costLakh: 160, contractor: 'GP Dumaria', status: 'Completed', progress: 100, path: [[24.459, 87.776], [24.465, 87.769]], sanctionedOn: '2025-07-21', completedOn: '2025-12-15' },
  { id: 15, name: 'Pakuria–Maheshpur Link Road', category: 'Road', scheme: 'PMGSY', block: 'Pakuria', lengthKm: 10.2, costLakh: 760, contractor: 'M/s Rajmahal Constructions', status: 'Under Construction', progress: 58, path: [[24.325, 87.716], [24.380, 87.750], [24.443, 87.789]], sanctionedOn: '2025-11-25', completedOn: null },
  { id: 16, name: 'Sitpahari Village Road', category: 'Road', scheme: 'REO', block: 'Pakuria', lengthKm: 3.6, costLakh: 240, contractor: 'M/s Damin Roadways', status: 'Completed', progress: 100, path: [[24.335, 87.704], [24.344, 87.698]], sanctionedOn: '2025-08-02', completedOn: '2026-03-19' },
  { id: 17, name: 'Pakuria Nala Culvert', category: 'Culvert', scheme: 'REO', block: 'Pakuria', lengthKm: 0.1, costLakh: 35, contractor: '', status: 'Sanctioned', progress: 0, path: [[24.318, 87.725]], sanctionedOn: '2026-06-08', completedOn: null },
  { id: 18, name: 'Torai River Bridge, Pakuria', category: 'Bridge', scheme: 'DMFT', block: 'Pakuria', lengthKm: 0.3, costLakh: 980, contractor: 'M/s Bansloi Builders', status: 'Completed', progress: 100, path: [[24.312, 87.731]], sanctionedOn: '2025-05-16', completedOn: '2026-06-02' }
];

export const sampleStats = {
  directiveDate: '15 July 2026',
  directive: 'Geo-tag every road, bridge, culvert and flyover',
  blocks: 6,
  panchayats: 128,
  projects: 18,
  km: 95.1,
  completedKm: 24,
  completed: 7,
  underConstruction: 7,
  sanctioned: 4,
  costCr: 200.7,
  byBlock: [
    { block: 'Pakur', projects: 4, km: 22.6, completed: 2, completedKm: 6.6 },
    { block: 'Littipara', projects: 3, km: 21.5, completed: 1, completedKm: 9.8 },
    { block: 'Maheshpur', projects: 3, km: 19.4, completed: 1, completedKm: 2.3 },
    { block: 'Pakuria', projects: 4, km: 14.2, completed: 2, completedKm: 3.9 },
    { block: 'Hiranpur', projects: 2, km: 8.8, completed: 0, completedKm: 0 },
    { block: 'Amrapara', projects: 2, km: 8.6, completed: 1, completedKm: 1.4 }
  ]
};
