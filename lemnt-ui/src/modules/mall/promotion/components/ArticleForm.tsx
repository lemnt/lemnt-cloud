import {
  ProForm,
  ProFormDigit,
  ProFormSelect,
  ProFormSwitch,
  ProFormText,
} from '@ant-design/pro-components';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import type { ArticleCategory } from '../api/articleApi';
import { ArticleRichTextEditor } from './ArticleRichTextEditor';

const statusOptions = [
  { label: '启用', value: 0 },
  { label: '停用', value: 1 },
];
const required = [{ required: true }];

export function ArticleForm({
  categories,
  disabled = false,
}: {
  categories: ArticleCategory[];
  disabled?: boolean;
}) {
  return (
    <>
      <FormSection number={1} title="基本信息">
        <div className={formStyles.grid}>
          <ProFormText name="title" label="标题" rules={[{ required: true, max: 200 }]} />
          <ProFormSelect
            name="categoryId"
            label="分类"
            rules={required}
            options={categories.map((value) => ({ label: value.name, value: value.id }))}
          />
          <ProFormText name="spuId" label="关联商品编号" rules={[{ pattern: /^[1-9]\d{0,18}$/ }]} />
          <ProFormText name="author" label="作者" rules={[{ max: 100 }]} />
          <ProFormText name="picUrl" label="封面地址" rules={[{ max: 500 }]} />
          <ProFormText name="introduction" label="摘要" rules={[{ max: 500 }]} />
        </div>
      </FormSection>
      <FormSection number={2} title="文章内容">
        <ProForm.Item name="content" label="文章正文" rules={[{ required: true, max: 60000 }]}>
          <ArticleRichTextEditor disabled={disabled} />
        </ProForm.Item>
      </FormSection>
      <FormSection number={3} title="发布与推荐">
        <div className={formStyles.grid}>
          <ProFormDigit
            name="sort"
            label="排序"
            min={0}
            fieldProps={{ precision: 0 }}
            rules={required}
          />
          <ProFormSelect name="status" label="状态" options={statusOptions} rules={required} />
          <ProFormSwitch name="recommendHot" label="热门推荐" />
          <ProFormSwitch name="recommendBanner" label="轮播推荐" />
        </div>
      </FormSection>
    </>
  );
}
