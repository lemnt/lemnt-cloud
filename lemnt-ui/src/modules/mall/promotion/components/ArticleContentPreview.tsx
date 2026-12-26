import DOMPurify from 'dompurify';
import { Empty } from 'antd';
import { useMemo, useSyncExternalStore } from 'react';
import styles from './articleContentPreview.module.css';

/** Article previews only load absolute HTTP(S) media and links without credentials. */
export function safeArticleUrl(value?: string | null): string | undefined {
  if (
    !value ||
    /\s/u.test(value) ||
    Array.from(value).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) ||
    !/^https?:\/\//i.test(value)
  ) {
    return undefined;
  }
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

const previewClasses = /^(?:ql-align-(?:center|right|justify)|ql-indent-[1-8]|ql-direction-rtl)$/;

/**
 * Rebuild the displayed fragment, not the persisted article. Never use the raw HTML as an
 * innerHTML fallback: DOMPurify is unsupported in a server environment.
 */
export function sanitizeArticlePreview(html: string): string | undefined {
  if (typeof document === 'undefined' || !DOMPurify.isSupported) return undefined;
  const fragment = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'p',
      'div',
      'br',
      'hr',
      'span',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'strike',
      'sub',
      'sup',
      'ul',
      'ol',
      'li',
      'blockquote',
      'pre',
      'code',
      'a',
      'img',
      'table',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
    ],
    ALLOWED_ATTR: ['href', 'src', 'title', 'alt', 'class', 'data-list', 'colspan', 'rowspan'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  });

  // Limit class names to known rich-text presentation; remote content cannot style the workspace.
  for (const element of fragment.querySelectorAll('[class]')) {
    const classes = Array.from(element.classList).filter((name) => previewClasses.test(name));
    if (classes.length) element.setAttribute('class', classes.join(' '));
    else element.removeAttribute('class');
  }
  for (const anchor of fragment.querySelectorAll('a')) {
    const url = safeArticleUrl(anchor.getAttribute('href'));
    if (url) {
      anchor.setAttribute('href', url);
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    } else {
      anchor.removeAttribute('href');
    }
  }
  for (const image of fragment.querySelectorAll('img')) {
    const url = safeArticleUrl(image.getAttribute('src'));
    if (!url) {
      image.replaceWith(document.createTextNode(image.getAttribute('alt') || '[图片地址不受支持]'));
      continue;
    }
    image.setAttribute('src', url);
    image.setAttribute('loading', 'lazy');
    image.setAttribute('referrerpolicy', 'no-referrer');
  }
  for (const item of fragment.querySelectorAll('[data-list]')) {
    if (
      item.localName !== 'li' ||
      !['ordered', 'bullet', 'checked', 'unchecked'].includes(item.getAttribute('data-list') ?? '')
    ) {
      item.removeAttribute('data-list');
    }
  }
  for (const element of fragment.querySelectorAll('[href]:not(a), [src]:not(img)')) {
    if (element.localName !== 'a') element.removeAttribute('href');
    if (element.localName !== 'img') element.removeAttribute('src');
  }
  const container = document.createElement('div');
  container.append(fragment);
  return container.innerHTML;
}

const subscribeToDom = () => () => undefined;
const getServerDom = () => false;
const getClientDom = () => typeof document !== 'undefined' && DOMPurify.isSupported;

export function ArticleContentPreview({ html }: { html: string }) {
  // During SSR and hydration, render the same escaped text fallback. Browser-only previews
  // sanitize once per article body rather than repeating HTML parsing on every parent render.
  const hasDom = useSyncExternalStore(subscribeToDom, getClientDom, getServerDom);
  const clean = useMemo(() => (hasDom ? sanitizeArticlePreview(html) : undefined), [hasDom, html]);
  if (!html.trim()) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无正文" />;
  if (clean === undefined) return <div className={styles.body}>{html}</div>;
  return (
    <div
      className={styles.body}
      aria-label="正文预览"
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
}

export function ArticleCoverPreview({ url, title }: { url?: string; title: string }) {
  const image = safeArticleUrl(url);
  if (!image) return <span>{url ? '封面地址不受支持' : '—'}</span>;
  return (
    <img
      className={styles.cover}
      src={image}
      alt={`${title} 封面`}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}
