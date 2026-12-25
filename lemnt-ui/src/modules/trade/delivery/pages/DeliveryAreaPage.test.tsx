import { expect, it } from 'vitest';
import { flattenDeliveryAreas } from './DeliveryAreaPage';

it('城市数据保留服务端编号、层级和真实全路径', () => {
  expect(
    flattenDeliveryAreas([
      {
        id: 11,
        name: '省',
        children: [{ id: 12, name: '市', children: [{ id: 13, name: '区', children: [] }] }],
      },
    ]),
  ).toEqual([
    { id: 11, name: '省', path: '省', level: 1 },
    { id: 12, name: '市', path: '省 / 市', level: 2 },
    { id: 13, name: '区', path: '省 / 市 / 区', level: 3 },
  ]);
});
