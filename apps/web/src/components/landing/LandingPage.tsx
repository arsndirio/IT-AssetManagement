"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/stores/auth-store';
import { BrandLogo } from '@/components/BrandLogo';
import styles from './landing.module.css';

type PreviewTabId = 'assigned' | 'pending' | 'warranty' | 'qr';

function ArrowRightIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4.5 10h11m0 0l-4-4m4 4l-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" className={styles.checkIcon} aria-hidden="true">
      <path d="M5 10.5l3.2 3.2L15 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function QrPatternSvg({ size = 76 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 76 76" fill="none" aria-label="Ilustrasi QR Code Label Aset">
      <rect width="76" height="76" rx="6" fill="#ffffff" />
      <rect x="4" y="4" width="20" height="20" rx="2" stroke="#0f172a" strokeWidth="3.5" />
      <rect x="10" y="10" width="8" height="8" rx="1" fill="#0f172a" />
      <rect x="52" y="4" width="20" height="20" rx="2" stroke="#0f172a" strokeWidth="3.5" />
      <rect x="58" y="10" width="8" height="8" rx="1" fill="#0f172a" />
      <rect x="4" y="52" width="20" height="20" rx="2" stroke="#0f172a" strokeWidth="3.5" />
      <rect x="10" y="58" width="8" height="8" rx="1" fill="#0f172a" />
      <rect x="30" y="6" width="5" height="5" fill="#0f172a" />
      <rect x="39" y="6" width="6" height="5" fill="#0f172a" />
      <rect x="30" y="16" width="9" height="5" fill="#0f172a" />
      <rect x="42" y="16" width="4" height="10" fill="#0f172a" />
      <rect x="6" y="30" width="8" height="5" fill="#0f172a" />
      <rect x="18" y="30" width="6" height="10" fill="#0f172a" />
      <rect x="30" y="30" width="12" height="12" rx="1.5" fill="#0284c7" />
      <rect x="48" y="30" width="6" height="6" fill="#0f172a" />
      <rect x="58" y="30" width="12" height="5" fill="#0f172a" />
      <rect x="6" y="40" width="6" height="6" fill="#0f172a" />
      <rect x="48" y="41" width="10" height="5" fill="#0f172a" />
      <rect x="63" y="40" width="7" height="10" fill="#0f172a" />
      <rect x="30" y="48" width="6" height="12" fill="#0f172a" />
      <rect x="40" y="52" width="10" height="5" fill="#0f172a" />
      <rect x="54" y="54" width="6" height="16" fill="#0f172a" />
      <rect x="64" y="56" width="6" height="6" fill="#0f172a" />
      <rect x="40" y="63" width="10" height="7" fill="#0f172a" />
      <rect x="64" y="66" width="6" height="4" fill="#0f172a" />
    </svg>
  );
}

