"use client";

import React from 'react';
import { Button, Result } from 'antd';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-[400px]">
          <Result
            status="500"
            title="Terjadi Kesalahan (Crash)"
            subTitle={this.state.error?.message || "Komponen ini gagal dimuat."}
            extra={
              <Button type="primary" onClick={() => this.setState({ hasError: false })}>
                Coba Lagi
              </Button>
            }
          />
        </div>
      );
    }

    return this.props.children;
  }
}
