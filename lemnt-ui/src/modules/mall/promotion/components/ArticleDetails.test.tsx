import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Article, ArticleCategory } from '../api/articleApi';
import { ArticleDetails } from './ArticleDetails';

it('文章只读正文不会执行富文本标签，分类显示真实名称，不使用禁用输入框', () => {
  const categories: ArticleCategory[] = [
    { id: '9007199254740993', name: '真实分类', sort: 0, status: 0 },
  ];
  const article: Article = {
    id: '9007199254740995',
    categoryId: categories[0].id,
    title: '正文测试',
    content: '<script>alert(1)</script>\n<p>正文</p>',
    status: 0,
    sort: 0,
    recommendHot: false,
    recommendBanner: true,
    browseCount: 0,
  };
  const html = renderToStaticMarkup(<ArticleDetails value={article} categories={categories} />);
  expect(html).toContain('真实分类');
  expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  expect(html).not.toContain('<script>alert(1)');
  expect(html).not.toMatch(/<input\b|<textarea\b/);
});
