import { AdminEditPage, AdminEditForm } from '@/shared/components/AdminEditPage';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { ArticleDetails } from '../components/ArticleDetails';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import { getArticle, getEnabledArticleCategories, saveArticle } from '../api/articleApi';
import { ArticleForm } from '../components/ArticleForm';
import type { ArticleInput } from '../api/articleApi';

const LIST_PATH = '/mall/promotion/article';
const enabledCategoriesKey = ['mall', 'promotion', 'articles', 'enabledCategories'];
const DEFAULTS: ArticleInput = {
  title: '',
  categoryId: '',
  content: '',
  status: 1,
  sort: 0,
  recommendHot: false,
  recommendBanner: false,
};

function ArticleEditor({ id, viewOnly }: { id?: string; viewOnly: boolean }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const allowed =
    can('mall:promotion:list') &&
    can('mall:promotion:query') &&
    (!!id || (!viewOnly && can('mall:promotion:create')));
  const editable = !viewOnly && (!id || can('mall:promotion:update'));
  const categories = useQuery({
    queryKey: enabledCategoriesKey,
    queryFn: getEnabledArticleCategories,
    enabled: allowed,
    refetchOnWindowFocus: false,
  });
  const detail = useQuery({
    queryKey: ['mall', 'promotion', 'articles', 'detail', id],
    queryFn: () => getArticle(id ?? ''),
    enabled: !!id && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: (values: ArticleInput) =>
      saveArticle({ ...values, spuId: values.spuId?.trim() || undefined }, id),
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = id ? (editable ? '编辑文章' : '查看文章') : '新增文章';
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );
  if (!allowed) return <Result status="403" title="没有文章操作权限" extra={back} />;
  if (id && detail.isError && !detail.isFetching && !save.isSuccess)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Alert
          type="error"
          title="详情读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      </AdminEditPage>
    );
  if (
    id &&
    !save.isSuccess &&
    (detail.isPending || (detail.isFetching && !detail.isFetchedAfterMount))
  )
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Spin tip="正在读取文章…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (id && !detail.data)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Result status="404" title="文章不存在或已被删除" extra={back} />
      </AdminEditPage>
    );
  if (!editable && detail.data)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)}>
        <ArticleDetails value={detail.data} categories={categories.data ?? []} />
      </AdminEditPage>
    );
  return (
    <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
      {guard.dialog}
      {editable && !categories.isSuccess && (
        <Alert
          type={categories.isError ? 'error' : 'info'}
          title={categories.isError ? '分类读取失败，暂不能保存' : '正在读取分类…'}
          action={
            categories.isError ? (
              <Button onClick={() => categories.refetch()}>重试</Button>
            ) : undefined
          }
        />
      )}
      <AdminEditForm<ArticleInput>
        initialValues={detail.data ?? DEFAULTS}
        disabled={!editable || save.isPending}
        onValuesChange={guard.markDirty}
        submitter={
          editable
            ? {
                searchConfig: { submitText: '保存', resetText: '重置' },
                submitButtonProps: { loading: save.isPending, disabled: !categories.isSuccess },
                resetButtonProps: { disabled: save.isPending },
              }
            : false
        }
        onFinish={async (values) => {
          if (
            save.isPending ||
            !editable ||
            !categories.isSuccess ||
            !can('mall:promotion:query') ||
            !can(id ? 'mall:promotion:update' : 'mall:promotion:create')
          )
            return false;
          try {
            await save.mutateAsync(values);
          } catch (reason) {
            message.error(String(reason));
            return false;
          }
          guard.markSaved();
          message.success('已保存');
          await cache.invalidateQueries({
            queryKey: ['mall', 'promotion', 'articles', 'detail'],
            refetchType: 'none',
          });
          try {
            await cache.invalidateQueries(
              { queryKey: ['mall', 'promotion', 'articles', 'page'] },
              { throwOnError: true },
            );
          } catch {
            message.warning('操作成功，刷新失败，请重新加载');
          }
          navigate(listPath);
          return true;
        }}
      >
        <ArticleForm categories={categories.data ?? []} disabled={!editable || save.isPending} />
      </AdminEditForm>
    </AdminEditPage>
  );
}

export default function ArticleEditPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const id = params.get('id') ?? undefined;
  const viewOnly = params.get('view') === '1';
  if (id !== undefined && (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n))
    return (
      <Result
        status="error"
        title="编号不合法"
        extra={<Button onClick={() => navigate(listPath)}>返回列表</Button>}
      />
    );
  return <ArticleEditor key={`${id ?? 'new'}-${viewOnly}`} id={id} viewOnly={viewOnly} />;
}
