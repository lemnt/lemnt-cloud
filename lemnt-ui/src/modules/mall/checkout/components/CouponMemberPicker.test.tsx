import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { CouponMemberPicker } from './CouponMemberPicker';
const { access } = vi.hoisted(() => ({ access: { value: false } }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: () => access.value }),
}));
function render(value?: string) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <CouponMemberPicker value={value} />
    </QueryClientProvider>,
  );
}
it('发券专员无会员查询权限时保留已知编号发放能力', () => {
  access.value = false;
  expect(render('9007199254740993')).toContain('仅可输入已知会员编号');
  expect(render('9007199254740993')).toContain('9007199254740993');
});
it('有会员查询权限时提供昵称与手机号真实查询入口', () => {
  access.value = true;
  const html = render();
  expect(html).toContain('搜索目标会员');
  expect(html).toContain('查询');
  expect(html).not.toContain('没有会员查询权限');
});
