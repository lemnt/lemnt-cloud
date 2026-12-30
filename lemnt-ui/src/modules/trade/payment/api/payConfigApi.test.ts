import { beforeEach, expect, it, vi } from 'vitest';
import * as api from './payConfigApi';

const { mockedRequest } = vi.hoisted(() => ({ mockedRequest: vi.fn() }));
vi.mock('@/api/request', () => ({ request: mockedRequest }));
beforeEach(() => mockedRequest.mockReset());

const definitions = [
  {
    code: 'WECHAT',
    name: '微信支付',
    selectable: true,
    defaultIcon: 'image',
    fields: ['privateKey', 'mchId', 'appId'].map((key) => ({
      key,
      label: key,
      type: 'text' as const,
      sensitive: key === 'privateKey',
      required: true,
    })),
  },
];
it('支持渠道从后端读取定义且丢弃无关字段', async () => {
  mockedRequest.mockResolvedValue({ data: [{ ...definitions[0], merchantKey: 'ignored' }] });
  expect(await api.getChannels()).toEqual(definitions);
  expect(mockedRequest).toHaveBeenCalledWith({ url: '/trade/admin/payment-channels' });
});
it('动态渠道只提交当前渠道的参数，不回写脱敏值', async () => {
  mockedRequest.mockResolvedValue({ data: true });
  await api.savePayChannel(
    '5',
    {
      code: 'WECHAT',
      alias: '微信',
      status: 0,
      parameters: { privateKey: '********', mchId: '123', hmacSecret: 'unrelated' },
    },
    definitions,
  );
  expect(mockedRequest.mock.calls[0][0].data).toEqual({
    status: 0,
    alias: '微信',
    feeRate: null,
    iconUrl: null,
    customFields: [],
    remark: null,
    orderNotifyUrl: null,
    refundNotifyUrl: null,
    config: '{"mchId":"123"}',
  });
});
it('渠道详情保留大编号并屏蔽意外返回的密钥', async () => {
  mockedRequest.mockResolvedValue({
    data: {
      id: '9223372036854775807',
      code: 'WECHAT',
      status: 0,
      configConfigured: true,
      parameters: { privateKey: 'private', appId: 'wx1' },
    },
  });
  expect(await api.getPayChannel('5', definitions)).toMatchObject({
    id: '9223372036854775807',
    parameters: { privateKey: '********', appId: 'wx1' },
  });
});
it('删除要求服务端明确成功', async () => {
  mockedRequest.mockResolvedValue({ data: false });
  await expect(api.deletePayChannel('5')).rejects.toThrow('未确认');
});

it('扩展字段按配置顺序提交，保留掩码并支持恢复默认图标', async () => {
  const customFields: api.ChannelField[] = [
    { key: 'ext_count', label: '次数', type: 'number', sensitive: false, required: true },
    { key: 'ext_token', label: '口令', type: 'text', sensitive: true, required: false },
  ];
  const data = {
    code: 'WECHAT',
    status: 1 as const,
    customFields,
    iconUrl: 'https://example.test/icon.png',
    parameters: { ext_token: '********', ext_count: '7', ext_removed: 'old' },
  };
  mockedRequest.mockResolvedValue({ data: true });
  await api.savePayChannel('8', data, definitions);
  expect(mockedRequest.mock.calls[0][0].data).toMatchObject({
    customFields,
    iconUrl: data.iconUrl,
    config: '{"ext_count":"7"}',
  });
  await api.savePayChannel('8', { ...data, iconUrl: '' }, definitions);
  expect(mockedRequest.mock.calls[1][0].data.iconUrl).toBeNull();
  mockedRequest.mockResolvedValue({
    data: {
      ...data,
      id: '8',
      configConfigured: true,
      parameters: { ...data.parameters, ext_token: 'hidden' },
    },
  });
  expect((await api.getPayChannel('8', definitions)).parameters).toEqual({
    ext_token: '********',
    ext_count: '7',
  });
});

it('图标随配置上传，支持超过旧地址长度的 PNG，其他地址仍限制为 500 字', async () => {
  const iconUrl = 'data:image/png;base64,' + 'A'.repeat(1024);
  const data = { code: 'WECHAT', status: 1, iconUrl };
  mockedRequest.mockResolvedValue({ data: true });
  await api.savePayChannel('5', data, definitions);
  expect(mockedRequest.mock.calls[0][0].data.iconUrl).toBe(iconUrl);
  await expect(
    api.savePayChannel(
      '5',
      { ...data, iconUrl: 'https://example.org/' + 'a'.repeat(501) },
      definitions,
    ),
  ).rejects.toThrow('渠道图标');
});
