// Built-in place list for setup and listings: real city-centre coordinates (rounded to 4 decimals).
// Mozambique is listed in more detail because the demo school and demo donors are around Maputo.
export const CITIES = [
  { label: 'Maputo, Mozambique', region: 'Mozambique', lat: -25.9692, lng: 32.5732 },
  { label: 'Matola, Mozambique', region: 'Mozambique', lat: -25.9622, lng: 32.4589 },
  { label: 'Beira, Mozambique', region: 'Mozambique', lat: -19.8436, lng: 34.8389 },
  { label: 'Nampula, Mozambique', region: 'Mozambique', lat: -15.1165, lng: 39.2666 },
  { label: 'Xai-Xai, Mozambique', region: 'Mozambique', lat: -25.0519, lng: 33.6442 },
  { label: 'Bamako, Mali', region: 'Africa', lat: 12.6392, lng: -8.0029 },
  { label: 'Nairobi, Kenya', region: 'Africa', lat: -1.2921, lng: 36.8219 },
  { label: 'Kampala, Uganda', region: 'Africa', lat: 0.3476, lng: 32.5825 },
  { label: 'Dar es Salaam, Tanzania', region: 'Africa', lat: -6.7924, lng: 39.2083 },
  { label: 'Lusaka, Zambia', region: 'Africa', lat: -15.3875, lng: 28.3228 },
  { label: 'Lilongwe, Malawi', region: 'Africa', lat: -13.9626, lng: 33.7741 },
  { label: 'Johannesburg, South Africa', region: 'Africa', lat: -26.2041, lng: 28.0473 },
  { label: 'Lagos, Nigeria', region: 'Africa', lat: 6.5244, lng: 3.3792 },
  { label: 'Accra, Ghana', region: 'Africa', lat: 5.6037, lng: -0.187 },
  { label: 'Addis Ababa, Ethiopia', region: 'Africa', lat: 9.03, lng: 38.74 },
  { label: 'Kinshasa, DR Congo', region: 'Africa', lat: -4.4419, lng: 15.2663 },
  { label: 'Dhaka, Bangladesh', region: 'Asia', lat: 23.8103, lng: 90.4125 },
  { label: 'Delhi, India', region: 'Asia', lat: 28.6139, lng: 77.209 },
  { label: 'Karachi, Pakistan', region: 'Asia', lat: 24.8607, lng: 67.0011 },
  { label: 'Manila, Philippines', region: 'Asia', lat: 14.5995, lng: 120.9842 },
  { label: 'São Paulo, Brazil', region: 'Americas', lat: -23.5505, lng: -46.6333 },
  { label: 'Lima, Peru', region: 'Americas', lat: -12.0464, lng: -77.0428 },
  { label: 'Mexico City, Mexico', region: 'Americas', lat: 19.4326, lng: -99.1332 },
  { label: 'New York, United States', region: 'Americas', lat: 40.7128, lng: -74.006 },
  { label: 'Chicago, United States', region: 'Americas', lat: 41.8781, lng: -87.6298 },
  { label: 'Indianapolis, United States', region: 'Americas', lat: 39.7684, lng: -86.1581 },
  { label: 'West Lafayette, United States', region: 'Americas', lat: 40.4259, lng: -86.9081 },
  { label: 'London, United Kingdom', region: 'Europe', lat: 51.5072, lng: -0.1276 },
]

// The demo school's home (used by demo mode and the seed script).
export const DEMO_HOME = CITIES[0]
