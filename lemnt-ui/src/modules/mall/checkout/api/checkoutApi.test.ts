import { beforeEach, expect, it, vi } from 'vitest';
const { mockedRequest } = vi.hoisted(() => ({ mockedRequest: vi.fn() }));
vi.mock('@/api/request', () => ({ request: mockedRequest }));
beforeEach(() => mockedRequest.mockReset());

it('公开领券设置与模板启用开关分离，默认不推断开放', async () => {
  const api = await import('./checkoutApi');
  mockedRequest.mockResolvedValueOnce({ data: ['3', 7] });
  expect(await api.getPublicCouponTemplates()).toEqual(['3', '7']);
  mockedRequest.mockResolvedValueOnce({ data: true });
  await api.setCouponPublicClaim('3', true);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/mall/admin/coupon-templates/3/public-claim',
    method: 'PUT',
    data: { enabled: true },
  });
  mockedRequest.mockResolvedValueOnce({ data: false });
  await expect(api.setCouponPublicClaim('3', false)).rejects.toThrow('未确认');
});

it('更新模板和删除模板都校验服务端确认，更新保留相对有效期和范围字段', async () => {
  const api = await import('./checkoutApi');
  const payload = {
    code: 'TERM',
    name: '相对券',
    kind: 'FIXED' as const,
    threshold: 0,
    fixedAmount: 3,
    totalCount: -1,
    validFrom: null,
    validUntil: null,
    takeType: 'USER' as const,
    takeLimitCount: 2,
    productScope: 'SPU_IDS' as const,
    productScopeValues: ['11'],
    validityType: 'TERM' as const,
    fixedStartTerm: 1,
    fixedEndTerm: 7,
  };
  mockedRequest.mockResolvedValueOnce({ data: true });
  expect(await api.updateCouponTemplate('3', payload)).toBe(true);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/mall/admin/coupon-templates/3',
    method: 'PUT',
    data: payload,
  });
  mockedRequest.mockResolvedValueOnce({ data: true });
  expect(await api.deleteCouponTemplate('3')).toBe(true);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/mall/admin/coupon-templates/3',
    method: 'DELETE',
  });
});

it('发券预览只读取当前模板；同次提交及查询保留请求编号、精确会员编号和数量', async () => {
  const api = await import('./checkoutApi');
  const templateId = '9223372036854775807';
  const memberId = '9007199254740993';
  const data = {
    requestNo: '80c172dd-adda-4f5e-8856-3738bd554f68',
    templateId,
    templateRuleHash: '2'.repeat(64),
    memberIds: [memberId],
    quantity: 2,
  };
  mockedRequest.mockResolvedValueOnce({
    data: {
      template: {
        id: templateId,
        code: 'ADMIN',
        name: '后台测试券',
        kind: 'FIXED',
        threshold: '0.00',
        fixedAmount: '1.00',
        totalCount: 1,
        issuedCount: 0,
        takeType: 'ADMIN',
        enabled: true,
        takeLimitCount: 4,
        validityType: 'TERM',
        fixedStartTerm: 0,
        fixedEndTerm: 7,
      },
      templateRuleHash: data.templateRuleHash,
    },
  });
  expect((await api.getCouponIssuePreview(templateId)).template.id).toBe(templateId);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/mall/admin/coupon-issuances/preview/' + templateId,
  });
  const result = {
    ...data,
    outcomes: [
      { memberId, couponIds: ['9007199254740994', '9007199254740995'], rejectionReason: null },
    ],
  };
  mockedRequest.mockResolvedValueOnce({ data: result });
  expect(await api.issueCouponBatch(data)).toEqual(result);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/mall/admin/coupon-issuances',
    method: 'POST',
    data,
  });
  mockedRequest.mockResolvedValueOnce({ data: result });
  expect(await api.getCouponIssueResult(data.requestNo)).toEqual(result);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/mall/admin/coupon-issuances/' + data.requestNo,
  });
  mockedRequest.mockResolvedValueOnce({ data: { ...result, templateId: '1' } });
  await expect(api.issueCouponBatch(data)).rejects.toThrow('原批次不符');
});

it('模板按服务端总数分页，指定模板时拒绝其他编号，不把旧全量协议误当新数据', async () => {
  const api = await import('./checkoutApi');
  mockedRequest.mockResolvedValueOnce({ rows: [], total: 1002 });
  const filter = { keyword: '  满减 ', pageNum: 51, pageSize: 20, enabled: true };
  expect(await api.getCouponTemplatePage(filter)).toEqual({ records: [], total: 1002 });
  expect(mockedRequest).toHaveBeenCalledWith({
    url: '/mall/admin/coupon-templates',
    params: { ...filter, keyword: '满减', templateId: undefined },
  });
  mockedRequest.mockResolvedValueOnce({ rows: [], total: 2 });
  await expect(
    api.getCouponTemplatePage({ pageNum: 1, pageSize: 1, templateId: '9007199254740993' }),
  ).rejects.toThrow('编号');
  mockedRequest.mockResolvedValueOnce({ data: [] });
  await expect(api.getCouponTemplatePage(filter)).rejects.toThrow('升级');
});
it('领取记录保留真实时间和赠券来源；旧服务不从规则生效时间推测获取时间', async () => {
  const api = await import('./checkoutApi');
  const base = {
    id: '9223372036854775807',
    templateId: '19',
    memberId: '8',
    status: 'AVAILABLE',
    terms: null,
  };
  mockedRequest.mockResolvedValueOnce({
    rows: [{ ...base, issueSource: 'GIFT', issuedAt: '2026-12-30 15:45:00' }, base],
    total: 2,
  });
  const filters = {
    pageNum: 2,
    pageSize: 20,
    couponName: '礼券',
    issuedFrom: '2026-12-01',
    issuedThrough: '2026-12-30',
  };
  const r = await api.getCouponRecords(filters);
  expect(mockedRequest).toHaveBeenCalledWith({ url: '/mall/admin/coupons', params: filters });
  expect(r.data[0]).toMatchObject({
    id: base.id,
    issueSource: 'GIFT',
    issuedAt: '2026-12-30 15:45:00',
  });
  expect(r.data[1]).toMatchObject({ issueSource: null, issuedAt: null });
});
