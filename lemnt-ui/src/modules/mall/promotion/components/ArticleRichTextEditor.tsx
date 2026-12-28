import { useEffect, useRef, useState } from 'react';
import { App, Alert, Button, Input, Space } from 'antd';
import DOMPurify from 'dompurify';
import type Quill from 'quill';
import 'quill/dist/quill.snow.css';
import styles from './articleRichTextEditor.module.css';

interface ArticleRichTextEditorProps {
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  uploadImage?: (file: File) => Promise<string>;
  onUploadState?: (busy: boolean) => void;
}

function safeHtml(value: string) {
  return DOMPurify.sanitize(value, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'style'],
    FORBID_ATTR: ['srcdoc'],
  });
}

/** 视觉编辑器仅在浏览器挂载；未修改的历史正文保持原文，编辑后的 HTML 在提交前受字段约束。 */
export function ArticleRichTextEditor({
  value = '',
  onChange,
  disabled = false,
  uploadImage,
  onUploadState,
}: ArticleRichTextEditorProps) {
  const { message } = App.useApp();
  const chooser = useRef<HTMLInputElement>(null);
  const [sourceMode, setSourceMode] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const quill = useRef<Quill | null>(null);
  const raw = useRef(value);
  const change = useRef(onChange);
  const disabledRef = useRef(disabled);

  useEffect(() => {
    change.current = onChange;
    disabledRef.current = disabled;
    quill.current?.enable(!disabled);
  }, [onChange, disabled]);

  useEffect(() => {
    if (raw.current === value) return;
    raw.current = value;
    quill.current?.clipboard.dangerouslyPasteHTML(safeHtml(value), 'silent');
  }, [value]);

  useEffect(() => {
    if (sourceMode || !host.current) return;
    const container = document.createElement('div');
    const parent = host.current;
    parent.append(container);
    let cancelled = false;
    void import('quill')
      .then(({ default: QuillEditor }) => {
        if (cancelled) return;
        const editor = new QuillEditor(container, {
          theme: 'snow',
          readOnly: disabledRef.current,
          placeholder: uploadImage ? '输入商品详情，可插入商品图片' : '输入商品文章正文',
          modules: {
            history: { userOnly: true },
            toolbar: [
              [{ header: [1, 2, 3, false] }],
              ['bold', 'italic', 'underline', 'strike'],
              [{ list: 'ordered' }, { list: 'bullet' }],
              [{ align: [] }],
              ['blockquote', 'link', 'clean'],
            ],
          },
        });
        quill.current = editor;
        if (uploadImage && !/<[a-z][^>]*>/i.test(raw.current))
          editor.setText(raw.current, 'silent');
        else editor.clipboard.dangerouslyPasteHTML(safeHtml(raw.current), 'silent');
        editor.on('text-change', () => {
          const html = safeHtml(editor.root.innerHTML);
          raw.current = html;
          change.current?.(html);
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
      quill.current?.off('text-change');
      quill.current = null;
      parent.replaceChildren();
    };
  }, [sourceMode, uploadImage]);

  return (
    <Space orientation="vertical" className={styles.editor}>
      {uploadImage && !sourceMode && (
        <>
          <Button disabled={disabled || loadFailed} onClick={() => chooser.current?.click()}>
            插入图片
          </Button>
          <input
            type="file"
            hidden
            ref={chooser}
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              const editor = quill.current;
              if (!file || !editor || disabled) return;
              const index = editor.getSelection()?.index ?? editor.getLength() - 1;
              onUploadState?.(true);
              try {
                const url = await uploadImage(file);
                if (editor === quill.current) {
                  editor.insertEmbed(index, 'image', url);
                  editor.setSelection(index + 1, 0);
                }
              } catch (error) {
                message.error(error instanceof Error ? error.message : String(error));
              } finally {
                onUploadState?.(false);
              }
            }}
          />
        </>
      )}
      {!uploadImage && (
        <Button
          size="small"
          onClick={() => setSourceMode((v) => !v)}
          disabled={disabled && !sourceMode}
        >
          {sourceMode ? '切换可视化编辑' : '查看/编辑 HTML 源码'}
        </Button>
      )}
      {loadFailed && !sourceMode && !uploadImage && (
        <Alert type="warning" title="富文本编辑器加载失败，可切换 HTML 源码继续编辑" />
      )}
      {sourceMode || (loadFailed && uploadImage) ? (
        <Input.TextArea
          aria-label={uploadImage ? '图文详情 HTML' : '文章正文 HTML'}
          value={value}
          readOnly={disabled}
          autoSize={{ minRows: 12, maxRows: 32 }}
          onChange={(event) => {
            raw.current = event.target.value;
            onChange?.(event.target.value);
          }}
        />
      ) : (
        <div ref={host} className={styles.visual} />
      )}
      <span className={styles.count}>
        {uploadImage
          ? new TextEncoder().encode(value).length + '/65535 字节'
          : value.length + '/60000'}
      </span>
    </Space>
  );
}
