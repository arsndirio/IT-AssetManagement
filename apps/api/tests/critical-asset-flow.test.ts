import axios from 'axios';
import { PrismaClient } from '@prisma/client';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3003';
const API_URL = `${API_BASE_URL.replace(/\/+$/, '')}/api`;
const prisma = new PrismaClient();

// Token dan State
let adminToken = '';
let staffToken = '';
let empAId = '';
let empBId = '';
let assetId = '';
let catId = '';
let brandId = '';
let locId = '';
let staffId = '';
let adminId = '';

const color = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m'
};

async function logResult(name: string, passed: boolean, details?: string) {
  if (passed) {
    console.log(`${color.green}✅ PASSED: ${name}${color.reset}`);
  } else {
    console.log(`${color.red}❌ FAILED: ${name} ${details ? '- ' + details : ''}${color.reset}`);
    throw new Error(`Test failed: ${name}`);
  }
}

async function setup() {
  console.log(`${color.blue}\n[1] SETUP ENVIRONMENT${color.reset}`);
  
  // 1. Get Admin Token
  const adminRes = await axios.post(`${API_URL}/auth/login`, {
    email: 'admin@company.com',
    password: 'Admin123!'
  });
  adminToken = adminRes.data.data.accessToken;
  const adminUser = await prisma.user.findUnique({ where: { email: 'admin@company.com' } });
  adminId = adminUser!.id;

  // 2. Get IT_STAFF Token
  let staffUser = await prisma.user.findFirst({ where: { role: { name: 'IT_STAFF' } } });
  if (!staffUser) {
    const role = await prisma.role.findUnique({ where: { name: 'IT_STAFF' } });
    staffUser = await prisma.user.create({
      data: {
        email: 'staff_test@company.com',
        password: 'Password123!',
        fullName: 'IT Staff Test',
        roleId: role!.id
      }
    });
  }
  staffId = staffUser.id;
  
  // Ensure staff password is known
  axios.defaults.headers.common['Authorization'] = `Bearer ${adminToken}`;
  await axios.patch(`${API_URL}/users/${staffId}/reset-password`, { password: 'Password123!' });
  const staffRes = await axios.post(`${API_URL}/auth/login`, {
    email: staffUser.email,
    password: 'Password123!'
  });
  staffToken = staffRes.data.data.accessToken;

  // 3. Get Master Data
  const catRes = await axios.get(`${API_URL}/master-data/categories`);
  const brandRes = await axios.get(`${API_URL}/master-data/brands`);
  const locRes = await axios.get(`${API_URL}/master-data/locations`);
  catId = catRes.data.data[0].id;
  brandId = brandRes.data.data[0].id;
  locId = locRes.data.data[0].id;

  // 4. Ensure 2 Employees exist
  const empRes = await axios.get(`${API_URL}/employees`);
  if (empRes.data.data.length < 2) {
    throw new Error('Not enough employees in database to perform transfer test.');
  }
  empAId = empRes.data.data[0].id;
  empBId = empRes.data.data[1].id;

  console.log(`${color.green}Setup completed successfully.${color.reset}`);
}

