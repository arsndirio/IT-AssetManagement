"use client";

import React from 'react';
import { Card, Col, Row } from 'antd';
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
  if (value === undefined || value === null) return null;
  const numericX = Number(x);
  const numericY = Number(y);
  const numericWidth = Number(width);
  if (Number.isNaN(numericX) || Number.isNaN(numericY) || Number.isNaN(numericWidth)) return null;

  return (
    <text
      x={numericX + numericWidth / 2}
      y={numericY - 6}
      textAnchor="middle"
      fill="#53565A"
      fontSize={12}
    >
      {value}
    </text>
  );
};

export default function DashboardCharts({ pieData, barData }: DashboardChartsProps) {
  const nonZeroStatusCount = pieData.filter((d) => d.value > 0).length;

  return (
    <Row gutter={[24, 24]} className="mb-8">
      {/* Pie Chart: Status Distribusi */}
      <Col xs={24} lg={10}>
        <Card title="Distribusi Status Aset" className="shadow-sm h-full">
          {pieData.length > 0 ? (
            <div style={{ width: '100%', height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="44%"
                    innerRadius={58}
                    outerRadius={96}
                    paddingAngle={nonZeroStatusCount > 1 ? 3 : 0}
                    dataKey="value"
                    isAnimationActive={false}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                  <Legend
                    verticalAlign="bottom"
                    height={56}
                    formatter={(value: string, entry: any) => `${value} (${entry?.payload?.value ?? 0})`}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex items-center justify-center h-[320px] text-gray-400">
              Belum ada data untuk ditampilkan
            </div>
          )}
        </Card>
      </Col>

      {/* Bar Chart: Aset per Kategori */}
      <Col xs={24} lg={14}>
        <Card title="Aset Berdasarkan Kategori" className="shadow-sm h-full">
          {barData.length > 0 ? (
            <div style={{ width: '100%', height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barData}
                  margin={{ top: 24, right: 24, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    angle={barData.length > 5 ? -20 : 0}
                    textAnchor={barData.length > 5 ? 'end' : 'middle'}
                    height={barData.length > 5 ? 60 : 30}
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis allowDecimals={false} />
                  <RechartsTooltip cursor={{ fill: '#f5f5f5' }} />
                  <Bar
                    dataKey="Total"
                    fill="#009CCF"
                    radius={[4, 4, 0, 0]}
                    barSize={36}
                    minPointSize={1}
                    isAnimationActive={false}
                  >
                    {barData.map((entry, index) => (
                      <Cell
                        key={`bar-cell-${index}`}
                        fill={entry.Total === 0 ? 'transparent' : '#009CCF'}
                      />
                    ))}
                    <LabelList dataKey="Total" content={renderBarLabel} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex items-center justify-center h-[320px] text-gray-400">
              Belum ada data untuk ditampilkan
            </div>
          )}
        </Card>
      </Col>
    </Row>
  );
}
