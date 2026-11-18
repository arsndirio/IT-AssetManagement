"use client";

import React, { useEffect, useRef } from 'react';
import { Form, Input, Button, Checkbox, Alert } from 'antd';
import { UserOutlined, LockOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useLogin } from '@/hooks/use-auth';
import { message } from 'antd';

message.config({ maxCount: 1 });

export default function LoginPage() {
  const [form] = Form.useForm();
  const loginMutation = useLogin();
  const emailInputRef = useRef<any>(null);

  useEffect(() => {
    if (emailInputRef.current) {
      setTimeout(() => emailInputRef.current.focus(), 150);
    }
  }, []);

  const onFinish = (values: any) => {
    loginMutation.mutate({ email: values.email, password: values.password });
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', overflow: 'hidden' }}>

      {/* ── LEFT: BRANDING PANEL ── */}
      <div
        className="hidden lg:flex"
        style={{
          width: '58%',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          background: 'linear-gradient(145deg, #0f172a 0%, #1e3a5f 50%, #075985 100%)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Subtle dot grid */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }} />

        {/* Glow top-left */}
        <div style={{
          position: 'absolute', top: -100, left: -100,
          width: 350, height: 350, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(14,116,144,0.35), transparent 70%)',
          pointerEvents: 'none',
        }} />
        {/* Glow bottom-right */}
        <div style={{
          position: 'absolute', bottom: -80, right: -80,
          width: 300, height: 300, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(56,189,248,0.18), transparent 70%)',
          pointerEvents: 'none',
        }} />

        {/* Logo */}
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(135deg, #0ea5e9, #38bdf8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 16px rgba(14,165,233,0.4)',
          }}>
            <SafetyCertificateOutlined style={{ fontSize: 22, color: '#fff' }} />
          </div>
          <span style={{ color: '#fff', fontSize: 18, fontWeight: 700, letterSpacing: 0.5 }}>
            IT Asset Manager
          </span>
        </div>

        {/* Hero */}
        <div style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '40px 0' }}>
          {/* Badge */}
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '6px 14px', borderRadius: 100, marginBottom: 28,
            background: 'rgba(56,189,248,0.12)',
            border: '1px solid rgba(56,189,248,0.28)',
            color: '#7dd3fc', fontSize: 11, fontWeight: 600, letterSpacing: 1.2,
            textTransform: 'uppercase', width: 'fit-content',
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#38bdf8', display: 'inline-block' }} />
            Enterprise Asset Management
          </div>

          <h1 style={{ color: '#fff', fontSize: 44, fontWeight: 900, lineHeight: 1.15, margin: '0 0 20px', letterSpacing: -0.5 }}>
            Kelola Aset IT<br />
            <span style={{
              background: 'linear-gradient(90deg, #38bdf8 0%, #67e8f9 100%)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              Lebih Efisien
            </span>
          </h1>

          <p style={{ color: '#bae6fd', fontSize: 15, lineHeight: 1.7, maxWidth: 420, margin: '0 0 40px', fontWeight: 300 }}>
            Platform terpadu untuk inventarisasi, peminjaman, maintenance, dan pelaporan aset IT perusahaan Anda — semua dari satu dashboard.
          </p>

          {/* Stats row */}
          <div style={{ display: 'flex', gap: 32 }}>
            {[
              { num: '100%', label: 'Real-time Tracking' },
              { num: 'Multi', label: 'Role Access' },
              { num: 'PDF', label: 'Auto Report' },
            ].map((s, i) => (
              <div key={i}>
                <div style={{ color: '#38bdf8', fontSize: 20, fontWeight: 800, lineHeight: 1 }}>{s.num}</div>
                <div style={{ color: '#93c5fd', fontSize: 12, marginTop: 4, fontWeight: 400 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <p style={{ color: '#475569', fontSize: 12 }}>
            © 2026 IT Asset Management System. All rights reserved.
          </p>
        </div>
      </div>

      {/* ── RIGHT: FORM PANEL ── */}
      <div style={{
        width: '100%',
        display: 'flex', flexDirection: 'column',
        justifyContent: 'center', alignItems: 'center',
        padding: '40px 24px',
        background: '#f8fafc',
        position: 'relative',
      }}
        className="lg:w-[42%]"
      >
        {/* Mobile logo */}
        <div className="flex lg:hidden" style={{ alignItems: 'center', gap: 10, marginBottom: 32 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10,
            background: 'linear-gradient(135deg, #0f172a, #075985)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <SafetyCertificateOutlined style={{ fontSize: 20, color: '#fff' }} />
          </div>
          <span style={{ fontSize: 18, fontWeight: 700, color: '#1e293b' }}>IT Asset Manager</span>
        </div>

        {/* Card */}
        <div style={{
          width: '100%', maxWidth: 400,
          background: '#fff',
          borderRadius: 20,
          padding: '40px 36px',
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.07), 0 10px 40px -10px rgba(0,0,0,0.12)',
          border: '1px solid rgba(0,0,0,0.05)',
        }}>
          {/* Heading */}
          <div style={{ marginBottom: 28 }}>
            <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: '0 0 6px', letterSpacing: -0.3 }}>
              Selamat Datang
            </h2>
            <p style={{ fontSize: 14, color: '#64748b', margin: 0 }}>
              Masuk ke sistem manajemen aset IT Anda
            </p>
          </div>

          {/* Error */}
          {loginMutation.isError && (
            <Alert
              message="Login Gagal"
              description={(loginMutation.error as any)?.response?.data?.error?.message || 'Email atau password salah. Silakan coba lagi.'}
              type="error"
              showIcon
              style={{ marginBottom: 24, borderRadius: 12 }}
            />
          )}

          {/* Form */}
          <Form
            form={form}
            name="login_form"
            layout="vertical"
            onFinish={onFinish}
            size="large"
            requiredMark={false}
            autoComplete="off"
          >
            <Form.Item
              name="email"
              label={<span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>Email</span>}
              rules={[
                { required: true, message: 'Email wajib diisi!' },
                { type: 'email', message: 'Format email tidak valid!' }
              ]}
              style={{ marginBottom: 16 }}
            >
              <Input
                ref={emailInputRef}
                prefix={<UserOutlined style={{ color: '#9ca3af' }} />}
                placeholder="nama@perusahaan.com"
                autoComplete="new-password"
                style={{ borderRadius: 10, height: 46 }}
              />
            </Form.Item>

            <Form.Item
              name="password"
              label={<span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>Password</span>}
              rules={[{ required: true, message: 'Password wajib diisi!' }]}
              style={{ marginBottom: 12 }}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#9ca3af' }} />}
                placeholder="Masukkan password"
                autoComplete="new-password"
                style={{ borderRadius: 10, height: 46 }}
              />
            </Form.Item>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <Form.Item name="remember" valuePropName="checked" noStyle>
                <Checkbox style={{ fontSize: 13, color: '#4b5563' }}>Ingat Saya</Checkbox>
              </Form.Item>
              <a href="#" style={{ fontSize: 13, fontWeight: 500, color: '#2563eb' }}>
                Lupa Password?
              </a>
            </div>

            <Form.Item style={{ marginBottom: 0 }}>
              <Button
                type="primary"
                htmlType="submit"
                block
                loading={loginMutation.isPending}
                disabled={loginMutation.isPending}
                style={{
                  height: 48,
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: 15,
                  border: 'none',
                  background: loginMutation.isPending
                    ? undefined
                    : 'linear-gradient(135deg, #1d4ed8 0%, #0369a1 100%)',
                  boxShadow: '0 4px 14px rgba(29,78,216,0.35)',
                  letterSpacing: 0.2,
                }}
              >
                {!loginMutation.isPending && 'Masuk →'}
              </Button>
            </Form.Item>
          </Form>
        </div>

        {/* Bottom label */}
        <p style={{ marginTop: 24, fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>
          Hubungi administrator IT jika mengalami masalah akses.
        </p>
      </div>

    </div>
  );
}
