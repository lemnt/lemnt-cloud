import { ProductParameterFields } from './ProductParameterFields';
import { checkedParameters, type ProductParameter } from '../productParameters';
import { useEffect, useRef, useState } from 'react';
import {
  ProFormText,
  ProFormTextArea,
  ProFormSelect,
  ProFormDigit,
  ProFormSwitch,
  ProFormRadio,
} from '@ant-design/pro-components';
import { CloseOutlined } from '@ant-design/icons';
import { Alert, App, Button, Form, Typography } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminEditForm, AdminEditPage } from '@/shared/components/AdminEditPage';
import { ArticleRichTextEditor } from '../../promotion/components/ArticleRichTextEditor';
import { uploadCatalogImage } from '../api/catalogImageApi';
import formStyles from '@/shared/components/formSection.module.css';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import { usePermission } from '@/shared/hooks/usePermission';
import {
  createSpu,
  updateSpu,
  getCategoryList,
  getBrandList,
  getDeliveryTemplates,
} from '../api/catalogApi';
import { catalogKeys } from '../hooks/catalogKeys';
import { selectedSpecs, requireWriteSuccess } from '../catalogValidation';
import {
  cartesianSpecs,
  combinationKey,
  groupsFromSkus,
  hasLegacySpecs,
  matrixMatches,
  reconcileSkus,
  skuLabel,
  skuValues,
  type SkuFormValues,
  type SpecGroup,
  type SpecMode,
} from '../skuMatrix';
import type { Spu, SpuCreateRequest, SpuUpdateRequest } from '../types';
import { SkuMatrixFields } from './SkuMatrixFields';
import { CatalogImageInput } from './CatalogImageInput';
import styles from './spuEditor.module.css';

export interface SpuFormValues {
  parameters?: ProductParameter[];
  deliveryTypes: number[];
  deliveryTemplateId?: string;
  code?: string;
  name: string;
  keyword?: string;
  introduction?: string;
  sliderPictures: { url: string }[];
  sort: number;
  virtualSalesCount?: number;
  giveIntegral?: number;
  subCommissionType?: boolean;
  specType: SpecMode;
  categoryId: string;
  brandId?: string;
  description?: string;
  image?: string;
  skus: SkuFormValues[];
}

const STEPS = ['基础信息', '规格库存', '商品详情', '物流设置', '营销设置', '其他设置'];
const STEP_FIELDS: (keyof SpuFormValues)[][] = [
  ['name', 'categoryId', 'brandId', 'introduction', 'image', 'sliderPictures'],
  ['specType', 'skus'],
  ['description', 'parameters'],
  ['deliveryTypes', 'deliveryTemplateId'],
  ['subCommissionType', 'virtualSalesCount', 'giveIntegral'],
  ['code', 'keyword', 'sort'],
];

export function initialSpuValues(value?: Spu): Partial<SpuFormValues> {
  return value
    ? {
        parameters: value.parameters ?? [],
        code: value.code,
        name: value.name,
        keyword: value.keyword ?? '',
        introduction: value.introduction ?? '',
        categoryId: value.categoryId,
        brandId: value.brandId,
        sliderPictures: value.sliderPicUrls.map((url) => ({ url })),
        sort: value.sort ?? 0,
        virtualSalesCount: value.virtualSalesCount ?? undefined,
        giveIntegral: value.giveIntegral ?? undefined,
        subCommissionType: value.subCommissionType ?? false,
        specType:
          value.specType == null
            ? value.skus.some((sku) => sku.specs.length > 0)
              ? 'multiple'
              : 'single'
            : value.specType
              ? 'multiple'
              : 'single',
        deliveryTypes: value.deliveryTypes.length ? value.deliveryTypes : [1],
        deliveryTemplateId: value.deliveryTemplateId ?? undefined,
        description: value.description ?? undefined,
        image: value.image ?? undefined,
        skus: value.skus.map(skuValues),
      }
    : {
        parameters: [],
        deliveryTypes: [1],
        sliderPictures: [],
        sort: 0,
        virtualSalesCount: 0,
        giveIntegral: 0,
        subCommissionType: false,
        specType: 'single',
        skus: [{ stock: 0, specSelections: [] }],
      };
}

