import { Tag } from 'antd';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { Article, ArticleCategory } from '../api/articleApi';
import { ArticleContentPreview, ArticleCoverPreview } from './ArticleContentPreview';

export function ArticleDetails({
  value,
  categories,
}: {
  value: Article;
  categories: ArticleCategory[];
}) {
  return (
    <AdminDetailTabs
      defaultActiveKey="view-0"
      items={[
        {
          key: 'view-0',
          label: '基本信息',
          forceRender: true,
          children: (
            <AdminDetailStack>
              <AdminDetailSection
                title="基本信息"
                items={[
                  { key: 'title', label: '标题', children: value.title, span: 'filled' },
                  {
                    key: 'category',
                    label: '分类',
                    children:
                      categories.find((option) => option.id === value.categoryId)?.name ??
                      value.categoryId,
                  },
                  { key: 'spu', label: '关联商品编号', children: value.spuId },
                  { key: 'author', label: '作者', children: value.author },
                  {
                    key: 'pic',
                    label: '封面',
                    children: <ArticleCoverPreview url={value.picUrl} title={value.title} />,
                    span: 'filled',
                  },
                  {
                    key: 'introduction',
                    label: '摘要',
                    children: value.introduction,
                    span: 'filled',
                  },
                ]}
              />
            </AdminDetailStack>
          ),
        },
        {
          key: 'view-1',
          label: '发布与推荐',
          forceRender: true,
          children: (
            <AdminDetailStack>
              <AdminDetailSection
                title="发布与推荐"
                items={[
                  {
                    key: 'status',
                    label: '状态',
                    children: (
                      <Tag color={value.status === 0 ? 'green' : undefined}>
                        {value.status === 0 ? '启用' : '停用'}
                      </Tag>
                    ),
                  },
                  { key: 'sort', label: '排序', children: value.sort },
                  { key: 'browse', label: '浏览次数', children: value.browseCount },
                  { key: 'hot', label: '热门推荐', children: value.recommendHot ? '是' : '否' },
                  {
                    key: 'banner',
                    label: '轮播推荐',
                    children: value.recommendBanner ? '是' : '否',
                  },
                ]}
              />
            </AdminDetailStack>
          ),
        },
        {
          key: 'view-2',
          label: '文章内容',
          forceRender: true,
          children: (
            <AdminDetailStack>
              <AdminDetailSection title="文章内容">
                <ArticleContentPreview html={value.content} />
              </AdminDetailSection>
            </AdminDetailStack>
          ),
        },
      ]}
    />
  );
}
