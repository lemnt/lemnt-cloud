import { useRef, useState } from 'react';
import {
  ProFormText,
  ProFormTextArea,
  ProFormSelect,
  ProFormDigit,
  ProFormSwitch,
} from '@ant-design/pro-components';
import { Alert, App, Button, Form, Steps, Typography } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminEditForm, AdminEditPage } from '@/shared/components/AdminEditPage';
import { FormSection } from '@/shared/components/FormSection';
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
import { SkuMatrixFields, skuViewFor } from './SkuMatrixFields';
import { CatalogImageInput } from './CatalogImageInput';
import { SpuEditorOverview } from './SpuEditorOverview';
import overviewStyles from './spuEditorOverview.module.css';

export interface SpuFormValues {
  deliveryTypes: number[];
  deliveryTemplateId?: string;
  code: string;
  name: string;
  keyword: string;
  introduction: string;
  sliderPictures: { url: string }[];
  sort: number;
  virtualSalesCount?: number;
  giveIntegral?: number;
  subCommissionType?: boolean;
  specType: SpecMode;
  categoryId: string;
  brandId: string;
  description?: string;
  image?: string;
  skus: SkuFormValues[];
}

const STEPS = ['基本信息', '规格与库存', '图片与详情', '配送与营销'];
const STEP_FIELDS: (keyof SpuFormValues)[][] = [
  ['code', 'name', 'keyword', 'introduction', 'categoryId', 'brandId', 'sort'],
  ['specType', 'subCommissionType', 'skus'],
  ['image', 'sliderPictures', 'description'],
  ['deliveryTypes', 'deliveryTemplateId', 'virtualSalesCount', 'giveIntegral'],
];

