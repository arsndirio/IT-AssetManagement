import axios from 'axios';
import { PrismaClient } from '@prisma/client';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3003';
const API_URL = `${API_BASE_URL.replace(/\/+$/, '')}/api`;
const prisma = new PrismaClient();

let token = '';
let assetIdForTransfer = '';
let assetIdAvailable = '';
let assetIdMaintenance = '';
let empAId = '';
let empBId = '';
let actorId = '';

async function setup() {
  console.log('--- SETUP ---');
  const loginRes = await axios.post(`${API_URL}/auth/login`, {
    email: 'admin@company.com',
    password: 'Admin123!'
  });
  token = loginRes.data.data.accessToken;
  axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  
  const actorUser = await prisma.user.findUnique({ where: { email: 'admin@company.com' }});
  actorId = actorUser!.id;

  const categoryRes = await axios.get(`${API_URL}/master-data/categories`);
  const brandRes = await axios.get(`${API_URL}/master-data/brands`);
  const locationRes = await axios.get(`${API_URL}/master-data/locations`);
  const cat = categoryRes.data.data[0].id;
  const brand = brandRes.data.data[0].id;
  const loc = locationRes.data.data[0].id;

  const empRes = await axios.get(`${API_URL}/employees`);
  empAId = empRes.data.data[0].id;
  empBId = empRes.data.data[1].id;

  // Asset for Transfer
  const res1 = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_TRF', assetTag: 'TAG_TRF', serialNumber: 'SN_TRF', status: 'AVAILABLE', categoryId: cat, brandId: brand, locationId: loc
  });
  assetIdForTransfer = res1.data.data.id;
  await axios.post(`${API_URL}/assets/${assetIdForTransfer}/assign`, { employeeId: empAId, notes: 'Initial assign' });

  // Asset AVAILABLE
  const res2 = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_AVL', assetTag: 'TAG_AVL', serialNumber: 'SN_AVL', status: 'AVAILABLE', categoryId: cat, brandId: brand, locationId: loc
  });
  assetIdAvailable = res2.data.data.id;

  // Asset MAINTENANCE
  const res3 = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_MNT2', assetTag: 'TAG_MNT2', serialNumber: 'SN_MNT2', status: 'AVAILABLE', categoryId: cat, brandId: brand, locationId: loc
  });
  assetIdMaintenance = res3.data.data.id;
  await axios.patch(`${API_URL}/assets/${assetIdMaintenance}/status`, { status: 'UNDER_MAINTENANCE' });
}

async function testNormalTransfer() {
  console.log('\n--- TEST 1: NORMAL TRANSFER ---');
  try {
    const res = await axios.post(`${API_URL}/assets/${assetIdForTransfer}/transfer`, {
      newEmployeeId: empBId,
      reason: 'Pindah meja'
    });
    console.log('SUCCESS:', res.data.message);
    
    // Verifikasi audit log / asset history
    const history = await prisma.assetHistory.findFirst({
      where: { assetId: assetIdForTransfer, actionType: 'TRANSFERRED' },
      orderBy: { createdAt: 'desc' }
    });
    
    if (history && history.changedBy === actorId) {
      console.log('Audit Log TERBENTUK: actionType=TRANSFERRED, changedBy=admin, description=', history.description);
    } else {
      console.log('ERROR: Audit Log TIDAK SESUAI atau TIDAK ADA.');
    }
    
    const transfer = await prisma.assetTransfer.findFirst({
      where: { assetId: assetIdForTransfer },
      orderBy: { createdAt: 'desc' }
    });
    
    if (transfer && transfer.fromEmployeeId === empAId && transfer.toEmployeeId === empBId) {
      console.log('AssetTransfer record TERBENTUK: fromEmployeeId dan toEmployeeId SESUAI.');
    } else {
      console.log('ERROR: AssetTransfer record TIDAK SESUAI.');
    }
  } catch (error: any) {
    console.log('Unexpected ERROR:', error.response?.data);
  }
}

async function testInvalidStateTransfer() {
  console.log('\n--- TEST 2: INVALID STATE TRANSFER ---');
  try {
    const res = await axios.post(`${API_URL}/assets/${assetIdAvailable}/transfer`, {
      newEmployeeId: empBId,
      reason: 'Testing on AVAILABLE'
    });
    console.log('Unexpected SUCCESS:', res.data);
  } catch (error: any) {
    console.log(`Expected ERROR on AVAILABLE: ${error.response?.status} - ${error.response?.data?.error?.message}`);
  }
  
  try {
    const res = await axios.post(`${API_URL}/assets/${assetIdMaintenance}/transfer`, {
      newEmployeeId: empBId,
      reason: 'Testing on MAINTENANCE'
    });
    console.log('Unexpected SUCCESS:', res.data);
  } catch (error: any) {
    console.log(`Expected ERROR on MAINTENANCE: ${error.response?.status} - ${error.response?.data?.error?.message}`);
  }
}

async function runTests() {
  await setup();
  await testNormalTransfer();
  await testInvalidStateTransfer();
}

runTests().catch(e => console.error('Script Error:', e));
