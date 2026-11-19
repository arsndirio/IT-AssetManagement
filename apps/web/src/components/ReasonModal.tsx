"use client";

import React from 'react';
import { Modal, Form, Input, Button } from 'antd';

export interface ReasonModalProps {
  open: boolean;
  title: string;
  description?: string;
  asset?: { assetTag?: string; model?: string } | null;
  label?: string;
  placeholder?: string;
  confirmText?: string;
  danger?: boolean;
  accentColor?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
}

export default function ReasonModal({
  open,
  title,
  description,
  asset,
  label = 'Alasan',
  placeholder = 'Tuliskan alasan minimal 5 karakter...',
  confirmText = 'Konfirmasi',
  danger = false,
  accentColor = '#009CCF',
  loading = false,
  onCancel,
  onConfirm,
}: ReasonModalProps) {
  const [form] = Form.useForm();

  const handleFinish = async (values: { reason: string }) => {
    try {
      await onConfirm(values.reason.trim());
      form.resetFields();
    } catch {
      // Error toast ditangani oleh mutation hook onError agar tidak memicu unhandled rejection
    }
  };

  return (
    <Modal
      title={title}
      open={open}
      onCancel={() => {
        form.resetFields();
        onCancel();
      }}
      footer={null}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        style={{ marginTop: 8 }}
      >
        {asset && (
          <div
            style={{
              marginBottom: 16,
              padding: '10px 14px',
              borderRadius: 6,
              backgroundColor: `${accentColor}12`,
              border: `1px solid ${accentColor}30`,
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: accentColor,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                marginBottom: 4,
              }}
            >
              Aset Dipilih
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>
              {asset.model}
            </div>
            <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>
              {asset.assetTag}
            </div>
          </div>
        )}

        {description && (
          <p style={{ marginTop: 0, marginBottom: 14, fontSize: 13, color: '#53565A' }}>
            {description}
          </p>
        )}

        <Form.Item
          name="reason"
          label={label}
          rules={[
            {
              validator: (_, value) => {
                const trimmed = typeof value === 'string' ? value.trim() : '';
                if (!trimmed) {
                  return Promise.reject(new Error('Alasan wajib diisi'));
                }
                if (trimmed.length < 5) {
                  return Promise.reject(new Error('Alasan minimal 5 karakter'));
                }
                if (trimmed.length > 500) {
                  return Promise.reject(new Error('Alasan maksimal 500 karakter'));
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Input.TextArea
            rows={3}
            maxLength={500}
            showCount
            placeholder={placeholder}
          />
        </Form.Item>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
          <Button
            onClick={() => {
              form.resetFields();
              onCancel();
            }}
          >
            Batal
          </Button>
          <Button
            type="primary"
            danger={danger}
            htmlType="submit"
            loading={loading}
            style={!danger ? { backgroundColor: accentColor, borderColor: accentColor } : undefined}
          >
            {confirmText}
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
