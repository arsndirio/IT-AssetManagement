import prisma from '../prisma/client';

// --- DEPARTMENT ---
export const getDepartments = () => prisma.department.findMany({ orderBy: { name: 'asc' } });
export const createDepartment = (data: { name: string; description?: string }) => prisma.department.create({ data });
export const updateDepartment = (id: string, data: { name?: string; description?: string }) => prisma.department.update({ where: { id }, data });
export const deleteDepartment = (id: string) => prisma.department.delete({ where: { id } });

// --- LOCATION ---
export const getLocations = () => prisma.location.findMany({ orderBy: { name: 'asc' } });
export const createLocation = (data: { name: string; address?: string }) => prisma.location.create({ data });
export const updateLocation = (id: string, data: { name?: string; address?: string }) => prisma.location.update({ where: { id }, data });
export const deleteLocation = (id: string) => prisma.location.delete({ where: { id } });

// --- ASSET CATEGORY ---
export const getCategories = () => prisma.assetCategory.findMany({ orderBy: { name: 'asc' } });
export const createCategory = (data: { name: string; description?: string }) => prisma.assetCategory.create({ data });
export const updateCategory = (id: string, data: { name?: string; description?: string }) => prisma.assetCategory.update({ where: { id }, data });
export const deleteCategory = (id: string) => prisma.assetCategory.delete({ where: { id } });

// --- BRAND ---
export const getBrands = () => prisma.brand.findMany({ orderBy: { name: 'asc' } });
export const createBrand = (data: { name: string }) => prisma.brand.create({ data });
export const updateBrand = (id: string, data: { name?: string }) => prisma.brand.update({ where: { id }, data });
export const deleteBrand = (id: string) => prisma.brand.delete({ where: { id } });

// --- VENDOR ---
export const getVendors = () => prisma.vendor.findMany({ orderBy: { name: 'asc' } });
export const createVendor = (data: { name: string; contactInfo?: any }) => prisma.vendor.create({ data });
export const updateVendor = (id: string, data: { name?: string; contactInfo?: any }) => prisma.vendor.update({ where: { id }, data });
export const deleteVendor = (id: string) => prisma.vendor.delete({ where: { id } });
