"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/stores/auth-store';
import { BrandLogo } from '@/components/BrandLogo';
import styles from './landing.module.css';

type FilterId = 'all' | 'assigned' | 'warranty' | 'maintenance';

interface SampleAsset {
  tag: string;
  model: string;
  meta: string;
  category: Exclude<FilterId, 'all'> | 'available';
  statusLabel: string;
  statusTone: 'assigned' | 'maintenance' | 'warranty' | 'available';
}

const SAMPLE_ASSETS: readonly SampleAsset[] = [
  {
    tag: 'AST-2026-001',
    model: 'ThinkPad X1 Carbon Gen 11',
    meta: 'Yanti · Lt. 2',
    category: 'assigned',
    statusLabel: 'Dipakai',
    statusTone: 'assigned',
  },
  {
    tag: 'AST-2026-014',
    model: 'Dell XPS 15 9530',
    meta: 'Budi · Finance',
    category: 'maintenance',
    statusLabel: 'Maintenance',
    statusTone: 'maintenance',
  },
  {
    tag: 'AST-2026-017',
    model: 'HP ProBook 440 G10',
    meta: 'Sisa garansi 14 hari',
    category: 'warranty',
    statusLabel: 'Garansi',
    statusTone: 'warranty',
  },
  {
    tag: 'AST-2026-022',
    model: 'MacBook Pro 14 M3',
    meta: 'Stok Gudang IT',
    category: 'available',
    statusLabel: 'Tersedia',
    statusTone: 'available',
  },
];

const FILTER_OPTIONS: ReadonlyArray<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'assigned', label: 'Dipakai' },
  { id: 'warranty', label: 'Garansi' },
  { id: 'maintenance', label: 'Maintenance' },
];

