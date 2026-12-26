import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Article, ArticleCategory } from '../api/articleApi';
import { ArticleDetails } from './ArticleDetails';
import { safeArticleUrl, sanitizeArticlePreview } from './ArticleContentPreview';

it('无 DOM 的服务端渲染以转义文本兜底、显示真实分类和安全封面', () => {
  const categories: ArticleCategory[] = [
    { id: '9007199254740993', name: '真实分类', sort: 0, status: 0 },
  ];
  const article: Article = {
    id: '9007199254740995',
    categoryId: categories[0].id,
    title: '正文测试',
    picUrl: 'https://example.test/cover.jpg',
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
  expect(html).toContain('src="https://example.test/cover.jpg"');
  expect(html).toContain('alt="正文测试 封面"');
  expect(html).not.toContain('<p>正文</p>');
  expect(sanitizeArticlePreview(article.content)).toBeUndefined();
  const unsafe = renderToStaticMarkup(
    <ArticleDetails
      value={{ ...article, picUrl: 'javascript:alert(1)' }}
      categories={categories}
    />,
  );
  expect(unsafe).toContain('封面地址不受支持');
  expect(unsafe).not.toContain('src="javascript:');
  expect(html).not.toMatch(/<input\b|<textarea\b/);
});

it.each([
  'javascript:alert(1)',
  'java\tscript:alert(1)',
  'data:image/svg+xml,<svg />',
  'blob:https://example.test/id',
  'file:///tmp/image.png',
  '//example.test/image.png',
  '/images/image.png',
  'https://username:secret@example.test/image.png',
  'https://',
  'https://example.test/a b.png',
])('拒绝不支持的预览地址 %s', (url) => {
  expect(safeArticleUrl(url)).toBeUndefined();
});

it('只允许无凭证的绝对 HTTP(S) 预览地址', () => {
  expect(safeArticleUrl('https://example.test/cover.jpg')).toBe('https://example.test/cover.jpg');
  expect(safeArticleUrl('http://example.test/logo.png')).toBe('http://example.test/logo.png');
});
