import axios from 'axios';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3003';
const API_URL = `${API_BASE_URL.replace(/\/+$/, '')}/api`;
let token = '';
let assetId = '';
let employeeAId = '';
let employeeBId = '';

async function setup() {
  console.log('--- SETUP ---');
  // 1. Login as Admin
  const loginRes = await axios.post(`${API_URL}/auth/login`, {
    email: 'admin@company.com',
    password: 'Admin123!'
  });
  token = loginRes.data.data.accessToken;
  axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  console.log('Admin logged in.');

  // 2. Create a test asset
  const categoryRes = await axios.get(`${API_URL}/master-data/categories`);
  const brandRes = await axios.get(`${API_URL}/master-data/brands`);
  const locationRes = await axios.get(`${API_URL}/master-data/locations`);
  
  const createAssetRes = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_ASSET_' + Date.now(),
    assetTag: 'TAG_' + Date.now(),
    serialNumber: 'SN_' + Date.now(),
    status: 'AVAILABLE',
    categoryId: categoryRes.data.data[0].id,
    brandId: brandRes.data.data[0].id,
    locationId: locationRes.data.data[0].id,
  });
  assetId = createAssetRes.data.data.id;
  console.log('Test asset created:', assetId);

  // 3. Get employees
  const employeesRes = await axios.get(`${API_URL}/employees`);
  employeeAId = employeesRes.data.data[0].id;
  employeeBId = employeesRes.data.data[1].id;
  console.log('Employees found:', employeeAId, employeeBId);
}

async function testNormalAssignment() {
  console.log('\n--- TEST 1: NORMAL ASSIGNMENT ---');
  try {
    const res = await axios.post(`${API_URL}/assets/${assetId}/assign`, {
      employeeId: employeeAId,
      notes: 'Test 1'
    });
    console.log('Expected SUCCESS. Status:', res.status);
  } catch (error: any) {
    console.log('Unexpected ERROR:', error.response?.data);
  }
}

async function testAlreadyAssigned() {
  console.log('\n--- TEST 2: ALREADY ASSIGNED ---');
  try {
    const res = await axios.post(`${API_URL}/assets/${assetId}/assign`, {
      employeeId: employeeBId,
      notes: 'Test 2'
    });
    console.log('Unexpected SUCCESS:', res.data);
  } catch (error: any) {
    console.log('Expected ERROR (409 Conflict):', error.response?.status, error.response?.data?.error?.message);
  }
}

async function testInvalidStatus() {
  console.log('\n--- TEST 3: INVALID STATUS ---');
  try {
    // Force status to MAINTENANCE
    await axios.patch(`${API_URL}/assets/${assetId}/status`, { status: 'UNDER_MAINTENANCE' });
    
    // Now try to assign
    const res = await axios.post(`${API_URL}/assets/${assetId}/assign`, {
      employeeId: employeeAId,
      notes: 'Test 3'
    });
    console.log('Unexpected SUCCESS:', res.data);
  } catch (error: any) {
    console.log('Expected ERROR (409 Conflict):', error.response?.status, error.response?.data?.error?.message);
  }
}

async function testConcurrency() {
  console.log('\n--- TEST 4: CONCURRENCY ---');
  
  // First complete maintenance so it's AVAILABLE again
  await axios.patch(`${API_URL}/assets/${assetId}/status`, { status: 'AVAILABLE' });
  // Also need to clear assignedToId in database to be truly available, but my test script patch /status might not clear it. Let's just create a new asset for test 4.
  const categoryRes = await axios.get(`${API_URL}/master-data/categories`);
  const brandRes = await axios.get(`${API_URL}/master-data/brands`);
  const locationRes = await axios.get(`${API_URL}/master-data/locations`);
  
  const createAssetRes = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_ASSET_CONCURRENCY_' + Date.now(),
    assetTag: 'TAG_CONC_' + Date.now(),
    serialNumber: 'SN_CONC_' + Date.now(),
    status: 'AVAILABLE',
    categoryId: categoryRes.data.data[0].id,
    brandId: brandRes.data.data[0].id,
    locationId: locationRes.data.data[0].id,
  });
  const newAssetId = createAssetRes.data.data.id;
  console.log('New Asset created for concurrency test:', newAssetId);

  // Fire two assignments at the exact same time
  const reqA = axios.post(`${API_URL}/assets/${newAssetId}/assign`, {
    employeeId: employeeAId,
    notes: 'Concurrency A'
  });
  
  const reqB = axios.post(`${API_URL}/assets/${newAssetId}/assign`, {
    employeeId: employeeBId,
    notes: 'Concurrency B'
  });

  const [resA, resB] = await Promise.allSettled([reqA, reqB]);

  if (resA.status === 'fulfilled') {
    console.log('Request A: SUCCESS (Assigned to Employee A)');
  } else {
    console.log('Request A: FAILED', resA.reason.response?.status, resA.reason.response?.data?.error?.message);
  }

  if (resB.status === 'fulfilled') {
    console.log('Request B: SUCCESS (Assigned to Employee B)');
  } else {
    console.log('Request B: FAILED', resB.reason.response?.status, resB.reason.response?.data?.error?.message);
  }
}

async function runTests() {
  try {
    await setup();
    await testNormalAssignment();
    await testAlreadyAssigned();
    await testInvalidStatus();
    await testConcurrency();
  } catch (e: any) {
    console.error('Fatal Test Error:', e.message);
  }
}

runTests();
