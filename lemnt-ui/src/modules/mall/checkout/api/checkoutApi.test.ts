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