async function runCriticalFlow() {
  console.log(`${color.blue}\n[2] RUNNING CRITICAL FLOW TESTS${color.reset}`);

  axios.defaults.headers.common['Authorization'] = `Bearer ${adminToken}`;

  // STEP 1: CREATE ASSET
  let res = await axios.post(`${API_URL}/assets`, {
    name: 'TEST_ASSET_FLOW',
    assetTag: 'TAG_FLOW_' + Date.now(),
    serialNumber: 'SN_FLOW_' + Date.now(),
    status: 'AVAILABLE',
    categoryId: catId,
    brandId: brandId,
    locationId: locId
  });
  assetId = res.data.data.id;
  logResult('Create Asset', [200, 201].includes(res.status) && res.data.data.status === 'AVAILABLE');

  // STEP 2: ASSIGN ASSET
  res = await axios.post(`${API_URL}/assets/${assetId}/assign`, {
    employeeId: empAId,
    notes: 'Initial assignment to Emp A'
  });
  logResult('Assign Asset', res.status === 200 && res.data.data.status === 'ASSIGNED' && res.data.data.assignedToId === empAId);

  // STEP 3: TRANSFER ASSET
  res = await axios.post(`${API_URL}/assets/${assetId}/transfer`, {
    newEmployeeId: empBId,
    reason: 'Transfer from A to B'
  });
  
  const historyCount = await prisma.assetHistory.count({
    where: { assetId, actionType: 'TRANSFERRED' }
  });
  const transferCount = await prisma.assetTransfer.count({
    where: { assetId, toEmployeeId: empBId }
  });
  logResult('Transfer Asset', res.status === 200 && res.data.data.assignedToId === empBId && historyCount > 0 && transferCount > 0);

  // STEP 4: START MAINTENANCE
  res = await axios.post(`${API_URL}/assets/${assetId}/maintenance/start`, {
    startDate: new Date().toISOString(),
    notes: 'Starting maintenance due to issue'
  });
  
  const updatedAsset = await axios.get(`${API_URL}/assets/${assetId}`);
  logResult('Start Maintenance', [200, 201].includes(res.status) && updatedAsset.data.data.status === 'UNDER_MAINTENANCE');

  // STEP 5: COMPLETE MAINTENANCE & RETURN
  res = await axios.post(`${API_URL}/assets/${assetId}/maintenance/complete`, {
    endDate: new Date().toISOString(),
    cost: 500000,
    notes: 'Fixed issue'
  });
  
  const finalAsset = await axios.get(`${API_URL}/assets/${assetId}`);
  logResult('Complete Maintenance & Return', res.status === 200 && finalAsset.data.data.status === 'AVAILABLE' && finalAsset.data.data.assignedToId === null);

  // STEP 6: NEGATIVE TEST (SECURITY) - IT STAFF DELETE
  try {
    await axios.delete(`${API_URL}/assets/${assetId}`, {
      headers: { Authorization: `Bearer ${staffToken}` }
    });
    logResult('Negative Test (IT Staff Delete)', false, 'Expected 403 but got success');
  } catch (error: any) {
    logResult('Negative Test (IT Staff Delete)', error.response?.status === 403);
  }

  // STEP 7: DELETE ASSET (ADMIN)
  res = await axios.delete(`${API_URL}/assets/${assetId}`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  logResult('Delete Asset (Admin)', [200, 204].includes(res.status));
}

async function teardown() {
  console.log(`${color.blue}\n[3] TEARDOWN ENVIRONMENT${color.reset}`);
  if (assetId) {
    try {
      // Menghapus record terhubung di database karena deleteAsset mungkin soft delete atau tidak menghapus child records jika tidak cascade
      await prisma.assetTransfer.deleteMany({ where: { assetId } });
      await prisma.assetHistory.deleteMany({ where: { assetId } });
      await prisma.maintenanceRecord.deleteMany({ where: { assetId } });
      await prisma.assetAssignment.deleteMany({ where: { assetId } });
      
      // Attempt hard delete on asset if still exists
      const asset = await prisma.asset.findUnique({ where: { id: assetId } });
      if (asset) {
         await prisma.asset.delete({ where: { id: assetId } });
      }
      console.log(`${color.green}Data uji coba berhasil dibersihkan.${color.reset}`);
    } catch (e: any) {
      console.log(`${color.yellow}Peringatan: Gagal membersihkan beberapa data uji coba (${e.message}).${color.reset}`);
    }
  }
}

async function run() {
  try {
    await setup();
    await runCriticalFlow();
  } catch (e: any) {
    console.error(`${color.red}Error selama eksekusi test: ${e.message}${color.reset}`);
    if (e.response) {
      console.error(e.response.data);
    }
  } finally {
    await teardown();
  }
}

run();