export function spuPayload(
  values: SpuFormValues,
  groups: SpecGroup[],
  editing: boolean,
): SpuCreateRequest | SpuUpdateRequest {
  if (!matrixMatches(cartesianSpecs(values.specType, groups), values.skus))
    throw new Error('规格组合与 SKU 表格不一致，请重新生成 SKU');
  if (values.skus.every((row) => row.visible === false)) throw new Error('至少保留一个显示的规格');
  if (values.skus.some((row) => row.visible === false && row.defaultSelected))
    throw new Error('隐藏的规格不能设为默认');
  if (values.skus.filter((row) => row.defaultSelected).length > 1)
    throw new Error('只能选中一个默认规格');
  const codes = new Set<string>();
  // SKU 名称由服务端根据保存时的商品名称和规格字典生成。
  const skus = values.skus.map((row) => {
    const code = row.code?.trim() || undefined;
    if (row.price == null) throw new Error('请填写所有规格的售价');
    if (code && codes.has(code)) throw new Error('SKU 编码重复：' + code);
    if (code) codes.add(code);
    const { specSelections, id, firstBrokeragePrice, secondBrokeragePrice, ...fields } = row;
    return {
      ...fields,
      ...(values.subCommissionType
        ? {
            firstBrokeragePrice: firstBrokeragePrice ?? '0.00',
            secondBrokeragePrice: secondBrokeragePrice ?? '0.00',
          }
        : {}),
      code,
      price: row.price,
      ...(editing && id ? { id } : {}),
      specs: selectedSpecs(specSelections),
    };
  });
  const parameters = checkedParameters(values.parameters);
  const common = {
    ...(editing || parameters.length ? { parameters } : {}),
    deliveryTypes: values.deliveryTypes,
    deliveryTemplateId: values.deliveryTemplateId,
    name: values.name,
    keyword: values.keyword?.trim() || values.name,
    introduction: values.introduction,
    categoryId: values.categoryId,
    brandId: values.brandId,
    sort: values.sort,
    virtualSalesCount: values.virtualSalesCount,
    giveIntegral: values.giveIntegral,
    subCommissionType: values.subCommissionType,
    specType: values.specType === 'multiple',
    sliderPicUrls: values.sliderPictures.map((row) => row.url),
    description: values.description,
    image: values.image?.trim() || values.sliderPictures[0]?.url,
    skus,
  };
  return editing ? common : { ...common, code: values.code?.trim() || undefined };
}

function draftKey(row: SkuFormValues): string {
  return (
    row.id ??
    (hasLegacySpecs(row)
      ? JSON.stringify(row.specSelections)
      : combinationKey(row.specSelections ?? []))
  );
}

export const SPU_REFERENCE_PERMISSIONS = [
  'product:category:list',
  'product:brand:list',
  'trade:delivery-template:query',
  'product:spec:query',
  'product:spec-value:query',
] as const;

