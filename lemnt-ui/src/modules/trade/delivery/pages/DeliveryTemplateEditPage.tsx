import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import {
  ProFormDependency,
  ProFormDigit,
  ProFormList,
  ProFormSelect,
  ProFormText,
  ProFormTreeSelect,
} from '@ant-design/pro-components';
import { Alert, App, Button, Result, Spin, TreeSelect } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdminEditForm, AdminEditPage } from '@/shared/components/AdminEditPage';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import { getAreas, areaOptions } from '@/modules/system/area/api/areaApi';
import * as api from '../api/deliveryApi';
import { DeliveryTemplateDetails } from '../components/DeliveryTemplateDetails';
import styles from './deliveryTemplateEditPage.module.css';

const LIST_PATH = '/trade/delivery-templates';

const DEFAULTS: api.TemplateValues = { name: '', sort: 0, chargeMode: 1, charges: [], frees: [] };

/** 运费模板独立编辑页，计费与包邮规则为可增删的子表。 */
interface DeliveryTemplateEditorProps {
  id?: string;
  viewOnly: boolean;
}

function DeliveryTemplateEditor({ id, viewOnly }: DeliveryTemplateEditorProps) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const cache = useQueryClient();
  const isEditing = id !== undefined;
  const readOnly = viewOnly || (isEditing && !can('trade:delivery-template:update'));
  const allowed =
    can('trade:delivery-template:list') &&
    (isEditing
      ? can('trade:delivery-template:query')
      : !viewOnly && can('trade:delivery-template:create'));
  const back = () => navigate(listPath);
  const detail = useQuery({
    queryKey: ['trade:delivery-template', 'detail', id],
    queryFn: () => api.getTemplate(id ?? ''),
    enabled: isEditing && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const areas = useQuery({
    queryKey: ['areas'],
    queryFn: getAreas,
    enabled: allowed,
  });
  const save = useMutation({
    mutationFn: (values: api.TemplateValues) => api.saveTemplate(id ?? null, values),
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = isEditing ? (readOnly ? '查看运费模板' : '编辑运费模板') : '新增运费模板';
  if (!allowed)
    return (
      <AdminEditPage title={title} wide onBack={back}>
        <Result status="403" title="没有运费模板操作权限" />
      </AdminEditPage>
    );
  if (isEditing && (detail.isFetching || detail.isPending))
    return (
      <AdminEditPage title={title} wide onBack={back} saving={save.isPending}>
        <Spin tip="正在读取模板规则…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (isEditing && detail.isError)
    return (
      <AdminEditPage title={title} wide onBack={back} saving={save.isPending}>
        <Alert
          type="error"
          title="模板规则读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      </AdminEditPage>
    );
  if (isEditing && !detail.data)
    return (
      <AdminEditPage title={title} wide onBack={back} saving={save.isPending}>
        <Result status="404" title="运费模板不存在或已被删除" />
      </AdminEditPage>
    );
  if (readOnly && detail.data)
    return (
      <AdminEditPage title={title} wide onBack={back}>
        <DeliveryTemplateDetails value={detail.data} areas={areas.data ?? []} />
      </AdminEditPage>
    );
  return (
    <AdminEditPage title={title} wide onBack={back} saving={save.isPending}>
      {guard.dialog}
      <AdminEditForm<api.TemplateValues>
        initialValues={detail.data ?? DEFAULTS}
        disabled={readOnly || save.isPending}
        onValuesChange={guard.markDirty}
        onFinish={async (values) => {
          if (save.isPending || readOnly || !allowed) return false;
          if (
            !can(isEditing ? 'trade:delivery-template:update' : 'trade:delivery-template:create')
          ) {
            message.error('没有运费模板保存权限');
            return false;
          }
          if (!areas.isSuccess) {
            message.error('配送地区未读取完成');
            return false;
          }
          try {
            await save.mutateAsync(values);
          } catch (error) {
            message.error(String(error));
            return false;
          }
          guard.markSaved();
          message.success('已保存');
          try {
            await cache.invalidateQueries(
              { queryKey: ['trade:delivery-template'] },
              { throwOnError: true },
            );
          } catch {
            message.warning('操作已成功，刷新失败请重试');
          }
          back();
          return true;
        }}
        submitter={
          readOnly
            ? false
            : {
                searchConfig: { submitText: '保存', resetText: '重置' },
                submitButtonProps: { loading: save.isPending, disabled: !areas.isSuccess },
                resetButtonProps: { disabled: save.isPending },
              }
        }
      >
        <FormSection number={1} title="基本信息" description="计费方式决定首量与续量的数量单位">
          <div className={formStyles.grid}>
            <ProFormText
              name="name"
              label="名称"
              rules={[{ required: true, whitespace: true, max: 100 }]}
            />
            <ProFormDigit
              name="sort"
              label="排序"
              min={0}
              max={2147483647}
              fieldProps={{ precision: 0 }}
              rules={[{ required: true }]}
            />
            <ProFormSelect
              name="chargeMode"
              label="计费方式"
              options={[
                { value: 1, label: '按件' },
                { value: 2, label: '按重量（kg）' },
                { value: 3, label: '按体积（m³）' },
              ]}
              rules={[{ required: true }]}
            />
          </div>
          <ProFormDependency name={['chargeMode']}>
            {({ chargeMode }) => (
              <Alert
                type="info"
                title={`数量单位：${chargeMode === 1 ? '件（整数）' : chargeMode === 2 ? 'kg' : 'm³'}；金额单位为元。切换计费方式后请重新核对规则。`}
              />
            )}
          </ProFormDependency>
          {!readOnly && !areas.isSuccess && (
            <Alert
              type={areas.isError ? 'error' : 'info'}
              title={areas.isError ? '配送地区读取失败，暂不能保存' : '正在读取配送地区…'}
              action={
                areas.isError ? <Button onClick={() => areas.refetch()}>重试</Button> : undefined
              }
            />
          )}
        </FormSection>
        <FormSection
          number={2}
          title="计费区域"
          description="同一地区只能出现在一条计费规则中，首量之后的增量按续费计"
        >
          <ProFormList
            name="charges"
            label="计费区域"
            min={1}
            max={100}
            creatorRecord={{
              areaIds: [],
              startCount: '1',
              extraCount: '1',
              startPrice: '0.00',
              extraPrice: '0.00',
            }}
            creatorButtonProps={
              readOnly || save.isPending ? false : { creatorButtonText: '添加计费区域' }
            }
            alwaysShowItemLabel
            containerClassName={styles.ruleContainer}
            onAfterAdd={guard.markDirty}
            onAfterRemove={guard.markDirty}
            copyIconProps={false}
            deleteIconProps={readOnly || save.isPending ? false : undefined}
          >
            <ProFormText name="id" hidden />
            <div className={styles.chargeFields}>
              <ProFormTreeSelect
                name="areaIds"
                label="配送区域"
                fieldProps={{
                  treeData: areaOptions(areas.data ?? []),
                  treeCheckable: true,
                  showCheckedStrategy: TreeSelect.SHOW_CHILD,
                  showSearch: true,
                  treeNodeFilterProp: 'title',
                  maxTagCount: 'responsive',
                }}
                rules={[{ required: true, type: 'array', min: 1 }]}
              />
              <ProFormText name="startCount" label="首量" rules={[{ required: true }]} />
              <ProFormText name="startPrice" label="首费（元）" rules={[{ required: true }]} />
              <ProFormText name="extraCount" label="续量" rules={[{ required: true }]} />
              <ProFormText name="extraPrice" label="续费（元）" rules={[{ required: true }]} />
            </div>
          </ProFormList>
        </FormSection>
        <FormSection
          number={3}
          title="包邮区域"
          description="数量与金额门槛同时满足时免运费，可留空"
        >
          <ProFormList
            name="frees"
            label="包邮区域"
            max={100}
            creatorRecord={{ areaIds: [], freeCount: 0, freePrice: '0.00' }}
            creatorButtonProps={
              readOnly || save.isPending ? false : { creatorButtonText: '添加包邮区域' }
            }
            alwaysShowItemLabel
            containerClassName={styles.ruleContainer}
            onAfterAdd={guard.markDirty}
            onAfterRemove={guard.markDirty}
            copyIconProps={false}
            deleteIconProps={readOnly || save.isPending ? false : undefined}
          >
            <ProFormText name="id" hidden />
            <div className={styles.freeFields}>
              <ProFormTreeSelect
                name="areaIds"
                label="包邮区域"
                fieldProps={{
                  treeData: areaOptions(areas.data ?? []),
                  treeCheckable: true,
                  showCheckedStrategy: TreeSelect.SHOW_CHILD,
                  showSearch: true,
                  treeNodeFilterProp: 'title',
                  maxTagCount: 'responsive',
                }}
                rules={[{ required: true, type: 'array', min: 1 }]}
              />
              <ProFormDigit
                name="freeCount"
                label="包邮数量门槛"
                min={0}
                max={2147483647}
                fieldProps={{ precision: 0 }}
                rules={[{ required: true }]}
              />
              <ProFormText
                name="freePrice"
                label="包邮金额门槛（元）"
                rules={[{ required: true }]}
              />
            </div>
          </ProFormList>
        </FormSection>
      </AdminEditForm>
    </AdminEditPage>
  );
}

export default function DeliveryTemplateEditPage() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  const viewOnly = params.get('view') === '1';
  return <DeliveryTemplateEditor key={String(id) + '-' + viewOnly} id={id} viewOnly={viewOnly} />;
}
