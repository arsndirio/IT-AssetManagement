import axios from 'axios';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3003';
const API_URL = `${API_BASE_URL.replace(/\/+$/, '')}/api`;
let token = '';
let assetIdForDelete = '';
let assetIdForReturn = '';
let assetIdForMaintenance = '';

async function setup() {
  console.log('--- SETUP ---');
  const loginRes = await axios.post(`${API_URL}/auth/login`, {
    email: 'admin@company.com',
    password: 'Admin123!'
  });
  token = loginRes.data.data.accessToken;
  axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

  const categoryRes = await axios.get(`${API_URL}/master-data/categories`);
  const brandRes = await axios.get(`${API_URL}/master-data/brands`);
  const locationRes = await axios.get(`${API_URL}/master-data/locations`);
  const cat = categoryRes.data.data[0].id;
  const brand = brandRes.data.data[0].id;
  const loc = locationRes.data.data[0].id;

  // Asset for Delete
  const res1 = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_DEL', assetTag: 'TAG_DEL', serialNumber: 'SN_DEL', status: 'AVAILABLE', categoryId: cat, brandId: brand, locationId: loc
  });
  assetIdForDelete = res1.data.data.id;
  await axios.patch(`${API_URL}/assets/${assetIdForDelete}/status`, { status: 'ASSIGNED' });

  // Asset for Return
  const res2 = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_RET', assetTag: 'TAG_RET', serialNumber: 'SN_RET', status: 'AVAILABLE', categoryId: cat, brandId: brand, locationId: loc
  });
  assetIdForReturn = res2.data.data.id;
  await axios.patch(`${API_URL}/assets/${assetIdForReturn}/status`, { status: 'ASSIGNED' });

  // Asset for Maintenance
  const res3 = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_MNT', assetTag: 'TAG_MNT', serialNumber: 'SN_MNT', status: 'AVAILABLE', categoryId: cat, brandId: brand, locationId: loc
  });
  assetIdForMaintenance = res3.data.data.id;
  await axios.patch(`${API_URL}/assets/${assetIdForMaintenance}/status`, { status: 'RETIRED' });
}

async function testDeleteAssigned() {
  console.log('\n--- TEST 1: DELETE PROTECTION (ASSIGNED) ---');
  try {
    const res = await axios.delete(`${API_URL}/assets/${assetIdForDelete}`);
    console.log('Unexpected SUCCESS:', res.data);
  } catch (error: any) {
    console.log(`Expected ERROR: ${error.response?.status} - ${error.response?.data?.error?.message}`);
  }
}

async function testReturnConcurrency() {
  console.log('\n--- TEST 2: RETURN CONCURRENCY ---');
  const reqA = axios.post(`${API_URL}/assets/${assetIdForReturn}/return`, { notes: 'Return A' });
  const reqB = axios.post(`${API_URL}/assets/${assetIdForReturn}/return`, { notes: 'Return B' });

  const [resA, resB] = await Promise.allSettled([reqA, reqB]);

  if (resA.status === 'fulfilled') console.log('Request A: SUCCESS (200)');
  else console.log(`Request A: FAILED (${resA.reason.response?.status}) - ${resA.reason.response?.data?.error?.message}`);

  if (resB.status === 'fulfilled') console.log('Request B: SUCCESS (200)');
  else console.log(`Request B: FAILED (${resB.reason.response?.status}) - ${resB.reason.response?.data?.error?.message}`);
}

async function testInvalidMaintenance() {
  console.log('\n--- TEST 3: INVALID MAINTENANCE (RETIRED) ---');
  try {
    const res = await axios.post(`${API_URL}/assets/${assetIdForMaintenance}/maintenance/start`, {
      startDate: new Date().toISOString(),
      notes: 'Testing on RETIRED'
    });
    console.log('Unexpected SUCCESS:', res.data);
  } catch (error: any) {
    console.log(`Expected ERROR: ${error.response?.status} - ${error.response?.data?.error?.message}`);
  }
}

async function runTests() {
  await setup();
  await testDeleteAssigned();
  await testReturnConcurrency();
  await testInvalidMaintenance();
}

runTests().catch(e => console.error('Script Error:', e));
