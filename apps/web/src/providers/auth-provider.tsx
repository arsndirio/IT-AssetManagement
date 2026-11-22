"use client";

import { useEffect } from 'react';
import { bootstrapAuth } from '@/lib/api';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void bootstrapAuth();
  }, []);

  return <>{children}</>;
}