/** 草稿编号独立于业务编码，也允许本机非 HTTPS 开发环境。 */
export function createProductDraftNo() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/** 切换页签时保留表单字段，保存时逐页校验并定位错误。 */
export function SpuEditor({
  value,
  initial,
  onBack,
  draftRequestNo,
}: {
  value?: Spu;
  initial: Partial<SpuFormValues>;
  onBack: () => void;
  draftRequestNo?: string;
}) {
  const { can } = usePermission();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [form] = Form.useForm<SpuFormValues>();
  const [step, setStep] = useState(0);
  const [uploads, setUploads] = useState(0);
  const uploadBusy = uploads > 0;
  const uploadState = (busy: boolean) =>
    setUploads((count) => Math.max(0, count + (busy ? 1 : -1)));
  const [groups, setGroups] = useState<SpecGroup[]>(() => groupsFromSkus(initial.skus ?? []));
  const drafts = useRef(new Map<string, SkuFormValues>());
  const inFlight = useRef(false);
  const createRequestNo = useRef<string | null>(null);
  // 版本与确认移除的 SKU 必须来自同一份原始表单快照。
  const [baseline] = useState(value);
  const stepAnchor = useRef<HTMLDivElement>(null);
  const mode = Form.useWatch('specType', form) ?? initial.specType ?? 'single';
  const subCommission = Form.useWatch('subCommissionType', form) ?? initial.subCommissionType;
  const categories = useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: getCategoryList,
    enabled: can('product:category:list'),
  });
  const brands = useQuery({
    queryKey: catalogKeys.brands(),
    queryFn: getBrandList,
    enabled: can('product:brand:list'),
  });
  const templates = useQuery({
    queryKey: ['trade', 'delivery', 'templates', 'simple'],
    queryFn: getDeliveryTemplates,
    enabled: can('trade:delivery-template:query'),
  });
  const save = useMutation({
    mutationFn: async ({
      payload,
      removedSkuIds,
    }: {
      payload: SpuCreateRequest | SpuUpdateRequest;
      removedSkuIds: string[];
    }) => {
      if (baseline) {
        if (baseline.editVersion == null)
          throw new Error('缺少商品编辑版本，请更新服务并重新打开页面');
        requireWriteSuccess(
          (await updateSpu(baseline.id, payload, baseline.editVersion, removedSkuIds)).data,
        );
      } else {
        createRequestNo.current ??= draftRequestNo ?? createProductDraftNo();
        await createSpu(payload as SpuCreateRequest, createRequestNo.current);
      }
    },
  });
  const guard = useStandaloneEditGuard(save.isPending || uploadBusy);
  const canSave =
    can('product:spu:list') &&
    can(value ? 'product:spu:edit' : 'product:spu:add') &&
    (!value || can('product:spu:query')) &&
    SPU_REFERENCE_PERMISSIONS.every(can);
  const referenceError = categories.error ?? brands.error ?? templates.error;
  const referencePending = categories.isFetching || brands.isFetching || templates.isFetching;
  const blocked = !canSave || referencePending || Boolean(referenceError) || uploadBusy;

  useEffect(() => {
    if (!value && templates.data?.length === 1 && !form.isFieldTouched('deliveryTemplateId')) {
      form.setFieldValue('deliveryTemplateId', templates.data[0].id);
    }
  }, [form, templates.data, value]);

  /** 规格选全后刷新组合，未选全时保留当前草稿。 */
  function generate(nextMode: SpecMode, nextGroups: SpecGroup[]) {
    if (
      nextMode === 'multiple' &&
      (!nextGroups.length || nextGroups.some((group) => !group.spec || !group.values.length))
    )
      return;
    try {
      const combinations = cartesianSpecs(nextMode, nextGroups);
      const current = form.getFieldValue('skus') ?? [];
      for (const row of current) drafts.current.set(draftKey(row), row);
      const next = reconcileSkus(combinations, current, [...drafts.current.values()]);
      form.setFieldValue('skus', next);
      form.setFields(
        form
          .getFieldsError()
          .filter((field) => field.name[0] === 'skus')
          .map(({ name }) => ({
            name: name as Parameters<typeof form.setFields>[0][number]['name'],
            errors: [],
            warnings: [],
          })),
      );
      guard.markDirty();
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function goToStep(index: number) {
    setStep(index);
    if (index !== step)
      requestAnimationFrame(() => stepAnchor.current?.scrollIntoView({ block: 'nearest' }));
  }

  async function validateStep(index: number): Promise<boolean> {
    try {
      if (
        index === 1 &&
        !matrixMatches(cartesianSpecs(mode, groups), form.getFieldValue('skus') ?? [])
      )
        throw new Error('请按所选规格生成完整 SKU 组合');
      await form.validateFields(STEP_FIELDS[index], { recursive: true });
      if (index === 1) {
        const rows: SkuFormValues[] = form.getFieldValue('skus') ?? [];
        const codes = rows.map((row: SkuFormValues) => row.code?.trim());
        const duplicate = codes.findIndex((code, i) => Boolean(code) && codes.indexOf(code) !== i);
        if (duplicate >= 0) {
          const name: ['skus', number, 'code'] = ['skus', duplicate, 'code'];
          form.setFields([{ name, errors: ['SKU 编码不能重复'] }]);
          goToStep(index);
          requestAnimationFrame(() => form.scrollToField(name, { focus: true }));
          return false;
        }
      }
      return true;
    } catch (reason) {
      goToStep(index);
      if (reason instanceof Error) message.error(reason.message);
      else {
        message.warning('请检查本步骤必填项与填写格式');
        const failure = reason as { errorFields?: { name: (string | number)[] }[] };
        const first = failure.errorFields?.[0]?.name;
        if (first) setTimeout(() => form.scrollToField(first, { focus: true }), 50);
      }
      return false;
    }
  }

  async function saveAll() {
    if (inFlight.current || save.isPending || blocked) return;
    inFlight.current = true;
    try {
      for (let index = 0; index < STEPS.length; index++) {
        if (!(await validateStep(index))) return;
      }
      const values = form.getFieldsValue(true) as SpuFormValues;
      const payload = spuPayload(values, groups, Boolean(value));
      const retained = new Set(values.skus.map((row) => row.id).filter(Boolean));
      const removed = baseline?.skus.filter((row) => !retained.has(row.id)) ?? [];
      if (removed.length) {
        const approved = await modal.confirm({
          title: `确认移除 ${removed.length} 个原有 SKU？`,
          content: (
            <>
              <Typography.Paragraph>
                保存会移除以下原 SKU，原编码和库存不会转移到新组合；存在库存预占时服务端会拒绝。
              </Typography.Paragraph>
              <div style={{ maxHeight: 200, overflow: 'auto' }}>
                {removed.map((row) => (
                  <div key={row.id}>
                    {row.code} · {skuLabel(skuValues(row).specSelections)} · 库存 {row.stock}
                  </div>
                ))}
              </div>
            </>
          ),
          okText: '确认移除并保存',
          cancelText: '继续编辑',
          okButtonProps: { danger: true },
        });
        if (!approved) return;
      }
      await save.mutateAsync({ payload, removedSkuIds: removed.map((row) => row.id) });
      guard.markSaved();
      message.success('商品已保存');
      try {
        await client.invalidateQueries({ queryKey: catalogKeys.all }, { throwOnError: true });
      } catch {
        message.warning('商品已保存，但列表刷新失败，请重试');
      }
      onBack();
    } catch (reason) {
      const error = reason instanceof Error ? reason.message : String(reason);
      message.error(
        createRequestNo.current
          ? `${error}；再次保存将复用原创建请求，请勿另开草稿重复提交（请求号：${createRequestNo.current}）`
          : error,
      );
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <AdminEditPage
      title={value ? '修改商品' : '新增商品'}
      onBack={onBack}
      saving={save.isPending || uploadBusy}
      wide
    >
      {guard.dialog}
      {!canSave && (
        <Alert type="warning" title="需要商品写入、分类/品牌列表、运费模板及规格字典查询权限" />
      )}
      {referenceError && (
        <Alert
          type="error"
          title="分类、品牌或运费模板加载失败"
          description={String(referenceError)}
          action={
            <Button
              disabled={!canSave}
              onClick={() => {
                void categories.refetch();
                void brands.refetch();
                void templates.refetch();
              }}
            >
              重试
            </Button>
          }
        />
      )}
      <div ref={stepAnchor} className={styles.tabs}>
        {STEPS.map((title, i) => (
          <Button
            key={title}
            type={i === step ? 'primary' : 'text'}
            aria-pressed={i === step}
            onClick={() => goToStep(i)}
          >
            {title}
          </Button>
        ))}
      </div>
      <AdminEditForm<SpuFormValues>
        form={form}
        initialValues={initial}
        disabled={!canSave || save.isPending || uploadBusy}
        onValuesChange={guard.markDirty}
        submitter={{
          render: () => [
            step > 0 && (
              <Button
                key="prev"
                disabled={save.isPending || uploadBusy}
                onClick={() => goToStep(step - 1)}
              >
                上一步
              </Button>
            ),
            step < STEPS.length - 1 && (
              <Button
                key="next"
                disabled={blocked || save.isPending}
                onClick={async () => {
                  if (await validateStep(step)) goToStep(step + 1);
                }}
              >
                下一步
              </Button>
            ),
            <Button
              key="save"
              type="primary"
              disabled={blocked}
              loading={save.isPending}
              onClick={saveAll}
            >
              保存商品
            </Button>,
          ],
        }}
      >
        <section className={formStyles.section} aria-label={STEPS[0]} hidden={step !== 0}>
          <ProFormText
            name="name"
            label="商品名称"
            fieldProps={{ maxLength: 200, showCount: true }}
            rules={[{ required: true, whitespace: true, max: 200 }]}
          />
          <div className={formStyles.grid}>
            <ProFormSelect
              name="categoryId"
              label="分类"
              rules={[{ required: true }]}
              options={categories.data
                ?.filter(
                  (row) =>
                    row.status === 'ENABLED' &&
                    (row.parentId === null ||
                      categories.data?.some(
                        (parent) => parent.id === row.parentId && parent.status === 'ENABLED',
                      )),
                )
                .map((row) => ({ label: row.name, value: row.id }))}
            />
            <ProFormSelect
              name="brandId"
              label="品牌"
              placeholder="无品牌"
              options={brands.data
                ?.filter((row) => row.status === 'ENABLED')
                .map((row) => ({ label: row.name, value: row.id }))}
            />
          </div>
          <ProFormTextArea
            name="introduction"
            label="商品简介"
            rules={[{ max: 128 }]}
            fieldProps={{ rows: 2, showCount: true, maxLength: 128 }}
          />
          <div className={styles.images}>
            <Form.Item name="image" label="商品主图" rules={[{ max: 500 }]}>
              <CatalogImageInput
                label="商品主图"
                thumbnail
                disabled={!canSave || save.isPending || uploadBusy}
                onUploadState={uploadState}
              />
            </Form.Item>
            <Form.List name="sliderPictures">
              {(fields, { add, remove }) => (
                <>
                  {fields.map((field) => (
                    <div key={field.key} className={styles.slide}>
                      <Form.Item
                        name={[field.name, 'url']}
                        label={`轮播图 ${field.name + 1}`}
                        rules={[{ required: true, whitespace: true, max: 500 }]}
                      >
                        <CatalogImageInput
                          thumbnail
                          label={`轮播图 ${field.name + 1}`}
                          disabled={!canSave || save.isPending || uploadBusy}
                          onUploadState={uploadState}
                        />
                      </Form.Item>
                      <Button
                        shape="circle"
                        size="small"
                        icon={<CloseOutlined />}
                        aria-label={`移除轮播图 ${field.name + 1}`}
                        title="移除轮播图"
                        disabled={!canSave || save.isPending || uploadBusy}
                        onClick={() => remove(field.name)}
                      />
                    </div>
                  ))}
                  {fields.length < 5 && (
                    <Form.Item label={`添加轮播图 (${fields.length}/5)`}>
                      <CatalogImageInput
                        thumbnail
                        label="添加轮播图"
                        disabled={!canSave || save.isPending || uploadBusy}
                        onUploadState={uploadState}
                        onChange={(url) => add({ url })}
                      />
                    </Form.Item>
                  )}
                </>
              )}
            </Form.List>
          </div>
        </section>
        <section className={formStyles.section} aria-label={STEPS[1]} hidden={step !== 1}>
          <div className={formStyles.grid}>
            <ProFormRadio.Group
              fieldProps={{
                onChange: (event) => {
                  const next = event.target.value;
                  if (next === 'multiple' && !groups.length) setGroups([{ values: [] }]);
                  generate(next, groups);
                },
              }}
              name="specType"
              label="规格模式"
              options={[
                { label: '单规格', value: 'single' },
                { label: '多规格', value: 'multiple' },
              ]}
              rules={[{ required: true }]}
            />
          </div>
          <SkuMatrixFields
            form={form}
            groups={groups}
            onGroupsChange={(next) => {
              setGroups(next);
              generate(mode, next);
              guard.markDirty();
            }}
            mode={mode}
            onGenerate={() => generate(mode, groups)}
            onDirty={guard.markDirty}
            disabled={!canSave || save.isPending || uploadBusy}
            subCommission={subCommission === true}
            onUploadState={uploadState}
          />
        </section>
        <section className={formStyles.section} aria-label={STEPS[2]} hidden={step !== 2}>
          <ProductParameterFields
            form={form}
            disabled={blocked || save.isPending}
            allowCopy={can('product:spu:query') && can('product:spu:list')}
            onDirty={guard.markDirty}
          />
          <Form.Item
            name="description"
            label="图文详情"
            rules={[
              {
                validator: (_, v) =>
                  new TextEncoder().encode(v ?? '').length > 65535
                    ? Promise.reject(new Error('详情超过 65535 字节，请精简正文'))
                    : Promise.resolve(),
              },
            ]}
          >
            <ArticleRichTextEditor
              disabled={!canSave || save.isPending || uploadBusy}
              uploadImage={uploadCatalogImage}
              onUploadState={uploadState}
            />
          </Form.Item>
        </section>
        <section className={formStyles.section} aria-label={STEPS[3]} hidden={step !== 3}>
          <div className={formStyles.grid}>
            <ProFormSelect
              name="deliveryTypes"
              label="配送方式"
              mode="multiple"
              options={[{ label: '快递配送', value: 1 }]}
              rules={[{ required: true }]}
            />
            <ProFormSelect
              name="deliveryTemplateId"
              label="运费模板"
              showSearch
              placeholder="请选择运费模板"
              rules={[{ required: true }]}
              options={templates.data?.map((row) => ({ label: row.name, value: row.id }))}
            />
          </div>
        </section>
        <section className={formStyles.section} aria-label={STEPS[4]} hidden={step !== 4}>
          <div className={formStyles.grid}>
            <ProFormSwitch
              name="subCommissionType"
              label="单独分佣"
              extra={
                subCommission
                  ? '在规格库存中设置每件固定佣金，留空按 0 元计算。'
                  : '按推广关系和全局一、二级比例分佣。'
              }
            />
            <ProFormDigit
              name="virtualSalesCount"
              label="虚拟展示销量"
              min={0}
              max={2147483647}
              fieldProps={{ precision: 0 }}
            />
            <ProFormDigit
              name="giveIntegral"
              label="每个订单行赠送积分"
              min={0}
              max={2147483647}
              fieldProps={{ precision: 0 }}
            />
          </div>
          {subCommission && (
            <Button
              onClick={() => {
                goToStep(1);
                requestAnimationFrame(() =>
                  form.scrollToField(['skus', 0, 'firstBrokeragePrice'], { focus: true }),
                );
              }}
            >
              设置各规格佣金
            </Button>
          )}
        </section>
        <section className={formStyles.section} aria-label={STEPS[5]} hidden={step !== 5}>
          <div className={formStyles.grid}>
            <ProFormText
              name="code"
              label="SPU 编码"
              disabled={Boolean(value)}
              placeholder="留空自动生成"
              rules={[{ max: 64 }]}
            />
            <ProFormText
              name="keyword"
              label="商品关键字"
              placeholder="默认使用商品名称"
              rules={[{ max: 255 }]}
            />
            <ProFormDigit
              name="sort"
              label="商品排序"
              min={0}
              max={2147483647}
              fieldProps={{ precision: 0 }}
              rules={[{ required: true }]}
            />
          </div>
        </section>
      </AdminEditForm>
    </AdminEditPage>
  );
}
