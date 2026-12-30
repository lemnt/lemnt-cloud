import { useRef, useState } from 'react';
import { App, Button, Input, Modal, Popconfirm, Radio } from 'antd';
import { type ActionType, type ProColumns } from '@ant-design/pro-components';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { usePermission } from '@/shared/hooks/usePermission';
import {
  getGiftReceipts,
  retryGift,
  decideGift,
  reconcileHistory,
  giftReasons,
  giftStates,
  type GiftRow,
  type GiftDecision,
} from '../api/giftReceipts';

export default function GiftReceiptsPanel() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const action = useRef<ActionType>(null);
  const [selected, select] = useState<GiftRow | null>(null);
  const [choice, setChoice] = useState<GiftDecision | null>(null);
  const [note, setNote] = useState('');
  const [historyNo, setHistoryNo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!can('mall:coupon:list')) return null;
  const handle = async (run: () => ReturnType<typeof retryGift>) => {
    setBusy(true);
    try {
      const s = await run();
      message.info('处理结果：' + giftStates[s]);
      select(null);
      await action.current?.reload();
    } catch (e) {
      message.error(String(e));
    } finally {
      setBusy(false);
    }
  };
  const columns: ProColumns<GiftRow>[] = [
    {
      title: '来源订单',
      dataIndex: 'orderNo',
      width: 190,
      render: (_, r) => <BusinessDetailLink target="order" value={r.orderNo} />,
    },
    {
      title: '会员',
      dataIndex: 'memberId',
      width: 160,
      search: false,
      render: (_, r) => <BusinessDetailLink target="member" value={r.memberId} />,
    },
    {
      title: '原券模板',
      dataIndex: 'templateId',
      width: 150,
      search: false,
      render: (_, r) => <BusinessDetailLink target="couponTemplate" value={r.templateId} />,
    },
    { title: '张序', dataIndex: 'giftSequence', width: 62, search: false },
    {
      title: '处理状态',
      dataIndex: 'state',
      width: 96,
      valueType: 'select',
      valueEnum: giftStates,
    },
    {
      title: '退款',
      dataIndex: 'refundScope',
      width: 84,
      search: false,
      renderText: (_, r) =>
        ({ NONE: '未记录', PARTIAL: '部分退款', FULL: '全额退款' })[r.refundScope],
    },
    {
      title: '原因 / 核实依据',
      dataIndex: 'reason',
      width: 245,
      search: false,
      ellipsis: true,
      renderText: (_, r) =>
        [r.reason ? (giftReasons[r.reason] ?? r.reason) : null, r.decisionNote]
          .filter(Boolean)
          .join('；') || '—',
    },
    { title: '持券编号', dataIndex: 'couponId', width: 170, search: false },
    { title: '更新时间', dataIndex: 'updateTime', width: 162, search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 104,
      fixed: 'right',
      render: (_, r) => {
        if (
          !can(r.refundScope === 'FULL' ? 'mall:coupon:remove' : 'mall:coupon:issue') ||
          !['PENDING', 'REVIEW'].includes(r.state)
        )
          return [];
        if (['PARTIAL_REFUND', 'HISTORICAL_VERIFY'].includes(r.reason ?? '') && r.decision == null)
          return [
            <Button
              key="decide"
              type="link"
              onClick={() => {
                select(r);
                setChoice(null);
                setNote('');
              }}
            >
              核实权益
            </Button>,
          ];
        return [
          <Popconfirm
            key="retry"
            title={
              r.refundScope === 'FULL'
                ? '重新核对原券并撤回可回收券？'
                : '按原模板当前规则重试签发？'
            }
            onConfirm={() => handle(() => retryGift(r.id, r.refundScope === 'FULL'))}
          >
            <Button type="link" disabled={busy}>
              重新处理
            </Button>
          </Popconfirm>,
        ];
      },
    },
  ];
  return (
    <>
      <AdminProTable<GiftRow>
        fitContent
        rowKey="id"
        headerTitle="活动赠券处理记录"
        actionRef={action}
        toolBarRender={() =>
          can('mall:coupon:issue')
            ? [
                <Button key="history" onClick={() => setHistoryNo('')}>
                  核对历史订单
                </Button>,
              ]
            : []
        }
        columns={columns}
        pagination={{ defaultPageSize: 20, showSizeChanger: true, pageSizeOptions: [20, 50, 100] }}
        onRequestError={(e) => message.error(String(e))}
        request={({ current = 1, pageSize = 20, orderNo, state }) =>
          getGiftReceipts(current, pageSize, orderNo, state)
        }
      />
      <Modal
        title="核对历史订单"
        open={historyNo !== null}
        onCancel={() => setHistoryNo(null)}
        confirmLoading={busy}
        okText="登记核对"
        okButtonProps={{ disabled: !historyNo?.trim() }}
        onOk={async () => {
          if (!historyNo?.trim()) return;
          setBusy(true);
          try {
            const n = await reconcileHistory(historyNo);
            message.info(
              n
                ? '原单有 ' + n + ' 张赠券权益，已登记核对（不代表已签发）'
                : '原支付快照无赠券权益',
            );
            setHistoryNo(null);
            await action.current?.reload();
          } catch (e) {
            message.error(String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>
          只登记这笔订单付款时承诺的券。不会重放整笔订单；未签发的历史权益需逐张填写依据后才能补发。
        </p>
        <Input
          aria-label="历史原订单号"
          placeholder="输入原订单号"
          maxLength={40}
          value={historyNo ?? ''}
          onChange={(e) => setHistoryNo(e.target.value)}
        />
      </Modal>
      <Modal
        title="核实原单赠券权益"
        open={selected != null}
        onCancel={() => select(null)}
        confirmLoading={busy}
        okText="确认结论"
        okButtonProps={{ disabled: !choice || !note.trim() }}
        onOk={() => {
          if (selected && choice) void handle(() => decideGift(selected.id, choice, note));
        }}
      >
        <p>订单：{selected?.orderNo}。结论将记录操作人和依据，不能直接把未签发标为已发。</p>
        <Radio.Group
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
          options={[
            { value: 'KEEP', label: '保留权益，按原模板尝试签发' },
            { value: 'WAIVE', label: '已不符合权益，无需签发' },
          ]}
        />
        <Input.TextArea
          aria-label="核实依据"
          placeholder="填写核实依据（必填）"
          maxLength={240}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Modal>
    </>
  );
}
