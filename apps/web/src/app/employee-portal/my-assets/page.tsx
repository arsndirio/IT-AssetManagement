"use client";

import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Modal,
  Form,
  Input,
  Skeleton,
  Empty,
  Alert,
  Tag,
  message,
} from 'antd';
import {
  WarningOutlined,
  SearchOutlined,
  LaptopOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DownOutlined,
  UpOutlined,
  HistoryOutlined,
} from '@ant-design/icons';
import AssetPhotoImage from '@/components/AssetPhotoImage';
import { useMyAssets, usePortalNotifications, useReportIssue } from '@/hooks/use-portal';
import {
  describePortalNotification,
  getPortalNoticeKey,
  readDismissedNoticeKeys,
  saveDismissedNoticeKeys,
} from '@/lib/portal-notifications';
import { useAuthStore } from '@/stores/auth-store';
import dayjs from 'dayjs';
import styles from './my-assets.module.css';

const CONDITION_LABELS: Record<string, string> = {
  NEW: 'Baru',
  GOOD: 'Baik',
  FAIR: 'Cukup Baik',
  POOR: 'Kurang Baik',
};

const TAG_COLOR_BY_TONE: Record<'error' | 'warning' | 'success' | 'info', string> = {
  error: 'red',
  warning: 'orange',
  success: 'green',
  info: 'blue',
};

function getWarrantySummary(warrantyExpiry?: string | null) {
  if (!warrantyExpiry) {
    return { text: 'Tidak ada', tone: '#64748b' };
  }
  const expiry = dayjs(warrantyExpiry);
  const daysLeft = expiry.startOf('day').diff(dayjs().startOf('day'), 'day');
  if (daysLeft < 0) {
    return { text: `${expiry.format('DD MMM YYYY')} (Habis)`, tone: '#dc2626' };
  }
  if (daysLeft <= 30) {
    return { text: `${expiry.format('DD MMM YYYY')} (${daysLeft}h)`, tone: '#d97706' };
  }
  return { text: `${expiry.format('DD MMM YYYY')} (Aktif)`, tone: '#047857' };
}