export function LandingPage() {
  const { isAuthenticated, user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<PreviewTabId>('assigned');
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

  return (
    <div className={styles.page}>
      <div className={styles.backdropGrid} aria-hidden="true" />
      <div className={styles.ambientGlow} aria-hidden="true" />

      {/* ── HEADER ── */}
      <header className={styles.header}>
        <div className={`${styles.container} ${styles.headerInner}`}>
          <BrandLogo href="/" subtitle="Internal Operations" />

          <nav className={styles.navLinks} aria-label="Navigasi utama">
            <a href="#cara-kerja" className={styles.navLink}>Cara Kerja</a>
            <a href="#fitur" className={styles.navLink}>Fitur</a>
            <a href="#peran" className={styles.navLink}>Peran</a>
          </nav>

          <div className={styles.navActions}>
            {isAuthenticated && user && (
              <span className={styles.userChip}>
                <span className={styles.userDot} />
                <span>{user.fullName}</span>
              </span>
            )}
            <Link href={appTargetHref} className={styles.btnPrimary}>
              <span>{appCtaLabel}</span>
              <ArrowRightIcon />
            </Link>
          </div>

          <button
            type="button"
            className={styles.mobileMenuBtn}
            aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              {mobileMenuOpen ? (
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>

        <div className={`${styles.mobileDrawer} ${mobileMenuOpen ? styles.mobileDrawerOpen : ''}`}>
          <a href="#cara-kerja" className={styles.navLink} onClick={() => setMobileMenuOpen(false)}>Cara Kerja</a>
          <a href="#fitur" className={styles.navLink} onClick={() => setMobileMenuOpen(false)}>Fitur</a>
          <a href="#peran" className={styles.navLink} onClick={() => setMobileMenuOpen(false)}>Peran</a>
          <Link href={appTargetHref} className={styles.btnPrimary} onClick={() => setMobileMenuOpen(false)}>
            <span>{appCtaLabel}</span>
            <ArrowRightIcon />
          </Link>
        </div>
      </header>

      <main>
        {/* ── CENTERED MINIMALIST HERO ── */}
        <section className={styles.hero}>
          <div className={styles.container}>
            <div className={styles.heroCenter}>
              <div className={styles.eyebrow}>
                <span className={styles.eyebrowDot} />
                Sistem Manajemen Aset TI Internal
              </div>

              <h1 className={styles.heroTitle}>
                Kelola seluruh <span className={styles.heroAccent}>aset IT</span> perusahaan dengan rapi dan jelas.
              </h1>

              <p className={styles.heroLead}>
                Catat perangkat, pantau pemegang aktif, tindak lanjuti laporan kerusakan, hingga ekspor laporan — semuanya dalam satu workspace yang sederhana.
              </p>

              <div className={styles.heroCtas}>
                <Link href={appTargetHref} className={`${styles.btnPrimary} ${styles.btnPrimaryLg}`}>
                  <span>{isAuthenticated ? appCtaLabel : 'Masuk ke Aplikasi'}</span>
                  <ArrowRightIcon />
                </Link>
                <a href="#cara-kerja" className={styles.btnSecondary}>
                  Lihat Cara Kerja
                </a>
              </div>
            </div>

            {/* ── CLEAN INTERACTIVE PREVIEW ── */}
            <div className={styles.previewShell} aria-label="Pratinjau ringkas sistem">
              <div className={styles.previewTopbar}>
                <div className={styles.previewDots} aria-hidden="true">
                  <span className={styles.previewDot} />
                  <span className={styles.previewDot} />
                  <span className={styles.previewDot} />
                </div>
                <span className={styles.previewRoute}>
                  {activeTab === 'assigned' && 'Aset Dipakai'}
                  {activeTab === 'pending' && 'Notifikasi Maintenance'}
                  {activeTab === 'warranty' && 'Pemantauan Garansi'}
                  {activeTab === 'qr' && 'Label QR Code'}
                </span>
              </div>

              <div className={styles.previewTabs} role="tablist" aria-label="Pratinjau fitur utama">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'assigned'}
                  className={`${styles.previewTab} ${activeTab === 'assigned' ? styles.previewTabActive : ''}`}
                  onClick={() => setActiveTab('assigned')}
                >
                  Aset Dipakai
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pending'}
                  className={`${styles.previewTab} ${activeTab === 'pending' ? styles.previewTabActive : ''}`}
                  onClick={() => setActiveTab('pending')}
                >
                  Laporan Masuk
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'warranty'}
                  className={`${styles.previewTab} ${activeTab === 'warranty' ? styles.previewTabActive : ''}`}
                  onClick={() => setActiveTab('warranty')}
                >
                  Garansi
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'qr'}
                  className={`${styles.previewTab} ${activeTab === 'qr' ? styles.previewTabActive : ''}`}
                  onClick={() => setActiveTab('qr')}
                >
                  Label QR
                </button>
              </div>

              <div className={styles.previewBody} role="tabpanel">
                {activeTab === 'assigned' && (
                  <>
                    <div className={styles.assetHeader}>
                      <div>
                        <span className={styles.assetTag}>AST-2026-001</span>
                        <h2 className={styles.assetModel}>ThinkPad X1 Carbon Gen 11</h2>
                        <div className={styles.assetSerial}>Laptop · Lenovo · Lantai 2</div>
                      </div>
                      <span className={`${styles.statusBadge} ${styles.statusAssigned}`}>
                        <span className={styles.statusDot} />
                        Dipakai
                      </span>
                    </div>

                    <div className={styles.metaGrid}>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Pemegang</div>
                        <div className={styles.metaValue}>Yanti (Dept. ICT)</div>
                      </div>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Lokasi</div>
                        <div className={styles.metaValue}>Head Office - Lt. 2</div>
                      </div>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Garansi</div>
                        <div className={styles.metaValue}>Aktif (2028)</div>
                      </div>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Kondisi</div>
                        <div className={styles.metaValue}>Baik</div>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'pending' && (
                  <>
                    <div className={styles.assetHeader}>
                      <div>
                        <span className={styles.assetTag}>LAPORAN KARYAWAN</span>
                        <h2 className={styles.assetModel}>Dell XPS 15 9530</h2>
                        <div className={styles.assetSerial}>Keluhan: Baterai cepat habis &amp; panas berlebih</div>
                      </div>
                      <span className={`${styles.statusBadge} ${styles.statusPending}`}>
                        <span className={styles.statusDot} />
                        Menunggu Tinjauan IT
                      </span>
                    </div>

                    <div className={styles.metaGrid}>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Pelapor</div>
                        <div className={styles.metaValue}>Budi (Finance)</div>
                      </div>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Status Aset</div>
                        <div className={styles.metaValue}>Tetap di Pemegang</div>
                      </div>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Notifikasi IT</div>
                        <div className={styles.metaValue}>Aktif di Dashboard</div>
                      </div>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Tindakan</div>
                        <div className={styles.metaValue}>Mulai Maintenance</div>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'warranty' && (
                  <>
                    <div className={styles.assetHeader}>
                      <div>
                        <span className={styles.assetTag}>AST-2026-017</span>
                        <h2 className={styles.assetModel}>HP ProBook 440 G10</h2>
                        <div className={styles.assetSerial}>Pantauan otomatis batas klaim garansi perangkat</div>
                      </div>
                      <span className={`${styles.statusBadge} ${styles.statusWarning}`}>
                        <span className={styles.statusDot} />
                        Segera Habis
                      </span>
                    </div>

                    <div className={styles.metaGrid}>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Sisa Garansi</div>
                        <div className={styles.metaValue}>14 Hari Lagi</div>
                      </div>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Kategori Alert</div>
                        <div className={styles.metaValue}>≤ 30 Hari</div>
                      </div>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Vendor</div>
                        <div className={styles.metaValue}>CV Mitra Solusi</div>
                      </div>
                      <div className={styles.metaCell}>
                        <div className={styles.metaLabel}>Rekap Data</div>
                        <div className={styles.metaValue}>Ekspor CSV / XLSX</div>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'qr' && (
                  <>
                    <div className={styles.assetHeader}>
                      <div>
                        <span className={styles.assetTag}>SIAP CETAK</span>
                        <h2 className={styles.assetModel}>Label QR Aset Fisik</h2>
                        <div className={styles.assetSerial}>Tempel di perangkat untuk akses detail instan</div>
                      </div>
                      <span className={`${styles.statusBadge} ${styles.statusAvailable}`}>
                        <span className={styles.statusDot} />
                        Siap Cetak
                      </span>
                    </div>

                    <div className={styles.qrCard}>
                      <QrPatternSvg size={72} />
                      <div>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                          AST-2026-001
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: '#334155', margin: '2px 0' }}>
                          ThinkPad X1 Carbon Gen 11
                        </div>
                        <div style={{ fontSize: 12.5, color: '#64748b' }}>
                          Unduh QR PNG atau cetak langsung dari halaman detail aset.
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── 3-STEP WORKFLOW ── */}
        <section id="cara-kerja" className={styles.section}>
          <div className={styles.container}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionKicker}>Cara Kerja</div>
              <h2 className={styles.sectionTitle}>Tiga langkah sederhana mengelola inventaris IT</h2>
              <p className={styles.sectionDesc}>
                Alur kerja dirancang agar tim IT dan karyawan langsung paham tanpa proses yang berbelit.
              </p>
            </div>

            <div className={styles.stepsGrid}>
              <div className={styles.stepCard}>
                <div className={styles.stepNum}>01</div>
                <h3 className={styles.stepTitle}>Catat &amp; Cetak Label QR</h3>
                <p className={styles.stepDesc}>
                  Tambahkan perangkat lengkap dengan foto, kategori, lokasi, dan masa garansi. Nomor tag dan label QR dibuat otomatis.
                </p>
              </div>

              <div className={styles.stepCard}>
                <div className={styles.stepNum}>02</div>
                <h3 className={styles.stepTitle}>Serah Terima ke Karyawan</h3>
                <p className={styles.stepDesc}>
                  Lakukan Assign, Return, atau Transfer antar karyawan maupun ruangan dengan riwayat perpindahan yang tercatat rapi.
                </p>
              </div>

              <div className={styles.stepCard}>
                <div className={styles.stepNum}>03</div>
                <h3 className={styles.stepTitle}>Pantau Perbaikan &amp; Laporan</h3>
                <p className={styles.stepDesc}>
                  Terima notifikasi keluhan dari Portal Karyawan, kelola tiket perbaikan saat ditangani, lalu unduh rekap CSV, XLSX, atau PDF.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── 2x2 FEATURES ── */}
        <section id="fitur" className={styles.section}>
          <div className={styles.container}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionKicker}>Fitur Utama</div>
              <h2 className={styles.sectionTitle}>Fokus pada kebutuhan operasional sehari-hari</h2>
              <p className={styles.sectionDesc}>
                Semua modul utama tersedia dalam antarmuka yang ringkas dan mudah dicari.
              </p>
            </div>

            <div className={styles.featuresGrid}>
              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M8 20h8M12 16v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </div>
                <h3 className={styles.featureTitle}>Inventaris Aset &amp; Pencarian Cepat</h3>
                <p className={styles.featureDesc}>
                  Kelompokkan perangkat berdasarkan kategori, saring status aset secara instan, dan lihat rincian lengkap lewat halaman detail.
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M14.7 6.3a4 4 0 00-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 005.4-5.4l-2.3 2.3-2-2 2.3-2.3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                  </svg>
                </div>
                <h3 className={styles.featureTitle}>Laporan Kerusakan &amp; Notifikasi IT</h3>
                <p className={styles.featureDesc}>
                  Karyawan melaporkan kendala dari portal mereka; tim IT mendapat peringatan langsung dan menentukan kapan maintenance dimulai.
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                    <path d="M12 8v4l2.5 1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </div>
                <h3 className={styles.featureTitle}>Pemantauan Masa Garansi</h3>
                <p className={styles.featureDesc}>
                  Deteksi otomatis perangkat yang masih bergaransi, akan habis dalam 30 hari, atau sudah kedaluwarsa agar klaim tidak terlewat.
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M7 3h7l5 5v13a1 1 0 01-1 1H7a2 2 0 01-2-2V5a2 2 0 012-2z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                    <path d="M14 3v5h5M9 13h6M9 17h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </div>
                <h3 className={styles.featureTitle}>Ekspor Laporan &amp; Audit Log</h3>
                <p className={styles.featureDesc}>
                  Unduh data inventaris ke format CSV, XLSX, atau PDF sesuai filter yang dibutuhkan, dilengkapi riwayat aktivitas sistem untuk Admin.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ── ROLES ── */}
        <section id="peran" className={styles.section}>
          <div className={styles.container}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionKicker}>Peran Pengguna</div>
              <h2 className={styles.sectionTitle}>Hak akses sesuai tanggung jawab tim</h2>
              <p className={styles.sectionDesc}>
                Setiap pengguna melihat tampilan dan menu yang relevan dengan tugasnya.
              </p>
            </div>

            <div className={styles.rolesGrid}>
              <div className={styles.roleCard}>
                <span className={`${styles.roleTag} ${styles.roleAdmin}`}>ADMIN</span>
                <h3 className={styles.roleTitle}>Administrator</h3>
                <p className={styles.roleDesc}>
                  Kontrol penuh atas akun pengguna, master data, dan pengawasan audit.
                </p>
                <ul className={styles.roleList}>
                  <li className={styles.roleListItem}><CheckIcon /><span>Kelola akun Users, role, &amp; reset password</span></li>
                  <li className={styles.roleListItem}><CheckIcon /><span>Kelola Master Data &amp; tinjau Audit Log</span></li>
                </ul>
              </div>

              <div className={styles.roleCard}>
                <span className={`${styles.roleTag} ${styles.roleStaff}`}>IT STAFF</span>
                <h3 className={styles.roleTitle}>Tim Operasional IT</h3>
                <p className={styles.roleDesc}>
                  Menangani inventaris harian, distribusi perangkat, dan perbaikan aset.
                </p>
                <ul className={styles.roleList}>
                  <li className={styles.roleListItem}><CheckIcon /><span>Catat aset, Assign, Return, &amp; Transfer</span></li>
                  <li className={styles.roleListItem}><CheckIcon /><span>Proses tiket Maintenance &amp; cetak laporan</span></li>
                </ul>
              </div>

              <div className={styles.roleCard}>
                <span className={`${styles.roleTag} ${styles.roleEmployee}`}>EMPLOYEE</span>
                <h3 className={styles.roleTitle}>Portal Karyawan</h3>
                <p className={styles.roleDesc}>
                  Tampilan ringkas untuk memantau perangkat yang sedang digunakan.
                </p>
                <ul className={styles.roleList}>
                  <li className={styles.roleListItem}><CheckIcon /><span>Lihat daftar aset pribadi &amp; masa garansi</span></li>
                  <li className={styles.roleListItem}><CheckIcon /><span>Laporkan kendala perangkat langsung ke tim IT</span></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ── CLOSING CTA ── */}
        <section className={styles.ctaSection}>
          <div className={styles.container}>
            <div className={styles.ctaBox}>
              <h2 className={styles.ctaTitle}>Siap mengelola inventaris IT lebih teratur?</h2>
              <p className={styles.ctaDesc}>
                Masuk dengan akun Anda untuk membuka dashboard operasional atau portal aset karyawan.
              </p>
              <Link href={appTargetHref} className={`${styles.btnPrimary} ${styles.btnPrimaryLg}`}>
                <span>{isAuthenticated ? appCtaLabel : 'Masuk Sekarang'}</span>
                <ArrowRightIcon />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ── FOOTER ── */}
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
            <a href="#cara-kerja" className={styles.footerLink}>Cara Kerja</a>
            <a href="#fitur" className={styles.footerLink}>Fitur</a>
            <a href="#peran" className={styles.footerLink}>Peran</a>
            <Link href={appTargetHref} className={styles.footerLink}>{appCtaLabel}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
