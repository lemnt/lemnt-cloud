import { useMemo, useRef, useState } from 'react';
import {
  AppstoreOutlined,
  EyeOutlined,
  PlusOutlined,
  ArrowDownOutlined,
  ArrowUpOutlined,
  CopyOutlined,
  DeleteOutlined,
  HolderOutlined,
  UndoOutlined,
  RedoOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Space,
  Tag,
  Typography,
} from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import { updateDiyPageProperty } from '../../api/diyApi';
import type { DiyPage } from '../../types';
import { DiyComponentPreview } from './DiyComponentPreview';
import { DraftImageContext } from './DraftImagePicker';
import { draftImages } from './diyMedia';
import { DiyPropertyPanel } from './DiyPropertyPanel';
import {
  appendDiyComponent,
  commitDiyHistory,
  copyDiyComponent,
  diyComponentLabel,
  moveDiyComponent,
  parseDiyProperty,
  redoDiyHistory,
  removeDiyComponent,
  serializeDiyDocument,
  undoDiyHistory,
  updateDiyProperty,
  validateDiyDocument,
  DIY_BASIC_COMPONENT_TYPES,
  DIY_BUSINESS_COMPONENT_TYPES,
  MAX_DIY_COMPONENTS,
  MAX_DIY_PROPERTY_LENGTH,
} from './diyDocument';
import type { DiyDocument, DiyHistory, DiyKnownComponentType, DiyRecord } from './diyDocument';
import styles from './diyDesigner.module.css';

interface DiyDesignerProps {
  page: DiyPage;
  editable: boolean;
  onBack: () => void;
}

function readInitial(raw: string): {
  document?: DiyDocument;
  error?: string;
  normalization: boolean;
} {
  try {
    const document = parseDiyProperty(raw);
    return {
      document,
      normalization: JSON.stringify(JSON.parse(raw)) !== serializeDiyDocument(document),
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error), normalization: false };
  }
}

function ValidationList({ messages }: { messages: string[] }) {
  return (
    <ul className={styles.validationList}>
      {messages.map((message, index) => (
        <li key={index}>{message}</li>
      ))}
    </ul>
  );
}

