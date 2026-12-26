import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { ProFormText } from '@ant-design/pro-components';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { AdminEditPage } from './AdminEditPage';
import { AdminFormStep, AdminStepForm } from './AdminStepForm';

it('分步表单保留导航、字段和底部操作，不再展示编辑概览', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <App>
        <AdminEditPage title="活动编辑" onBack={() => undefined}>
          <AdminStepForm<{ name: string; rule: string }>
            steps={[
              { title: '基本信息', fields: ['name'] },
              { title: '活动规则', fields: ['rule'] },
            ]}
          >
            <AdminFormStep index={0}>
              <ProFormText name="name" label="活动名称" />
            </AdminFormStep>
            <AdminFormStep index={1}>
              <ProFormText name="rule" label="规则说明" />
            </AdminFormStep>
          </AdminStepForm>
        </AdminEditPage>
      </App>
    </MemoryRouter>,
  );
  expect(html).not.toContain('编辑概览');
  expect(html).not.toContain('<aside');
  expect(html).toContain('基本信息');
  expect(html).toContain('活动规则');
  expect(html).toContain('活动名称');
  expect(html).toContain('规则说明');
  expect(html).toContain('hidden=""');
  expect(html).toContain('下一步');
  expect(html).toContain('ant-pro-footer-bar');
});
