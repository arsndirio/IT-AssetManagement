"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Form, Input, Button, Alert } from 'antd';
import {
  MailOutlined,
  LockOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import { BrandLogo, BrandMarkIcon } from '@/components/BrandLogo';
import { useLogin } from '@/hooks/use-auth';
import { message } from 'antd';
import styles from './login.module.css';

message.config({ maxCount: 1 });

interface DemoAccount {
  role: string;
  email: string;
  password: string;
}

const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { role: 'Admin', email: 'admin@company.com', password: 'Admin123!' },
  { role: 'IT Staff', email: 'itstaff@company.com', password: 'Itstaff123!' },
  { role: 'Karyawan', email: 'karyawan@company.com', password: 'Karyawan123!' },
];

const SHOW_DEMO_ACCOUNTS = process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS !== 'false';

export default function LoginPage() {
  const [form] = Form.useForm();
  const loginMutation = useLogin();
  const emailInputRef = useRef<any>(null);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [filledDemoRole, setFilledDemoRole] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      emailInputRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  const onFinish = (values: { email: string; password: string }) => {
    loginMutation.mutate({ email: values.email.trim(), password: values.password });
  };

  const handleFillDemoAccount = (account: DemoAccount) => {
    form.setFieldsValue({
      email: account.email,
      password: account.password,
    });
    setFilledDemoRole(account.role);
  };

  return (
    <div className={styles.page}>
      <div className={styles.backdropGrid} aria-hidden="true" />
      <div className={styles.ambientGlow} aria-hidden="true" />

      <header className={styles.topBar}>
        <BrandLogo href="/" subtitle="Internal Operations" variant="light" />
        <Link href="/" className={styles.backLink}>
          <ArrowLeftOutlined style={{ fontSize: 12 }} />
          <span>Beranda</span>
        </Link>
      </header>

      <main className={styles.main}>
        <div className={styles.cardWrapper}>
          <section className={styles.card} aria-label="Form Login">
            <div className={styles.cardHeader}>
              <div className={styles.badgeMark} aria-hidden="true">
                <BrandMarkIcon size={21} />
              </div>
              <h1 className={styles.title}>Masuk ke Sistem</h1>
              <p className={styles.subtitle}>
                Gunakan akun Admin, IT Staff, atau Employee Portal Anda untuk melanjutkan.
              </p>
            </div>

            {loginMutation.isError && (
              <Alert
                message="Login gagal"
                description={
                  (loginMutation.error as any)?.response?.data?.error?.message ||
                  'Email atau password salah. Silakan periksa kembali.'
                }
                type="error"
                showIcon
                style={{ marginBottom: 20, borderRadius: 10 }}
              />
            )}

            <Form
              form={form}
              name="login_form"
              layout="vertical"
              onFinish={onFinish}
              size="large"
              requiredMark={false}
              autoComplete="on"
            >
              <Form.Item
                name="email"
                label={<span className={styles.fieldLabel}>Email</span>}
                rules={[
                  { required: true, message: 'Email wajib diisi' },
                  { type: 'email', message: 'Format email tidak valid' },
                ]}
                style={{ marginBottom: 16 }}
              >
                <Input
                  ref={emailInputRef}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
                  placeholder="nama@perusahaan.com"
                  className={styles.inputControl}
                />
              </Form.Item>

              <Form.Item
                name="password"
                label={
                  <div className={styles.passwordMetaRow}>
                    <span className={styles.fieldLabel}>Password</span>
                    <button
                      type="button"
                      className={styles.forgotTrigger}
                      onClick={() => setShowForgotHint((prev) => !prev)}
                      aria-expanded={showForgotHint}
                    >
                      Lupa password?
                    </button>
                  </div>
                }
                rules={[{ required: true, message: 'Password wajib diisi' }]}
                style={{ marginBottom: showForgotHint ? 12 : 22 }}
              >
                <Input.Password
                  autoComplete="current-password"
                  prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                  placeholder="Masukkan password"
                  className={styles.inputControl}
                />
              </Form.Item>

              {showForgotHint && (
                <div className={styles.forgotHint} role="note">
                  Reset password dikelola secara internal. Silakan hubungi <strong>Admin IT</strong> untuk memperbarui password akun Anda.
                </div>
              )}

              <Form.Item style={{ marginBottom: 0 }}>
                <Button
                  type="primary"
                  htmlType="submit"
                  block
                  loading={loginMutation.isPending}
                  disabled={loginMutation.isPending}
                  className={styles.submitButton}
                >
                  {loginMutation.isPending ? (
                    'Memproses...'
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span>Masuk</span>
                      <ArrowRightOutlined style={{ fontSize: 13 }} />
                    </span>
                  )}
                </Button>
              </Form.Item>
            </Form>

            {SHOW_DEMO_ACCOUNTS && (
              <div className={styles.demoSection}>
                <div className={styles.demoHeader}>
                  <span className={styles.demoTitle}>Akun Demo Portofolio</span>
                  <span className={styles.demoHint}>Klik untuk isi otomatis</span>
                </div>
                <div className={styles.demoGrid}>
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.role}
                      type="button"
                      className={styles.demoBtn}
                      onClick={() => handleFillDemoAccount(account)}
                    >
                      <span className={styles.demoRole}>{account.role}</span>
                      <span className={styles.demoEmail}>{account.email}</span>
                    </button>
                  ))}
                </div>
                {filledDemoRole && (
                  <div className={styles.demoFilledNote} role="status">
                    Kredensial demo {filledDemoRole} diisi — klik Masuk untuk melanjutkan.
                  </div>
                )}
              </div>
            )}
          </section>

          <footer className={styles.footerNote}>
            <div>Terintegrasi untuk Dashboard IT Operations &amp; Employee Portal.</div>
            <div className={styles.copyright}>
              © 2026{' '}
              <a
                href="https://arsndirio.my.id"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.copyrightLink}
              >
                arsndirio.my.id
              </a>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
