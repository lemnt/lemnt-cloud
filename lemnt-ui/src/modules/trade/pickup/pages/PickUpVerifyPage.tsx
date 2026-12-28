import { useState } from 'react';

import { Alert, App, Button, Card, Descriptions, Input, Result, Space, Popconfirm } from 'antd';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { useMutation } from '@tanstack/react-query';

import { usePermission } from '@/shared/hooks/usePermission';

import { previewPickUp, verifyPickUp } from '../api/pickUpApi';
import type { PickUpOrder } from '../api/pickUpApi';

/** 店员核销台：只按核销码查询与确认，不暴露门店维护能力。 */
export function canVerifyPreview(code: string, preview?: PickUpOrder) {
  return (
    /^\d{8}$/.test(code) &&
    preview?.verifyCode === code &&
    preview.status === 'PAID' &&
    !!preview.storeId
  );
}

export function PickUpVerifyPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<PickUpOrder>();
  const previewMutation = useMutation({ mutationFn: previewPickUp });
  const verifyMutation = useMutation({ mutationFn: verifyPickUp });
  const busy = previewMutation.isPending || verifyMutation.isPending;

  if (!can('trade:fulfillment:query')) {
    return (
      <AdminListPage title="自提核销">
        <Result status="403" title="没有自提核销查询权限" />
      </AdminListPage>
    );
  }

  async function handlePreview() {
    if (!/^\d{8}$/.test(code) || busy || !can('trade:fulfillment:query')) return;
    setPreview(undefined);
    try {
      const value = await previewMutation.mutateAsync(code);
      if (value.verifyCode !== code) throw Error('返回核销码与查询不一致');
      setPreview(value);
    } catch (error) {
      message.error(String(error));
    }
  }

  async function handleVerify() {
    if (busy || !can('trade:fulfillment:update') || !canVerifyPreview(code, preview)) return;
    try {
      const value = await verifyMutation.mutateAsync(code);
      if (
        value.status !== 'COMPLETED' ||
        value.orderNo !== preview?.orderNo ||
        value.verifyCode !== code
      ) {
        setPreview(undefined);
        throw Error('核销未确认，请重新查询订单');
      }
      setPreview(value);
      message.success('核销成功');
    } catch (error) {
      setPreview(undefined);
      message.error(String(error));
    }
  }

  return (
    <AdminListPage title="自提核销">
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <Alert
          title="请先查询会员出示的8位核销码并核对订单和门店；核销后订单立即完成，不可撤销。"
          type="info"
          showIcon
        />
        <Card>
          <Space wrap style={{ maxWidth: '100%' }}>
            <Input
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, ''));
                setPreview(undefined);
              }}
              disabled={busy}
              placeholder="8位核销码"
              maxLength={8}
              style={{ width: 220, maxWidth: '100%' }}
            />
            <Button
              onClick={handlePreview}
              loading={previewMutation.isPending}
              disabled={busy || !/^\d{8}$/.test(code)}
            >
              查询
            </Button>
            <Popconfirm
              title={`确认核销订单 ${preview?.orderNo ?? ''}？`}
              description="核销后立即完成订单，不可撤销。"
              disabled={
                !can('trade:fulfillment:update') || busy || !canVerifyPreview(code, preview)
              }
              onConfirm={handleVerify}
            >
              <Button
                type="primary"
                danger
                disabled={
                  !can('trade:fulfillment:update') || busy || !canVerifyPreview(code, preview)
                }
                loading={verifyMutation.isPending}
              >
                确认核销
              </Button>
            </Popconfirm>
          </Space>
        </Card>
        {preview && (
          <Card title={`订单 ${preview.orderNo}`}>
            <Descriptions column={1}>
              <Descriptions.Item label="订单状态">{preview.status}</Descriptions.Item>
              <Descriptions.Item label="自提门店">{preview.storeName || '-'}</Descriptions.Item>
              <Descriptions.Item label="门店地址">{preview.storeAddress || '-'}</Descriptions.Item>
              <Descriptions.Item label="门店电话">{preview.storePhone || '-'}</Descriptions.Item>
              <Descriptions.Item label="核销码">{preview.verifyCode || '-'}</Descriptions.Item>
            </Descriptions>
          </Card>
        )}
      </Space>
    </AdminListPage>
  );
}
