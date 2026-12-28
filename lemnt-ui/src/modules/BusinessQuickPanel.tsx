import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Descriptions, Drawer, Image, Spin } from 'antd';
import { MemberQuickPanel, MemberQuickLink } from './member/account/components/MemberQuickLink';
import { OrderQuickPanel } from './trade/fulfillment/components/OrderQuickPanel';
import { getOrderReference } from './trade/fulfillment/api/fulfillmentApi';
import { fulfillmentKeys } from './trade/fulfillment/constants';
import { getSpuDetail } from './mall/catalog/api/catalogApi';
import { catalogKeys } from './mall/catalog/hooks/catalogKeys';
import { spuStatusEnum } from './mall/catalog/constants';
import { getPayment, getRefund } from './trade/payment/api/paymentApi';
import { getWalletRecharge } from './trade/payment/api/rechargeApi';
import {
  paymentStates,
  refundStates,
  rechargeStatusEnum,
} from './trade/payment/paymentPresentation';

const titles = {
  spu: '商品',
  payment: '支付单',
  paymentRefund: '退款交易',
  recharge: '充值单',
  orderId: '订单',
};
type Entity = keyof typeof titles;
type Props = {
  target: Entity | 'order' | 'member';
  value: string;
  path: string;
  onClose: () => void;
};

/** 与完整详情共用缓存和编号校验，避免打开抽屉时加载无关的流水或关联列表。 */
function summaryQuery(target: Entity, no: string) {
  switch (target) {
    case 'orderId':
      return {
        queryKey: fulfillmentKeys.orderReference(no),
        queryFn: async () => {
          const row = await getOrderReference(no);
          if (row.orderId !== no) throw Error('订单编号不匹配');
          return row;
        },
      };
    case 'spu':
      return {
        queryKey: catalogKeys.spu(no),
        queryFn: async () => {
          const row = await getSpuDetail(no);
          if (row.id !== no) throw Error('商品编号不匹配');
          return row;
        },
      };
    case 'recharge':
      return {
        queryKey: ['trade:wallet-recharge', 'detail', no],
        queryFn: async () => {
          const row = await getWalletRecharge(no);
          if (row.rechargeNo !== no) throw Error('充值单号不匹配');
          return row;
        },
      };
    default:
      return {
        queryKey: ['trade-payment', target === 'paymentRefund', 'detail', no],
        queryFn: async () => {
          const row = target === 'paymentRefund' ? await getRefund(no) : await getPayment(no);
          if (('refundNo' in row ? row.refundNo : row.paymentNo) !== no)
            throw Error('交易编号不匹配');
          return row;
        },
      };
  }
}
type RecordData = Awaited<ReturnType<ReturnType<typeof summaryQuery>['queryFn']>>;
function Summary({
  target,
  value,
  onClose,
  onDetail,
}: {
  target: Entity;
  value: string;
  onClose: () => void;
  onDetail: () => void;
}) {
  const query = useQuery<RecordData>(summaryQuery(target, value));
  const row = query.data;
  if (row && 'orderId' in row && !('paymentNo' in row) && !query.isError)
    return (
      <OrderQuickPanel order={{ orderNo: row.orderNo }} onClose={onClose} onDetail={onDetail} />
    );
  const fields = !row
    ? null
    : 'skus' in row
      ? {
          商品名称: row.name,
          主图: row.image ? <Image width={88} src={row.image} alt={row.name} /> : '—',
          商品编码: row.code,
          状态: spuStatusEnum[row.status].text,
          '最低售价（元）': row.price,
          可用库存: row.stock,
          规格数量: row.skus.length,
        }
      : 'rechargeNo' in row
        ? {
            会员编号: <MemberQuickLink id={row.memberId} />,
            状态: rechargeStatusEnum[row.status],
            '支付金额（元）': row.payPrice,
            '到账金额（元）': row.totalPrice,
            到账时间: row.paidTime,
          }
        : 'paymentNo' in row
          ? {
              订单编号: row.orderNo,
              状态: 'refundNo' in row ? refundStates[row.status] : paymentStates[row.status],
              渠道: row.channel,
              '金额（元）': row.amount,
              ...('refundNo' in row
                ? { 支付单号: row.paymentNo, 售后单号: row.afterSaleNo }
                : { 渠道流水号: row.channelTradeNo }),
            }
          : null;
  return (
    <Drawer
      open
      title={titles[target] + '快捷查看'}
      size="min(480px, 100vw)"
      onClose={onClose}
      footer={<Button onClick={onDetail}>完整详情</Button>}
    >
      {query.isError ? (
        <Alert
          type="error"
          message="读取失败"
          description={String(query.error)}
          action={<Button onClick={() => void query.refetch()}>重试</Button>}
        />
      ) : fields ? (
        <Descriptions
          column={1}
          items={Object.entries({ 编号: value, ...fields }).map(([label, children]) => ({
            key: label,
            label,
            children: children ?? '—',
          }))}
        />
      ) : (
        <Spin />
      )}
    </Drawer>
  );
}
export default function BusinessQuickPanel({ target, value, path, onClose }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const onDetail = () => {
    onClose();
    navigate(path, { state: { businessOrigin: location.pathname } });
  };
  if (target === 'member') return <MemberQuickPanel id={value} path={path} onClose={onClose} />;
  if (target === 'order')
    return <OrderQuickPanel order={{ orderNo: value }} onClose={onClose} onDetail={onDetail} />;
  return <Summary target={target} value={value} onClose={onClose} onDetail={onDetail} />;
}
