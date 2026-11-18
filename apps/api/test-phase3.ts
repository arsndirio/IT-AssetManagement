import axios from 'axios';
import { PrismaClient } from '@prisma/client';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3003';
const API_URL = `${API_BASE_URL.replace(/\/+$/, '')}/api`;
const prisma = new PrismaClient();

let adminToken = '';
let staffToken = '';
let assetId = '';
let userId = '';

async function setup() {
  console.log('--- SETUP ---');
  // Login as ADMIN
  const adminRes = await axios.post(`${API_URL}/auth/login`, {
    email: 'admin@company.com',
    password: 'Admin123!'
  });
  adminToken = adminRes.data.data.accessToken;

  // Find IT_STAFF user
  let itStaff = await prisma.user.findFirst({
    where: { role: { name: 'IT_STAFF' } }
  });

  if (!itStaff) {
    const role = await prisma.role.findUnique({ where: { name: 'IT_STAFF' } });
    itStaff = await prisma.user.create({
      data: {
        email: 'staff@company.com',
        password: 'Password123!',
        fullName: 'IT Staff Test',
        roleId: role!.id
      }
    });
  }
  userId = itStaff.id;

  // We need the staff's password or just generate a token manually.
  // Wait, I can reset password using Admin token
  axios.defaults.headers.common['Authorization'] = `Bearer ${adminToken}`;
  await axios.patch(`${API_URL}/users/${userId}/reset-password`, { password: 'Password123!' });

  // Login as IT_STAFF
  const staffRes = await axios.post(`${API_URL}/auth/login`, {
    email: itStaff.email,
    password: 'Password123!'
  });
  staffToken = staffRes.data.data.accessToken;

  // Create an asset to delete
  const categoryRes = await axios.get(`${API_URL}/master-data/categories`);
  const brandRes = await axios.get(`${API_URL}/master-data/brands`);
  const locationRes = await axios.get(`${API_URL}/master-data/locations`);
  
  const assetRes = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_DEL', assetTag: 'TAG_DEL_' + Date.now(), serialNumber: 'SN_DEL_' + Date.now(), status: 'AVAILABLE', categoryId: categoryRes.data.data[0].id, brandId: brandRes.data.data[0].id, locationId: locationRes.data.data[0].id
  });
  assetId = assetRes.data.data.id;
}

async function testITStaff() {
  console.log('\n--- TEST 1: IT STAFF DELETE ASSET ---');
  try {
    const res = await axios.delete(`${API_URL}/assets/${assetId}`, {
      headers: { Authorization: `Bearer ${staffToken}` }
    });
    console.log('UNEXPECTED SUCCESS:', res.status);
  } catch (err: any) {
    console.log(`EXPECTED ERROR: ${err.response?.status} - ${err.response?.data?.error?.message}`);
  }
}

async function testAdmin() {
  console.log('\n--- TEST 2: ADMIN DELETE ASSET ---');
  try {
    const res = await axios.delete(`${API_URL}/assets/${assetId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log(`EXPECTED SUCCESS: ${res.status} - Asset Deleted`);
  } catch (err: any) {
    console.log(`UNEXPECTED ERROR: ${err.response?.status} - ${err.response?.data?.error?.message}`);
  }
}

async function testErrorLeakage() {
  console.log('\n--- TEST 3: ERROR LEAKAGE (500) ---');
  try {
    // Memaksa error dengan payload aneh atau id palsu dengan format UUID yang salah, tidak pakai validasi zod.
    // At URL yang ada controller tapi akan error prisma misal route yang pakai string panjang bukan UUID.
    // Atau ubah ENV sementara?
    process.env.NODE_ENV = 'production';
    
    // /api/assets/invalid-uuid requires a UUID but let's see how the global error handler deals with it if it bypasses something.
    // Actually, sending bad payload to a GET by ID that causes Prisma to throw (e.g. invalid UUID format)
    const res = await axios.get(`${API_URL}/assets/this-is-not-a-valid-uuid`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log('UNEXPECTED SUCCESS:', res.status);
  } catch (err: any) {
    console.log(`HTTP STATUS: ${err.response?.status}`);
    console.log('RESPONSE JSON:', JSON.stringify(err.response?.data, null, 2));
    if (err.response?.data?.error?.details || err.response?.data?.error?.stack) {
      console.log('❌ ERROR LEAKAGE DETECTED! Stack trace is visible.');
    } else {
      console.log('✅ ERROR SANITIZED. No stack trace visible.');
    }
  }
}

async function runTests() {
  await setup();
  await testITStaff();
  await testAdmin();
  await testErrorLeakage();
}

runTests().catch(e => console.error(e));