export function initialSpuValues(value?: Spu): Partial<SpuFormValues> {
  return value
    ? {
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
        subCommissionType: value.subCommissionType,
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
  const codes = new Set<string>();
  const skus = values.skus.map((row) => {
    const code = row.code?.trim();
    if (!code || !row.name?.trim() || row.price == null)
      throw new Error('请填写所有 SKU 的编码、名称和销售价');
    if (codes.has(code)) throw new Error(`SKU 编码重复：${code}`);
    codes.add(code);
    const { specSelections, id, ...fields } = row;
    return {
      ...fields,
      code,
      name: row.name,
      price: row.price,
      ...(editing && id ? { id } : {}),
      specs: selectedSpecs(specSelections),
    };
  });
  const common = {
    deliveryTypes: values.deliveryTypes,
    deliveryTemplateId: values.deliveryTemplateId,
    name: values.name,
    keyword: values.keyword,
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
    image: values.image,
    skus,
  };
  return editing ? common : { ...common, code: values.code };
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

/** Four-step form: keep all registered fields mounted, validate each step and submit once. */
export function SpuEditor({
  value,
  initial,
  onBack,
}: {
  value?: Spu;
  initial: Partial<SpuFormValues>;
  onBack: () => void;
}) {
  const { can } = usePermission();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [form] = Form.useForm<SpuFormValues>();
  const [skuView, setSkuView] = useState(() => skuViewFor(0, 'price'));
  const [step, setStep] = useState(0);
  const [uploads, setUploads] = useState(0);
  const uploadBusy = uploads > 0;
  const uploadState = (busy: boolean) =>
    setUploads((count) => Math.max(0, count + (busy ? 1 : -1)));
  const [groups, setGroups] = useState<SpecGroup[]>(() => groupsFromSkus(initial.skus ?? []));
  const drafts = useRef(new Map<string, SkuFormValues>());
  const inFlight = useRef(false);
  const stepAnchor = useRef<HTMLDivElement>(null);
  const mode = Form.useWatch('specType', form) ?? initial.specType ?? 'single';
  const subCommission = Form.useWatch('subCommissionType', form) ?? initial.subCommissionType;
  const overviewName = Form.useWatch('name', form) ?? initial.name;
  const overviewCode = Form.useWatch('code', form) ?? initial.code;
  const overviewImage = Form.useWatch('image', form) ?? initial.image;
  const overviewRows = Form.useWatch('skus', form) ?? initial.skus ?? [];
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
    mutationFn: async (payload: SpuCreateRequest | SpuUpdateRequest) => {
      if (value) requireWriteSuccess((await updateSpu(value.id, payload)).data);
      else await createSpu(payload as SpuCreateRequest);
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

  function generate() {
    try {
      const combinations = cartesianSpecs(mode, groups);
      const current = form.getFieldValue('skus') ?? [];
      for (const row of current) drafts.current.set(draftKey(row), row);
      const next = reconcileSkus(
        combinations,
        current,
        [...drafts.current.values()],
        form.getFieldValue('name') ?? '',
      );
      form.setFieldValue('skus', next);
      setSkuView(skuViewFor(0, 'price'));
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
      message.success(`已生成 ${next.length} 个 SKU`);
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
        const duplicate = codes.findIndex((code, i) => codes.indexOf(code) !== i);
        if (duplicate >= 0) {
          const name: ['skus', number, 'code'] = ['skus', duplicate, 'code'];
          form.setFields([{ name, errors: ['SKU 编码不能重复'] }]);
          setSkuView(skuViewFor(duplicate, 'code'));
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
        if (first?.[0] === 'skus' && typeof first[1] === 'number') {
          setSkuView(skuViewFor(first[1], String(first[2])));
        }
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
      const removed = value?.skus.filter((row) => !retained.has(row.id)) ?? [];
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
      await save.mutateAsync(payload);
      guard.markSaved();
      message.success('商品已保存');
      try {
        await client.invalidateQueries({ queryKey: catalogKeys.all }, { throwOnError: true });
      } catch {
        message.warning('商品已保存，但列表刷新失败，请重试');
      }
      onBack();
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : String(reason));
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
      <div ref={stepAnchor} className="admin-step-header">
        <Steps
          current={step}
          items={STEPS.map((title) => ({ title }))}
          type="navigation"
          size="small"
        />
      </div>
      <div className={step === 1 ? overviewStyles.matrixGrid : overviewStyles.editorGrid}>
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
              step < STEPS.length - 1 ? (
                <Button
                  key="next"
                  type="primary"
                  disabled={blocked || save.isPending}
                  onClick={async () => {
                    if (await validateStep(step)) goToStep(step + 1);
                  }}
                >
                  下一步
                </Button>
              ) : (
                <Button
                  key="save"
                  type="primary"
                  disabled={blocked}
                  loading={save.isPending}
                  onClick={saveAll}
                >
                  保存商品
                </Button>
              ),
            ],
          }}
        >
          <div hidden={step !== 0}>
            <FormSection
              number={1}
              title="基本信息"
              description="设置商品名称、分类、品牌与搜索信息"
            >
              <div className={formStyles.grid}>
                <ProFormText
                  name="code"
                  label="SPU 编码"
                  disabled={Boolean(value)}
                  rules={[{ required: true, whitespace: true, max: 64 }]}
                />
                <ProFormText
                  name="name"
                  label="商品名称"
                  rules={[{ required: true, whitespace: true, max: 200 }]}
                />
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
                  rules={[{ required: true }]}
                  options={brands.data
                    ?.filter((row) => row.status === 'ENABLED')
                    .map((row) => ({ label: row.name, value: row.id }))}
                />
                <ProFormText
                  name="keyword"
                  label="商品关键字"
                  rules={[{ required: true, whitespace: true, max: 255 }]}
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
              <ProFormTextArea
                name="introduction"
                label="商品简介"
                rules={[{ required: true, whitespace: true, max: 128 }]}
              />
            </FormSection>
          </div>
          <div hidden={step !== 1}>
            <FormSection
              number={2}
              title="规格与库存"
              description="选择规格值后生成 SKU，最多 100 种组合"
            >
              <div className={formStyles.grid}>
                <ProFormSelect
                  name="specType"
                  label="规格模式"
                  options={[
                    { label: '单规格', value: 'single' },
                    { label: '多规格', value: 'multiple' },
                  ]}
                  rules={[{ required: true }]}
                />
                <ProFormSwitch name="subCommissionType" label="按 SKU 固定分佣" />
              </div>
              <SkuMatrixFields
                view={skuView}
                onViewChange={setSkuView}
                form={form}
                groups={groups}
                onGroupsChange={(next) => {
                  setGroups(next);
                  guard.markDirty();
                }}
                mode={mode}
                onGenerate={generate}
                onDirty={guard.markDirty}
                disabled={!canSave || save.isPending || uploadBusy}
                subCommission={subCommission === true}
                onUploadState={uploadState}
              />
            </FormSection>
          </div>
          <div hidden={step !== 2}>
            <FormSection
              number={3}
              title="图片与详情"
              description="商品主图、最多五张轮播图和详情描述"
            >
              <Form.Item name="image" label="主图 URL" rules={[{ max: 500 }]}>
                <CatalogImageInput
                  label="主图 URL"
                  disabled={!canSave || save.isPending || uploadBusy}
                  onUploadState={uploadState}
                />
              </Form.Item>
              <Form.List name="sliderPictures">
                {(fields, { add, remove }) => (
                  <>
                    <Typography.Text strong>商品轮播图</Typography.Text>
                    {fields.map((field) => (
                      <div key={field.key}>
                        <Form.Item
                          name={[field.name, 'url']}
                          label={`图片 URL ${field.name + 1}`}
                          rules={[{ required: true, whitespace: true, max: 500 }]}
                        >
                          <CatalogImageInput
                            label={`轮播图 URL ${field.name + 1}`}
                            disabled={!canSave || save.isPending || uploadBusy}
                            onUploadState={uploadState}
                          />
                        </Form.Item>
                        <Button
                          danger
                          type="link"
                          disabled={!canSave || save.isPending || uploadBusy}
                          onClick={() => remove(field.name)}
                        >
                          移除轮播图
                        </Button>
                      </div>
                    ))}
                    <Button
                      block
                      type="dashed"
                      disabled={!canSave || save.isPending || uploadBusy || fields.length >= 5}
                      onClick={() => add({ url: '' })}
                    >
                      添加轮播图
                    </Button>
                  </>
                )}
              </Form.List>
              <ProFormTextArea
                name="description"
                label="商品描述"
                rules={[{ max: 65535 }]}
                fieldProps={{ autoSize: { minRows: 6, maxRows: 20 } }}
              />
            </FormSection>
          </div>
          <div hidden={step !== 3}>
            <FormSection
              number={4}
              title="配送与营销"
              description="配置配送运费、虚拟销量与赠送积分"
            >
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
                  rules={[{ required: true }]}
                  options={templates.data?.map((row) => ({ label: row.name, value: row.id }))}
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
            </FormSection>
          </div>
        </AdminEditForm>
        <SpuEditorOverview
          name={overviewName}
          code={overviewCode}
          image={overviewImage}
          step={step}
          totalSteps={STEPS.length}
          mode={mode}
          groups={groups}
          rows={overviewRows}
        />
      </div>
    </AdminEditPage>
  );
}
