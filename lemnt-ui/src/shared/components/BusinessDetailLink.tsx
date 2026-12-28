import { lazy, Suspense, useState, useContext, type ReactNode } from 'react';
import { Link, UNSAFE_LocationContext, useLocation, useNavigate } from 'react-router-dom';
import { findRoute } from '@/router/menu';
import { resolvePageTrail } from '@/router/pageTrail';
import { useSession } from '@/stores/userStore';
import { usePermission } from '@/shared/hooks/usePermission';
import type { MenuRoute } from '@/router/menu';
import styles from './adminDetailLink.module.css';

const targets = {
  order: {
    path: '/trade/order/detail',
    param: 'orderNo',
    perms: ['trade:fulfillment:list', 'trade:fulfillment:query'],
  },
  orderId: {
    path: '/trade/order/detail',
    param: 'orderId',
    perms: ['trade:fulfillment:list', 'trade:fulfillment:query'],
  },
  afterSale: {
    path: '/trade/refund/detail',
    param: 'refundNo',
    perms: ['trade:after-sale:list', 'trade:after-sale:query'],
  },
  payment: {
    path: '/trade/payment/detail',
    param: 'paymentNo',
    perms: ['trade:payment:list', 'trade:payment:query'],
  },
  paymentRefund: {
    path: '/trade/payment-refund/detail',
    param: 'refundNo',
    perms: ['trade:payment-refund:list', 'trade:payment-refund:query'],
  },
  member: { path: '/member/user/detail', param: 'id', perms: ['member:user:query'] },
  recharge: {
    path: '/trade/wallet-recharge/detail',
    param: 'rechargeNo',
    perms: ['trade:wallet-recharge:list', 'trade:wallet-recharge:query'],
  },
  wallet: {
    path: '/trade/wallet/detail',
    param: 'memberId',
    perms: ['trade:wallet:list', 'trade:wallet:query'],
  },
  couponTemplate: { path: '/mall/coupon/edit', param: 'id', perms: ['mall:coupon-template:list'] },
  spu: { path: '/mall/spu/detail', param: 'id', perms: ['product:spu:list', 'product:spu:query'] },
} as const;

export type BusinessTarget = keyof typeof targets;

export function validBusinessKey(target: BusinessTarget, value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (
    target === 'member' ||
    target === 'spu' ||
    target === 'wallet' ||
    target === 'couponTemplate' ||
    target === 'orderId'
  )
    return /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
  return (
    value.length > 0 &&
    value.length <= 40 &&
    value !== '.' &&
    value !== '..' &&
    value.trim() === value &&
    !/[\\/?#]/.test(value) &&
    !Array.from(value).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
  );
}

export function businessDetailPath(
  target: BusinessTarget,
  value: unknown,
  menus: MenuRoute[],
  can: (permission: string) => boolean,
): string | undefined {
  const entry = targets[target];
  if (
    !validBusinessKey(target, value) ||
    !entry.perms.every(can) ||
    !resolvePageTrail(menus, entry.path).length
  )
    return undefined;
  const params = new URLSearchParams({ [entry.param]: value });
  if (target === 'couponTemplate') params.set('view', '1');
  return entry.path + '?' + params;
}

/** 支付可能对应商城订单、钱包充值或外部业务，未知业务编号不猜测所属实体。 */
export function paymentOrderTarget(value: string): BusinessTarget | undefined {
  if (/^RC[0-9A-F]{32}$/.test(value)) return 'recharge';
  if (/^TR[0-9A-F]{24}$/.test(value)) return 'order';
  return undefined;
}
export function paymentAfterSaleTarget(value: string): BusinessTarget | undefined {
  if (/^RC[0-9A-F]{32}$/.test(value)) return 'recharge';
  if (/^RF[0-9a-f]{32}$/.test(value)) return 'afterSale';
  return undefined;
}

const QuickPanel = lazy(() => import('@/modules/BusinessQuickPanel'));
interface BusinessDetailLinkProps {
  target?: BusinessTarget;
  value: string | null | undefined;
  children?: ReactNode;
  labelText?: string;
}

/** 只对有真实编号、读权限且已授权菜单的对象生成站内链接。 */
export function BusinessDetailLink({
  target,
  value,
  children,
  labelText,
}: BusinessDetailLinkProps) {
  const menus = useSession((state) => state.menus);
  const { can } = usePermission();
  const location = useContext(UNSAFE_LocationContext)?.location;
  const to = target && businessDetailPath(target, value, menus, can);
  const label = children ?? (value || '—');
  const [opened, setOpened] = useState<string>();
  const preview =
    target === 'member' ||
    target === 'order' ||
    target === 'orderId' ||
    target === 'spu' ||
    target === 'recharge' ||
    target === 'payment' ||
    target === 'paymentRefund';
  const accessibleLabel = labelText ?? (typeof label === 'string' ? label : value);
  if (!to || !location) return <>{label}</>;
  // 普通点击就地预览，组合键和新标签页保留原详情链接。
  return (
    <>
      <Link
        className={styles.link}
        to={to}
        title={accessibleLabel ?? undefined}
        aria-label={`查看关联详情：${accessibleLabel}`}
        state={{ businessOrigin: location.pathname }}
        onClick={(event) => {
          event.stopPropagation();
          if (
            preview &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            !event.shiftKey &&
            event.button === 0
          ) {
            event.preventDefault();
            setOpened(to);
          }
        }}
      >
        {label}
      </Link>
      {preview && opened === to && value && (
        <Suspense fallback="加载中…">
          <QuickPanel
            target={target}
            value={value}
            path={to}
            onClose={() => setOpened(undefined)}
          />
        </Suspense>
      )}
    </>
  );
}

/** 仅在由站内关联入口进入且来源仍有授权时走历史返回；直接深链仍返回本业务列表。 */
export function useBusinessBack(fallback: string) {
  const location = useLocation();
  const navigate = useNavigate();
  const menus = useSession((state) => state.menus);
  const { can } = usePermission();
  const source = location.state?.businessOrigin;
  const sourceTarget = Object.values(targets).find((value) => value.path === source);
  const sourceRoute = typeof source === 'string' ? findRoute(menus, source) : undefined;
  const fromBusiness =
    typeof source === 'string' &&
    source.startsWith('/') &&
    !source.startsWith('//') &&
    (sourceTarget
      ? sourceTarget.perms.every(can) && resolvePageTrail(menus, source).length > 0
      : Boolean(sourceRoute?.component && !sourceRoute.meta?.link));
  return {
    back: () => {
      if (fromBusiness) void navigate(-1);
      else void navigate(fallback);
    },
    backText: fromBusiness ? '返回来源' : '返回列表',
  };
}