export function LandingPage() {
  const { isAuthenticated, user } = useAuthStore();
  const [activeFilter, setActiveFilter] = useState<FilterId>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isEmployee = user?.role?.name === 'EMPLOYEE';
  const appTargetHref = isAuthenticated
    ? isEmployee
      ? '/employee-portal/my-assets'
      : '/dashboard'
    : '/login';
  const appCtaLabel = isAuthenticated
    ? isEmployee
      ? 'Buka Portal Saya'
      : 'Buka Dashboard'
    : 'Masuk';

  const visibleAssets = useMemo(() => {
    if (activeFilter === 'all') {
      return SAMPLE_ASSETS;
    }
    return SAMPLE_ASSETS.filter((item) => item.category === activeFilter);
  }, [activeFilter]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={`${styles.container} ${styles.headerInner}`}>
          <BrandLogo href="/" subtitle="Internal Operations" />

          <nav className={styles.navLinks} aria-label="Navigasi utama">
            <a href="#alur-kerja" className={styles.navLink}>Alur Kerja</a>
            <a href="#hak-akses" className={styles.navLink}>Hak Akses</a>
          </nav>

          <div className={styles.navActions}>
            {isAuthenticated && user && (
              <span
                className={styles.userChip}
                title={`Aktif sebagai ${user.fullName} (${user.email})`}
              >
                <span className={styles.userStatusDot} aria-hidden="true" />
                <span className={styles.userName}>{user.fullName}</span>
              </span>
            )}
            <Link href={appTargetHref} className={styles.btnPrimary}>
              {appCtaLabel}
            </Link>
          </div>

          <button
            type="button"
            className={styles.mobileMenuBtn}
            aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              {mobileMenuOpen ? (
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>

        <div className={`${styles.mobileDrawer} ${mobileMenuOpen ? styles.mobileDrawerOpen : ''}`}>
          <a href="#alur-kerja" className={styles.navLink} onClick={() => setMobileMenuOpen(false)}>
            Alur Kerja
          </a>
          <a href="#hak-akses" className={styles.navLink} onClick={() => setMobileMenuOpen(false)}>
            Hak Akses
          </a>
          {isAuthenticated && user && (
            <span
              className={styles.userChip}
              title={`Aktif sebagai ${user.fullName} (${user.email})`}
            >
              <span className={styles.userStatusDot} aria-hidden="true" />
              <span className={styles.userName}>{user.fullName}</span>
            </span>
          )}
          <Link href={appTargetHref} className={styles.btnPrimary} onClick={() => setMobileMenuOpen(false)}>
            {appCtaLabel}
          </Link>
        </div>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.container}>
            <div className={styles.heroGrid}>
              <div className={styles.heroContent}>
                <p className={styles.microLabel}>IT ASSET MANAGEMENT</p>
                <h1 className={styles.heroTitle}>
                  Satu tempat untuk seluruh inventaris aset IT.
                </h1>
                <p className={styles.heroLead}>
                  Catat perangkat, kelola serah terima karyawan, pantau garansi dan perbaikan, hingga pratinjau serta ekspor laporan tanpa spreadsheet terpisah.
                </p>

                <div className={styles.heroActions}>
                  <Link href={appTargetHref} className={`${styles.btnPrimary} ${styles.btnPrimaryLg}`}>
                    {isAuthenticated ? appCtaLabel : 'Masuk ke Aplikasi'}
                  </Link>
                  <a href="#alur-kerja" className={styles.linkSecondary}>
                    Lihat alur kerja
                  </a>
                </div>

                <p className={styles.capabilityLine}>
                  Inventaris &amp; Label QR · Portal Karyawan · Laporan CSV, XLSX &amp; PDF
                </p>
              </div>

              <div className={styles.snapshotCard} aria-label="Contoh daftar aset aktif">
                <div className={styles.snapshotHeader}>
                  <span className={styles.snapshotTitle}>Daftar Aset</span>
                  <div className={styles.filterGroup} role="tablist" aria-label="Filter contoh status aset">
                    {FILTER_OPTIONS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        role="tab"
                        aria-selected={activeFilter === option.id}
                        className={`${styles.filterBtn} ${activeFilter === option.id ? styles.filterBtnActive : ''}`}
                        onClick={() => setActiveFilter(option.id)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.snapshotList} role="tabpanel">
                  {visibleAssets.map((asset) => (
                    <div key={asset.tag} className={styles.snapshotRow}>
                      <div className={styles.snapshotRowMain}>
                        <span className={styles.assetTag}>{asset.tag}</span>
                        <div className={styles.assetInfo}>
                          <div className={styles.assetModel}>{asset.model}</div>
                          <div className={styles.assetMeta}>{asset.meta}</div>
                        </div>
                      </div>
                      <span className={`${styles.statusPill} ${styles[`status_${asset.statusTone}`]}`}>
                        {asset.statusLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="alur-kerja" className={styles.bandSubtle}>
          <div className={styles.container}>
            <div className={styles.sectionHeader}>
              <p className={styles.sectionKicker}>Alur Kerja</p>
              <h2 className={styles.sectionTitle}>Tiga tahap operasional yang jelas</h2>
            </div>

            <div className={styles.workflowGrid}>
              <div className={styles.workflowItem}>
                <span className={styles.workflowNum}>01</span>
                <h3 className={styles.workflowTitle}>Inventarisasi &amp; Label QR</h3>
                <p className={styles.workflowDesc}>
                  Tambahkan perangkat beserta kategori, lokasi, vendor, dan masa garansi; kode aset dan label QR siap cetak dibuat otomatis.
                </p>
              </div>

              <div className={styles.workflowItem}>
                <span className={styles.workflowNum}>02</span>
                <h3 className={styles.workflowTitle}>Serah Terima &amp; Mutasi</h3>
                <p className={styles.workflowDesc}>
                  Assign ke karyawan, kembalikan ke stok, atau transfer antar pemegang dan lokasi dengan jejak riwayat lengkap.
                </p>
              </div>

              <div className={styles.workflowItem}>
                <span className={styles.workflowNum}>03</span>
                <h3 className={styles.workflowTitle}>Maintenance &amp; Pelaporan</h3>
                <p className={styles.workflowDesc}>
                  Tindak lanjuti keluhan dari Portal Karyawan, kelola perbaikan, lalu pratinjau dan unduh laporan ke CSV, XLSX, atau PDF.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="hak-akses" className={styles.sectionWhite}>
          <div className={styles.container}>
            <div className={styles.sectionHeader}>
              <p className={styles.sectionKicker}>Hak Akses</p>
              <h2 className={styles.sectionTitle}>Peran sesuai tanggung jawab tim</h2>
            </div>

            <div className={styles.rolesFrame}>
              <div className={styles.roleCol}>
                <span className={styles.roleCode}>ADMIN</span>
                <h3 className={styles.roleTitle}>Administrator</h3>
                <p className={styles.roleDesc}>
                  Mengelola akun pengguna, master data, penghentian aset (retire), serta meninjau Audit Log seluruh aktivitas sistem.
                </p>
              </div>

              <div className={styles.roleCol}>
                <span className={styles.roleCode}>IT_STAFF</span>
                <h3 className={styles.roleTitle}>Tim Operasional IT</h3>
                <p className={styles.roleDesc}>
                  Mengelola inventaris harian, assign/return/transfer, menindaklanjuti tiket maintenance, dan mengekspor laporan aset.
                </p>
              </div>

              <div className={styles.roleCol}>
                <span className={styles.roleCode}>EMPLOYEE</span>
                <h3 className={styles.roleTitle}>Portal Karyawan</h3>
                <p className={styles.roleDesc}>
                  Memantau daftar perangkat pribadi beserta masa garansi dan mengirimkan laporan kerusakan langsung ke tim IT.
                </p>
              </div>
            </div>

            <div className={styles.closingBar}>
              <p className={styles.closingText}>Siap mengelola inventaris IT lebih rapi?</p>
              <Link href={appTargetHref} className={styles.btnPrimary}>
                {isAuthenticated ? appCtaLabel : 'Masuk ke Aplikasi'}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.container} ${styles.footerInner}`}>
          <p className={styles.footerCopy}>
            © 2026{' '}
            <a
              href="https://arsndirio.my.id"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.footerLink}
            >
              arsndirio.my.id
            </a>
          </p>
          <div className={styles.footerLinks}>
            <a href="#alur-kerja" className={styles.footerLink}>Alur Kerja</a>
            <a href="#hak-akses" className={styles.footerLink}>Hak Akses</a>
            <Link href={appTargetHref} className={styles.footerLink}>{appCtaLabel}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
