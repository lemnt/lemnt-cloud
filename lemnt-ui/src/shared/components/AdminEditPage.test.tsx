import { renderToStaticMarkup } from 'react-dom/server';
import { ProFormText } from '@ant-design/pro-components';
import { App } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AdminEditPage, AdminEditForm } from './AdminEditPage';

function render(readOnly = false, saving = false) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <App>
        <AdminEditPage title="编辑示例" onBack={() => undefined} saving={saving}>
          <AdminEditForm<{ name: string }>
            initialValues={{ name: '示例' }}
            disabled={readOnly || saving}
            submitter={readOnly ? false : { submitButtonProps: { loading: saving } }}
          >
            <ProFormText name="name" label="名称" rules={[{ required: true }]} />
          </AdminEditForm>
        </AdminEditPage>
      </App>
    </MemoryRouter>,
  );
}

describe('统一编辑框架', () => {
  it('编辑表单拥有原生提交器和底部工具条，提供统一取消入口', () => {
    const html = render();
    expect(html).toContain('ant-pro-footer-bar');
    expect(html).toMatch(/取\s*消/);
    expect(html).toMatch(/保\s*存/);
    expect(html).toContain('返回列表');
    expect(html).toContain('恢复初始内容');
    expect(html).toContain('示例');
  });
  it('只读页保留返回，但不渲染提交操作区', () => {
    const html = render(true);
    expect(html).not.toContain('ant-pro-footer-bar');
    expect(html).toContain('返回列表');
  });
});
