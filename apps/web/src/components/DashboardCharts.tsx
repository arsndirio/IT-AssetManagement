"use client";

import React from 'react';
import Link from 'next/link';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  LabelList,
} from 'recharts';

export interface DashboardPieItem {
  status: string;
  name: string;
  value: number;
  color: string;
  fill: string;
}

export interface DashboardBarItem {
  name: string;
  Total: number;
}

interface DashboardChartsProps {
  pieData: DashboardPieItem[];
  barData: DashboardBarItem[];
}

const renderBarLabel = (props: any) => {
  const { x = 0, y = 0, width = 0, value } = props;
  if (value === undefined || value === null || Number(value) === 0) return null;
  const numericX = Number(x);
  const numericY = Number(y);
  const numericWidth = Number(width);
  if (Number.isNaN(numericX) || Number.isNaN(numericY) || Number.isNaN(numericWidth)) return null;

  return (
    <text
      x={numericX + numericWidth / 2}
      y={numericY - 7}
      textAnchor="middle"
      fill="#334155"
      fontSize={12}
      fontWeight={600}
    >
      {value}
    </text>
  );
};

const cardStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 16,
  padding: '22px 24px',
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  height: '100%',
};

const emptyStateStyle: React.CSSProperties = {
  height: 296,
  borderRadius: 12,
  border: '1px dashed #cbd5e1',
  backgroundColor: '#f8fafc',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  padding: '20px',
  gap: 8,
};

export default function DashboardCharts({ pieData, barData }: DashboardChartsProps) {
  const totalStatusAssets = pieData.reduce((sum, item) => sum + item.value, 0);
  const nonZeroStatusCount = pieData.filter((d) => d.value > 0).length;
  const totalCategoryAssets = barData.reduce((sum, item) => sum + item.Total, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Pie / Donut Chart: Distribusi Status Aset */}
      <section className="lg:col-span-5" style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 style={{ fontSize: 15.5, fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: '-0.01em' }}>
              Distribusi Status Aset
            </h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0' }}>
              Agregasi real-time seluruh 6 status lifecycle
            </p>
          </div>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: '#0369a1',
              backgroundColor: '#f0f9ff',
              border: '1px solid #bae6fd',
              padding: '3px 10px',
              borderRadius: 999,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {totalStatusAssets} unit
          </span>
        </div>

        {totalStatusAssets > 0 ? (
          <div style={{ width: '100%', height: 296, position: 'relative' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="43%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={nonZeroStatusCount > 1 ? 3 : 0}
                  dataKey="value"
                  stroke="#ffffff"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)',
                    fontSize: 12.5,
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={56}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 12, color: '#475569' }}
                  formatter={(value: string, entry: any) => `${value} (${entry?.payload?.value ?? 0})`}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div style={emptyStateStyle}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>Belum ada aset terdaftar</div>
            <p style={{ fontSize: 12.5, color: '#64748b', margin: 0, maxWidth: 260, lineHeight: 1.5 }}>
              Tambahkan perangkat pertama di menu Assets untuk melihat proporsi 6 status secara otomatis.
            </p>
            <Link
              href="/assets"
              style={{
                marginTop: 6,
                fontSize: 12.5,
                fontWeight: 600,
                color: '#0284c7',
                textDecoration: 'none',
              }}
            >
              Buka Menu Assets →
            </Link>
          </div>
        )}
      </section>

      {/* Bar Chart: Aset Berdasarkan Kategori */}
      <section className="lg:col-span-7" style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 style={{ fontSize: 15.5, fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: '-0.01em' }}>
              Aset Berdasarkan Kategori
            </h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0' }}>
              Sebaran perangkat di seluruh kategori master data
            </p>
          </div>
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: '#475569',
              backgroundColor: '#f1f5f9',
              border: '1px solid #e2e8f0',
              padding: '3px 10px',
              borderRadius: 999,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {barData.length} kategori
          </span>
        </div>

        {barData.length > 0 && totalCategoryAssets > 0 ? (
          <div style={{ width: '100%', height: 296 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 24, right: 16, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={barData.length > 5 ? -20 : 0}
                  textAnchor={barData.length > 5 ? 'end' : 'middle'}
                  height={barData.length > 5 ? 60 : 32}
                  tick={{ fontSize: 11.5, fill: '#64748b' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11.5, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <RechartsTooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)',
                    fontSize: 12.5,
                  }}
                />
                <Bar
                  dataKey="Total"
                  fill="#0284c7"
                  radius={[6, 6, 0, 0]}
                  barSize={34}
                  minPointSize={1}
                  isAnimationActive={false}
                >
                  {barData.map((entry, index) => (
                    <Cell
                      key={`bar-cell-${index}`}
                      fill={entry.Total === 0 ? 'transparent' : '#0284c7'}
                    />
                  ))}
                  <LabelList dataKey="Total" content={renderBarLabel} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div style={emptyStateStyle}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
              {barData.length === 0 ? 'Kategori aset belum dibuat' : 'Belum ada perangkat di kategori mana pun'}
            </div>
            <p style={{ fontSize: 12.5, color: '#64748b', margin: 0, maxWidth: 320, lineHeight: 1.5 }}>
              {barData.length === 0
                ? 'Mulai dengan membuat kategori perangkat (mis. Laptop, Monitor, Printer) di menu Categories.'
                : 'Setelah perangkat ditambahkan, grafik jumlah unit per kategori akan tampil di sini.'}
            </p>
            <Link
              href={barData.length === 0 ? '/categories' : '/assets'}
              style={{
                marginTop: 6,
                fontSize: 12.5,
                fontWeight: 600,
                color: '#0284c7',
                textDecoration: 'none',
              }}
            >
              {barData.length === 0 ? 'Kelola Categories →' : 'Tambah Aset →'}
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
