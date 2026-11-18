"use client";

import { Skeleton, Card } from 'antd';

export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex justify-between items-center mb-6">
        <Skeleton.Input active size="large" className="w-1/3" />
        <Skeleton.Button active size="large" />
      </div>
      
      <Card className="shadow-sm">
        <div className="mb-6 flex justify-between">
          <Skeleton.Input active size="large" className="w-64" />
          <Skeleton.Button active size="large" className="w-24" />
        </div>
        <Skeleton active paragraph={{ rows: 6 }} />
      </Card>
    </div>
  );
}
