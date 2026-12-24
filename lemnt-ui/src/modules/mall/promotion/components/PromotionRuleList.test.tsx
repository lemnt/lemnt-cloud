import { ProForm, ProFormText } from '@ant-design/pro-components';
import { App } from 'antd';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PromotionRuleList } from './PromotionRuleList';

function render(rules: { limit: string }[]) {
  return renderToStaticMarkup(
    <App>
      <ProForm initialValues={{ rules }} submitter={false}>
        <PromotionRuleList name="rules" label="满减阶梯" rowTitle="阶梯" creatorText="添加阶梯">
          <ProFormText name="limit" label="门槛金额" rules={[{ required: true }]} />
        </PromotionRuleList>
      </ProForm>
    </App>,
  );
}

it('重复条目保持数组字段与独立行标题，最少保留一条', () => {
  const single = render([{ limit: '100' }]);
  expect(single).toContain('aria-label="阶梯 1"');
  expect(single).toContain('value="100"');
  expect(single).toContain('添加阶梯');
  expect(single).not.toContain('aria-label="删除阶梯 1"');

  const multiple = render([{ limit: '100' }, { limit: '200' }]);
  expect(multiple).toContain('aria-label="阶梯 1"');
  expect(multiple).toContain('aria-label="阶梯 2"');
  expect(multiple).toContain('aria-label="删除阶梯 1"');
  expect(multiple).toContain('aria-label="删除阶梯 2"');
  expect(multiple).toContain('value="100"');
  expect(multiple).toContain('value="200"');
  expect(multiple.match(/门槛金额/g)?.length).toBeGreaterThanOrEqual(2);
});