export function DiyDesigner({ page, editable, onBack }: DiyDesignerProps) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [initial] = useState(() => readInitial(page.property));
  const [history, setHistory] = useState<DiyHistory | undefined>(() =>
    initial.document ? { past: [], present: initial.document, future: [] } : undefined,
  );
  const [savedText, setSavedText] = useState(() =>
    initial.document ? serializeDiyDocument(initial.document) : page.property,
  );
  const [normalization, setNormalization] = useState(initial.normalization);
  const [selectedKey, setSelectedKey] = useState(initial.document?.components[0]?.key);
  const [draggingKey, setDraggingKey] = useState<string>();
  const [dragTarget, setDragTarget] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [jsonMode, setJsonMode] = useState<'backup' | 'import'>();
  const [importText, setImportText] = useState('');
  const lock = useRef(false);
  const save = useMutation({ mutationFn: (text: string) => updateDiyPageProperty(page.id, text) });
  const guard = useStandaloneEditGuard(save.isPending || uploading);
  const document = history?.present;
  const images = useMemo(
    () => (document && editable ? draftImages(document) : []),
    [document, editable],
  );
  const serialized = document ? serializeDiyDocument(document) : page.property;
  const dirty = serialized !== savedText;
  const validation = document ? validateDiyDocument(document) : undefined;
  const selected = document?.components.find((component) => component.key === selectedKey);
  const busy = save.isPending || uploading;
  const disabled = !editable || busy;

  function applyHistory(next: DiyHistory, preferred = selectedKey) {
    if (disabled) return;
    setHistory(next);
    setSelectedKey(
      next.present.components.some((component) => component.key === preferred)
        ? preferred
        : next.present.components[0]?.key,
    );
    if (serializeDiyDocument(next.present) === savedText) guard.markSaved();
    else guard.markDirty();
  }

  function change(next: DiyDocument, preferred = selectedKey) {
    if (!history || disabled) return;
    applyHistory(commitDiyHistory(history, next), preferred);
  }

  function add(type: DiyKnownComponentType) {
    if (!document) return;
    const next = appendDiyComponent(document, type);
    change(next, next.components.at(-1)?.key);
  }

  function importJson() {
    if (disabled) return;
    try {
      const next = parseDiyProperty(importText);
      if (history) change(next);
      else applyHistory({ past: [], present: next, future: [] }, next.components[0]?.key);
      setJsonMode(undefined);
      message.success('已导入草稿，未提交服务器');
    } catch (error) {
      message.error(error instanceof Error ? error.message : String(error));
    }
  }

  async function saveDraft() {
    if (!editable || !document || lock.current || busy || (!dirty && !normalization)) return;
    const result = validateDiyDocument(document);
    if (result.errors.length) {
      message.error(result.errors[0]);
      return;
    }
    lock.current = true;
    guard.markDirty();
    try {
      await save.mutateAsync(serialized);
      setSavedText(serialized);
      setNormalization(false);
      guard.markSaved();
      queryClient.setQueryData(['diy', 'page', page.id], { ...page, property: serialized });
      try {
        await queryClient.invalidateQueries({ queryKey: ['diy', 'pages'] }, { throwOnError: true });
      } catch {
        message.warning('草稿已保存，列表刷新失败，请重新加载');
        return;
      }
      message.success('草稿已保存，尚未发布');
    } catch (error) {
      if (!dirty) guard.markSaved();
      message.error(String(error));
    } finally {
      lock.current = false;
    }
  }

  const preview = document?.components.length ? (
    document.components.map((component) => (
      <DiyComponentPreview key={component.key} component={component} />
    ))
  ) : (
    <Empty description="当前草稿尚无组件" />
  );
  return (
    <AdminEditPage
      title={`${editable ? '装修设计' : '装修草稿预览'} · ${page.name}`}
      subTitle={editable ? '保存草稿不等于发布' : '预览尚未发布的页面内容'}
      onBack={onBack}
      saving={busy}
      wide
      extra={
        <Space wrap>
          {editable && (
            <Button
              icon={<EyeOutlined />}
              disabled={!document || busy}
              onClick={() => setPreviewOpen(true)}
            >
              预览草稿
            </Button>
          )}
          {editable && (
            <Button
              type="primary"
              loading={save.isPending}
              disabled={
                busy ||
                !document ||
                (!dirty && !normalization) ||
                Boolean(validation?.errors.length)
              }
              onClick={() => void saveDraft()}
            >
              保存草稿
            </Button>
          )}
        </Space>
      }
    >
      {guard.dialog}
      <div className={styles.designer}>
        <div className={styles.toolbar}>
          <Space wrap>
            {editable && (
              <>
                <Button
                  icon={<UndoOutlined />}
                  disabled={!history?.past.length || disabled}
                  onClick={() => history && applyHistory(undoDiyHistory(history))}
                >
                  撤销
                </Button>
                <Button
                  icon={<RedoOutlined />}
                  disabled={!history?.future.length || disabled}
                  onClick={() => history && applyHistory(redoDiyHistory(history))}
                >
                  重做
                </Button>
              </>
            )}
            <Button disabled={busy} onClick={() => setJsonMode('backup')}>
              查看 JSON
            </Button>
            {editable && (
              <Button
                disabled={disabled}
                onClick={() => {
                  setImportText(serialized);
                  setJsonMode('import');
                }}
              >
                导入 JSON
              </Button>
            )}
            {editable ? (
              <Tag color={dirty ? 'orange' : normalization ? 'blue' : 'default'}>
                {dirty ? '有未保存修改' : normalization ? '旧配置待规范化保存' : '草稿未修改'}
              </Tag>
            ) : (
              <Tag>只读草稿</Tag>
            )}
          </Space>
          <Typography.Text type="secondary">
            {document?.components.length ?? '—'}/{MAX_DIY_COMPONENTS} 组件 · {serialized.length}/
            {MAX_DIY_PROPERTY_LENGTH} 字
          </Typography.Text>
        </div>
        {!document ? (
          <Space orientation="vertical" className={styles.itemStack}>
            <Alert
              type="error"
              title="旧页面配置无法无损转换"
              description={`${initial.error ?? '配置格式异常'}。原始内容未修改，可查看 JSON${editable ? ' 并手工修正后导入' : ''}。`}
            />
            <Input.TextArea aria-label="原始装修属性" value={page.property} readOnly rows={12} />
          </Space>
        ) : (
          <>
            {!!validation?.errors.length && (
              <Alert
                type="error"
                title="草稿配置有误，暂不能保存"
                description={<ValidationList messages={validation.errors} />}
              />
            )}
            {!!validation?.warnings.length && (
              <Alert
                type="warning"
                title="发布前仍需处理以下配置；草稿可保存"
                description={<ValidationList messages={validation.warnings} />}
              />
            )}
            {!editable ? (
              <div className={styles.previewCanvas}>
                <div className={styles.phone}>
                  <div className={styles.phoneHeader}>{page.name}</div>
                  <div className={styles.phoneBody}>{preview}</div>
                </div>
              </div>
            ) : (
              <div className={styles.layout}>
                <Card title="组件库" size="small" className={styles.library}>
                  <Typography.Text type="secondary">基础组件</Typography.Text>
                  <div className={styles.libraryButtons}>
                    {DIY_BASIC_COMPONENT_TYPES.map((type) => (
                      <Button
                        key={type}
                        disabled={disabled || document.components.length >= MAX_DIY_COMPONENTS}
                        onClick={() => add(type)}
                      >
                        <AppstoreOutlined /> {diyComponentLabel(type)}
                      </Button>
                    ))}
                  </div>
                  <Typography.Text type="secondary">业务组件</Typography.Text>
                  <div className={styles.libraryButtons}>
                    {DIY_BUSINESS_COMPONENT_TYPES.map((type) => (
                      <Button
                        key={type}
                        disabled={disabled || document.components.length >= MAX_DIY_COMPONENTS}
                        onClick={() => add(type)}
                      >
                        <PlusOutlined /> {diyComponentLabel(type)}
                      </Button>
                    ))}
                  </div>
                  <Typography.Text strong>页面结构</Typography.Text>
                  <div className={styles.structure}>
                    {document.components.length ? (
                      document.components.map((component, index) => (
                        <Button
                          key={component.key}
                          type={component.key === selectedKey ? 'primary' : 'text'}
                          disabled={busy}
                          onClick={() => {
                            setSelectedKey(component.key);
                            const target = Array.from(
                              window.document.querySelectorAll<HTMLElement>('[data-diy-component]'),
                            ).find((node) => node.dataset.diyComponent === component.key);
                            target?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                          }}
                        >
                          {index + 1}. {diyComponentLabel(component.id)}
                        </Button>
                      ))
                    ) : (
                      <Typography.Text type="secondary">暂无组件</Typography.Text>
                    )}
                  </div>
                </Card>
                <div className={styles.canvas}>
                  <div className={styles.canvasCaption}>
                    375 px 小程序手机预览 · 点击选中组件{editable ? '，拖拽或上下移动排序' : ''}
                  </div>
                  <div className={styles.phone}>
                    <div className={styles.phoneHeader}>{page.name}</div>
                    <div className={styles.phoneBody}>
                      {!document.components.length && (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={editable ? '从组件库添加第一个组件' : '当前草稿尚无组件'}
                        />
                      )}
                      {document.components.map((component, index) => {
                        const label = diyComponentLabel(component.id);
                        return (
                          <div
                            key={component.key}
                            data-diy-component={component.key}
                            className={`${styles.component} ${selectedKey === component.key ? styles.selected : ''} ${dragTarget === component.key && draggingKey !== component.key ? styles.dragTarget : ''}`}
                            role="group"
                            aria-label={`画布组件 ${index + 1} ${label}`}
                            tabIndex={0}
                            onClick={() => {
                              if (!busy) setSelectedKey(component.key);
                            }}
                            onKeyDown={(event) => {
                              if (
                                !busy &&
                                event.currentTarget === event.target &&
                                (event.key === 'Enter' || event.key === ' ')
                              ) {
                                event.preventDefault();
                                setSelectedKey(component.key);
                              }
                            }}
                            onDragOver={(event) => {
                              if (!disabled && draggingKey) {
                                event.preventDefault();
                                event.dataTransfer.dropEffect = 'move';
                                setDragTarget(component.key);
                              }
                            }}
                            onDrop={(event) => {
                              event.preventDefault();
                              if (draggingKey && !disabled)
                                change(
                                  moveDiyComponent(document, draggingKey, component.key),
                                  draggingKey,
                                );
                              setDraggingKey(undefined);
                              setDragTarget(undefined);
                            }}
                          >
                            <div className={styles.componentToolbar}>
                              {editable && (
                                <Button
                                  type="text"
                                  size="small"
                                  icon={<HolderOutlined />}
                                  title="拖拽排序"
                                  aria-label={`拖拽${label} ${index + 1}`}
                                  disabled={disabled}
                                  draggable={!disabled}
                                  onDragStart={(event) => {
                                    event.dataTransfer.effectAllowed = 'move';
                                    event.dataTransfer.setData('text/plain', component.key);
                                    setDraggingKey(component.key);
                                    setSelectedKey(component.key);
                                  }}
                                  onDragEnd={() => {
                                    setDraggingKey(undefined);
                                    setDragTarget(undefined);
                                  }}
                                />
                              )}
                              <span className={styles.componentName}>
                                {index + 1}. {label}
                              </span>
                              {editable && (
                                <Space size={0}>
                                  <Button
                                    type="text"
                                    size="small"
                                    icon={<ArrowUpOutlined />}
                                    aria-label={`上移${label} ${index + 1}`}
                                    disabled={disabled || index === 0}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      change(
                                        moveDiyComponent(
                                          document,
                                          component.key,
                                          document.components[index - 1].key,
                                        ),
                                        component.key,
                                      );
                                    }}
                                  />
                                  <Button
                                    type="text"
                                    size="small"
                                    icon={<ArrowDownOutlined />}
                                    aria-label={`下移${label} ${index + 1}`}
                                    disabled={disabled || index === document.components.length - 1}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      change(
                                        moveDiyComponent(
                                          document,
                                          component.key,
                                          document.components[index + 1].key,
                                        ),
                                        component.key,
                                      );
                                    }}
                                  />
                                  <Button
                                    type="text"
                                    size="small"
                                    icon={<CopyOutlined />}
                                    aria-label={`复制${label} ${index + 1}`}
                                    disabled={
                                      disabled || document.components.length >= MAX_DIY_COMPONENTS
                                    }
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      const next = copyDiyComponent(document, component.key);
                                      change(next, next.components[index + 1]?.key);
                                    }}
                                  />
                                  <Popconfirm
                                    title="删除此组件？可撤销"
                                    disabled={disabled}
                                    onConfirm={() =>
                                      change(removeDiyComponent(document, component.key))
                                    }
                                  >
                                    <Button
                                      type="text"
                                      size="small"
                                      danger
                                      icon={<DeleteOutlined />}
                                      aria-label={`删除${label} ${index + 1}`}
                                      disabled={disabled}
                                      onClick={(event) => event.stopPropagation()}
                                    />
                                  </Popconfirm>
                                </Space>
                              )}
                            </div>
                            <div className={styles.componentPreview}>
                              <DiyComponentPreview component={component} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <Card
                  title={selected ? `属性 · ${diyComponentLabel(selected.id)}` : '组件属性'}
                  size="small"
                  className={styles.propertyPanel}
                >
                  <DraftImageContext.Provider value={images}>
                    <DiyPropertyPanel
                      key={selected?.key}
                      component={selected}
                      disabled={disabled}
                      onUploadStart={() => {
                        guard.markDirty();
                        setUploading(true);
                      }}
                      onUploadEnd={(changed) => {
                        setUploading(false);
                        if (!changed && !dirty) guard.markSaved();
                      }}
                      onChange={(property: DiyRecord) =>
                        selected && change(updateDiyProperty(document, selected.key, property))
                      }
                    />
                  </DraftImageContext.Provider>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
      <Modal
        open={previewOpen}
        title={`草稿预览 · ${page.name}`}
        onCancel={() => setPreviewOpen(false)}
        footer={<Button onClick={() => setPreviewOpen(false)}>关闭</Button>}
        width={460}
        destroyOnHidden
      >
        <Alert type="info" title="预览当前编辑内容，不会保存或发布" />
        <div className={styles.previewCanvas}>
          <div className={styles.phone}>
            <div className={styles.phoneHeader}>{page.name}</div>
            <div className={styles.phoneBody}>{preview}</div>
          </div>
        </div>
      </Modal>
      <Modal
        open={jsonMode !== undefined}
        title={jsonMode === 'backup' ? '当前草稿 JSON（只读）' : '导入装修草稿 JSON'}
        onCancel={() => setJsonMode(undefined)}
        onOk={jsonMode === 'import' ? importJson : () => setJsonMode(undefined)}
        okText={jsonMode === 'import' ? '导入为草稿' : '关闭'}
        cancelButtonProps={jsonMode === 'backup' ? { style: { display: 'none' } } : undefined}
        destroyOnHidden
        width={760}
      >
        {jsonMode === 'backup' ? (
          <Input.TextArea aria-label="当前草稿 JSON" readOnly value={serialized} rows={16} />
        ) : (
          <>
            <Alert type="info" title="导入仅替换当前编辑器草稿，不会自动保存或发布。" />
            <Input.TextArea
              aria-label="导入 JSON 内容"
              value={importText}
              rows={16}
              onChange={(event) => setImportText(event.target.value)}
            />
          </>
        )}
      </Modal>
    </AdminEditPage>
  );
}