export default function MyAssetsPage() {
  const { user } = useAuthStore();
  const { data: assets, isLoading } = useMyAssets();
  const { data: notifications = [] } = usePortalNotifications();
  const reportMutation = useReportIssue();

  const [searchText, setSearchText] = useState('');
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<any>(null);
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    const syncKeys = () => setDismissedKeys(readDismissedNoticeKeys(user?.id));
    syncKeys();
    window.addEventListener('portal-notices-updated', syncKeys);
    return () => window.removeEventListener('portal-notices-updated', syncKeys);
  }, [user?.id]);

  const assetList = useMemo(() => (Array.isArray(assets) ? assets : []), [assets]);

  const stats = useMemo(() => {
    const total = assetList.length;
    const pendingCount = assetList.filter(
      (a: any) => Array.isArray(a.maintenance) && a.maintenance.length > 0
    ).length;
    const healthyCount = total - pendingCount;
    return { total, healthyCount, pendingCount };
  }, [assetList]);

  const filteredAssets = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return assetList;
    return assetList.filter(
      (item: any) =>
        (item.model || '').toLowerCase().includes(q) ||
        (item.assetTag || '').toLowerCase().includes(q) ||
        (item.serialNumber || '').toLowerCase().includes(q) ||
        (item.category?.name || '').toLowerCase().includes(q) ||
        (item.brand?.name || '').toLowerCase().includes(q)
    );
  }, [assetList, searchText]);

  const activeAlerts = useMemo(
    () =>
      notifications.filter(
        (n) =>
          n.ticketStatus !== 'PENDING' &&
          !dismissedKeys.includes(getPortalNoticeKey(n))
      ),
    [notifications, dismissedKeys]
  );

  const handleDismissNotice = (key: string) => {
    const next = Array.from(new Set([...dismissedKeys, key]));
    saveDismissedNoticeKeys(user?.id, next);
  };

  const handleOpenReport = (asset: any) => {
    setSelectedAsset(asset);
    form.resetFields();
    setIsReportModalOpen(true);
  };

  const handleCloseReport = () => {
    setIsReportModalOpen(false);
    setSelectedAsset(null);
  };

  const handleReportSubmit = (values: { description: string }) => {
    if (!selectedAsset) return;

    reportMutation.mutate(
      {
        assetId: selectedAsset.id,
        description: values.description.trim(),
      },
      {
        onSuccess: () => {
          message.success(
            'Laporan kerusakan terkirim ke Tim IT. Menunggu tindak lanjut peninjauan.'
          );
          handleCloseReport();
        },
        onError: (err: any) => {
          message.error(
            err?.response?.data?.error?.message ||
              err?.response?.data?.message ||
              'Gagal mengirim laporan. Silakan coba lagi.'
          );
        },
      }
    );
  };

  return (
    <div className={styles.page}>
      {/* ── Greeting & Search ── */}
      <div className={styles.topRow}>
        <div>
          <h1 className={styles.greeting}>Halo, {user?.fullName || 'Karyawan'}</h1>
          <p className={styles.subtitle}>
            Pantau perangkat IT yang dipercayakan kepada Anda dan laporkan kendala kapan saja.
          </p>
        </div>

        {assetList.length > 0 && (
          <div className={styles.searchBox}>
            <Input
              placeholder="Cari nama, tag, atau serial..."
              prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              size="middle"
              style={{ borderRadius: 10 }}
            />
          </div>
        )}
      </div>

      {/* ── Peringatan / Update dari Tim IT & Admin ── */}
      {activeAlerts.length > 0 && (
        <div className={styles.noticeStack}>
          {activeAlerts.slice(0, 4).map((item) => {
            const info = describePortalNotification(item);
            const noticeKey = getPortalNoticeKey(item);
            return (
              <Alert
                key={noticeKey}
                type={info.tone}
                showIcon
                closable={item.ticketStatus !== 'IN_PROGRESS'}
                onClose={() => handleDismissNotice(noticeKey)}
                style={{ borderRadius: 12 }}
                message={
                  <span style={{ fontWeight: 700 }}>
                    {item.assetModel}{' '}
                    <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                      ({item.assetTag})
                    </span>{' '}
                    — {info.title}
                  </span>
                }
                description={
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span>{info.description}</span>
                    <span style={{ fontSize: 11.5, opacity: 0.8 }}>
                      Diperbarui {dayjs(item.updatedAt).format('DD MMM YYYY, HH:mm')}
                    </span>
                  </div>
                }
              />
            );
          })}
        </div>
      )}

      {/* ── Summary Stats ── */}
      <div className={styles.summaryGrid}>
        <div className={styles.statCard}>
          <div
            className={styles.statIcon}
            style={{ backgroundColor: '#eff6ff', color: '#0284c7' }}
          >
            <LaptopOutlined />
          </div>
          <div>
            <div className={styles.statLabel}>Aset Dipegang</div>
            <div className={styles.statValue}>{isLoading ? '—' : stats.total}</div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div
            className={styles.statIcon}
            style={{ backgroundColor: '#ecfdf5', color: '#059669' }}
          >
            <CheckCircleOutlined />
          </div>
          <div>
            <div className={styles.statLabel}>Kondisi Normal</div>
            <div className={styles.statValue}>{isLoading ? '—' : stats.healthyCount}</div>
          </div>
        </div>

        <div className={`${styles.statCard} ${stats.pendingCount > 0 ? styles.statCardAlert : ''}`}>
          <div
            className={styles.statIcon}
            style={{ backgroundColor: '#fffbeb', color: '#d97706' }}
          >
            <ClockCircleOutlined />
          </div>
          <div>
            <div className={styles.statLabel}>Menunggu Tinjauan IT</div>
            <div className={styles.statValue}>{isLoading ? '—' : stats.pendingCount}</div>
          </div>
        </div>
      </div>

      {/* ── Asset Card Grid ── */}
      {isLoading ? (
        <div className={styles.cardsGrid}>
          {Array.from({ length: 2 }).map((_, idx) => (
            <div key={idx} className={styles.assetCard}>
              <Skeleton active avatar={{ shape: 'square', size: 56 }} paragraph={{ rows: 4 }} />
            </div>
          ))}
        </div>
      ) : assetList.length === 0 ? (
        <div className={styles.emptyShell}>
          <Empty
            description={
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
                  Belum ada aset aktif yang ditugaskan
                </div>
                <div style={{ fontSize: 13.5, color: '#64748b', maxWidth: 400, margin: '0 auto' }}>
                  Saat ini tidak ada perangkat IT yang tercatat aktif atas nama Anda. Periksa pemberitahuan atau riwayat di bawah jika perangkat baru saja ditangani Tim IT.
                </div>
              </div>
            }
          />
        </div>
      ) : filteredAssets.length === 0 ? (
        <div className={styles.emptyShell}>
          <Empty description={`Tidak ada aset yang cocok dengan "${searchText}".`} />
        </div>
      ) : (
        <div className={styles.cardsGrid}>
          {filteredAssets.map((asset: any) => {
            const pendingTicket =
              Array.isArray(asset.maintenance) && asset.maintenance.length > 0
                ? asset.maintenance[0]
                : null;
            const warrantyInfo = getWarrantySummary(asset.warrantyExpiry);

            return (
              <article key={asset.id} className={styles.assetCard}>
                <div className={styles.cardTop}>
                  <div className={styles.assetIdentity}>
                    <AssetPhotoImage
                      assetId={asset.id}
                      photoUrl={asset.photoUrl}
                      alt={asset.model}
                      width={56}
                      height={56}
                      borderRadius={12}
                      placeholderIconSize={22}
                    />
                    <div className={styles.assetTitleGroup}>
                      <span className={styles.assetTag}>{asset.assetTag}</span>
                      <h2 className={styles.assetName}>{asset.model}</h2>
                      <div className={styles.assetSub}>
                        {[asset.brand?.name, asset.category?.name].filter(Boolean).join(' · ') || 'Perangkat IT'}
                      </div>
                    </div>
                  </div>

                  {pendingTicket ? (
                    <span className={`${styles.statusPill} ${styles.statusPending}`}>
                      <span className={styles.statusDot} />
                      Menunggu IT
                    </span>
                  ) : asset.status === 'UNDER_MAINTENANCE' ? (
                    <span className={`${styles.statusPill} ${styles.statusMaint}`}>
                      <span className={styles.statusDot} />
                      Dalam Servis
                    </span>
                  ) : (
                    <span className={`${styles.statusPill} ${styles.statusAssigned}`}>
                      <span className={styles.statusDot} />
                      Dipakai
                    </span>
                  )}
                </div>

                <div className={styles.metaGrid}>
                  <div className={styles.metaCell}>
                    <div className={styles.metaLabel}>Serial Number</div>
                    <div className={`${styles.metaValue} ${styles.mono}`}>
                      {asset.serialNumber || '—'}
                    </div>
                  </div>
                  <div className={styles.metaCell}>
                    <div className={styles.metaLabel}>Kondisi</div>
                    <div className={styles.metaValue}>
                      {CONDITION_LABELS[asset.condition] || asset.condition || '—'}
                    </div>
                  </div>
                  <div className={styles.metaCell}>
                    <div className={styles.metaLabel}>Tanggal Beli</div>
                    <div className={styles.metaValue}>
                      {asset.purchaseDate ? dayjs(asset.purchaseDate).format('DD MMM YYYY') : '—'}
                    </div>
                  </div>
                  <div className={styles.metaCell}>
                    <div className={styles.metaLabel}>Garansi</div>
                    <div className={styles.metaValue} style={{ color: warrantyInfo.tone }}>
                      {warrantyInfo.text}
                    </div>
                  </div>
                </div>

                {pendingTicket && (
                  <div className={styles.pendingNotice}>
                    <div className={styles.pendingTitle}>
                      <ClockCircleOutlined />
                      <span>Laporan Kerusakan Terkirim</span>
                    </div>
                    <div className={styles.pendingDesc}>“{pendingTicket.problemDesc}”</div>
                    <div className={styles.pendingTime}>
                      Dikirim {dayjs(pendingTicket.createdAt).format('DD MMM YYYY, HH:mm')} · Menunggu tinjauan Tim IT
                    </div>
                  </div>
                )}

                <div className={styles.cardFooter}>
                  {asset.status === 'ASSIGNED' && !pendingTicket ? (
                    <Button
                      danger
                      size="middle"
                      icon={<WarningOutlined />}
                      onClick={() => handleOpenReport(asset)}
                      style={{ borderRadius: 9, fontWeight: 600 }}
                    >
                      Lapor Kerusakan
                    </Button>
                  ) : pendingTicket ? (
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: '#b45309' }}>
                      Sedang menunggu respons IT
                    </span>
                  ) : (
                    <span style={{ fontSize: 12.5, color: '#64748b' }}>Dalam penanganan</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── Riwayat Laporan & Perubahan Status oleh IT/Admin (Collapsible Dropdown) ── */}
      {notifications.length > 0 && (
        <section className={styles.historyPanel} aria-label="Riwayat laporan dan status perangkat">
          <div className={styles.historyHeader}>
            <div className={styles.historyTitleGroup}>
              <HistoryOutlined style={{ color: '#64748b', fontSize: 16 }} />
              <h2 className={styles.historyTitle}>Riwayat Laporan &amp; Status Perangkat</h2>
              <span className={styles.historyCountBadge}>{notifications.length} catatan</span>
            </div>

            <Button
              size="small"
              onClick={() => setHistoryOpen((prev) => !prev)}
              aria-expanded={historyOpen}
              style={{ borderRadius: 8, fontWeight: 500, color: '#334155' }}
            >
              {historyOpen ? (
                <>
                  Tutup Riwayat <UpOutlined style={{ fontSize: 10, marginLeft: 4 }} />
                </>
              ) : (
                <>
                  Lihat Riwayat <DownOutlined style={{ fontSize: 10, marginLeft: 4 }} />
                </>
              )}
            </Button>
          </div>

          {historyOpen && (
            <div className={styles.historyList}>
              {notifications.map((item) => {
                const info = describePortalNotification(item);
                return (
                  <div key={item.id} className={styles.historyItem}>
                    <div className={styles.historyItemTop}>
                      <span style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>
                        {item.assetModel}{' '}
                        <span className={styles.mono} style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
                          ({item.assetTag})
                        </span>
                      </span>
                      <Tag color={TAG_COLOR_BY_TONE[info.tone]} style={{ margin: 0 }}>
                        {info.badge}
                      </Tag>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>
                      {info.title}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.5 }}>
                      {info.description}
                    </div>
                    <div className={styles.historyMeta}>
                      {dayjs(item.updatedAt).format('DD MMM YYYY, HH:mm')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ── Modal Lapor Kerusakan ── */}
      <Modal
        title="Lapor Kerusakan Aset"
        open={isReportModalOpen}
        onCancel={handleCloseReport}
        footer={null}
        width={480}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleReportSubmit} style={{ marginTop: 12 }}>
          <div
            style={{
              marginBottom: 14,
              padding: '12px 14px',
              borderRadius: 10,
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <AssetPhotoImage
              assetId={selectedAsset?.id}
              photoUrl={selectedAsset?.photoUrl}
              alt={selectedAsset?.model || 'Aset'}
              width={44}
              height={44}
              borderRadius={8}
              placeholderIconSize={18}
            />
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', textTransform: 'uppercase' }}>
                Perangkat Dilaporkan
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: '#0f172a' }}>
                {selectedAsset?.model}
              </div>
              <div style={{ fontSize: 12, fontFamily: 'monospace', color: '#64748b' }}>
                {selectedAsset?.assetTag}
              </div>
            </div>
          </div>

          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 14, borderRadius: 10 }}
            message="Laporan Anda akan mengirim notifikasi ke Tim IT. Perangkat tetap tercatat atas nama Anda hingga Tim IT menindaklanjuti."
          />

          <Form.Item
            name="description"
            label={<span style={{ fontWeight: 600 }}>Deskripsi Kendala / Kerusakan</span>}
            rules={[
              { required: true, whitespace: true, message: 'Harap jelaskan masalah yang dialami' },
              { min: 5, message: 'Deskripsi minimal 5 karakter' },
            ]}
          >
            <Input.TextArea
              placeholder="Contoh: Layar berkedip saat digunakan lebih dari 1 jam, atau beberapa tombol keyboard tidak merespons..."
              rows={4}
              style={{ borderRadius: 10 }}
            />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
            <Button onClick={handleCloseReport} disabled={reportMutation.isPending}>
              Batal
            </Button>
            <Button
              type="primary"
              danger
              htmlType="submit"
              loading={reportMutation.isPending}
              disabled={reportMutation.isPending}
              style={{ fontWeight: 600 }}
            >
              Kirim Laporan
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
