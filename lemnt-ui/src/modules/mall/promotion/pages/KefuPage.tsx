import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useId, useState, useSyncExternalStore } from 'react';

import {
  Alert,
  App,
  Avatar,
  Badge,
  Button,
  Card,
  Descriptions,
  Empty,
  Input,
  List,
  Pagination,
  Popconfirm,
  Space,
  Tag,
} from 'antd';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import styles from './kefuPage.module.css';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import { useSession } from '@/stores/userStore';
import * as api from '../api/kefuApi';
import { createKefuComposer } from '../kefuComposer';
import type { KefuConversation } from '../types';

/** 客服工作台：左侧会话，右侧消息与回复。 */
export function KefuPage() {
  const viewer = useSession((state) => state.user);
  // 会话摘要、未发送正文及重试编号不得带入另一身份或权限边界。
  return <KefuWorkspace key={JSON.stringify([viewer?.user?.userId, viewer?.permissions])} />;
}

function KefuWorkspace() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const [selected, setSelected] = useState<string>();
  const [composer] = useState(createKefuComposer);
  const composition = useSyncExternalStore(
    composer.subscribe,
    composer.getSnapshot,
    composer.getSnapshot,
  );
  const content = selected ? (composition.drafts.get(selected)?.text ?? '') : '';
  const isSending = !!selected && composition.sending.has(selected);
  const isDeleting = !!selected && composition.deleting.has(selected);
  const [selectedRow, setSelectedRow] = useState<KefuConversation>();
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const scope = useId();
  const [search, setSearch] = useState({ value: '', revision: 0 });
  const [keyword, setKeyword] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const conversations = useQuery({
    queryKey: ['kefu', 'conversations', scope, search.revision, unreadOnly, page],
    gcTime: 0,
    queryFn: () => api.getConversationPage(page, pageSize, unreadOnly, search.value),
    enabled: can('mall:promotion:list'),
  });
  const queryAllowed = can('mall:promotion:query');
  const messages = useInfiniteQuery({
    queryKey: ['kefu', 'messages', selected, scope],
    gcTime: 0,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => api.getMessages(selected!, 50, pageParam),
    getNextPageParam: (oldestPage) => (oldestPage.length === 50 ? oldestPage[0].id : undefined),
    enabled: !!selected && queryAllowed,
  });
  const rows = messages.data?.pages.slice().reverse().flat() ?? [];
  const send = useMutation({
    mutationFn: ({ id, content, requestId }: { id: string; content: string; requestId: string }) =>
      api.sendMessage(id, content, 1, requestId),
  });
  const read = useMutation({ mutationFn: (id: string) => api.readConversation(id) });
  const pin = useMutation({
    mutationFn: ({ id, pinned }: { id: string; pinned: boolean }) =>
      api.pinConversation(id, pinned),
  });
  const remove = useMutation({ mutationFn: (id: string) => api.deleteConversation(id) });
  const visibleConversations = conversations.data?.records ?? [];
  const inPage = visibleConversations.find((row) => row.id === selected);
  const detail = useQuery({
    queryKey: ['kefu', 'selected', selected, scope],
    gcTime: 0,
    queryFn: () => api.getConversation(selected!),
    enabled: !!selected && queryAllowed && !inPage && conversations.isSuccess,
  });
  const current =
    inPage ??
    (queryAllowed ? (detail.isError ? undefined : (detail.data ?? selectedRow)) : selectedRow);
  const total = conversations.data?.total;
  // Reconcile only when this exact page's total changes the valid upper bound.
  const lastPage = total === undefined ? page : Math.max(1, Math.ceil(total / pageSize));
  if (page > lastPage) setPage(lastPage);
  function applySearch(value: string) {
    setKeyword(value);
    if (search.value === value.trim()) return;
    setPage(1);
    setSearch({ value: value.trim(), revision: search.revision + 1 });
  }

  async function open(row: KefuConversation) {
    if (composer.getSnapshot().deleting.has(row.id)) return;
    setSelectedRow(row);
    setSelected(row.id);
    if (queryAllowed && can('mall:promotion:update') && row.adminUnreadMessageCount > 0) {
      try {
        await read.mutateAsync(row.id);
        await cache.invalidateQueries({ queryKey: ['kefu', 'conversations'] });
      } catch (error) {
        message.error(String(error));
      }
    }
  }
  async function submit() {
    const conversationId = selected;
    if (!conversationId || !current) return;
    if (!can('mall:promotion:create')) {
      message.error('没有客服回复权限');
      return;
    }
    try {
      if (
        !(await composer.send(conversationId, (id, text, requestId) =>
          send.mutateAsync({ id, content: text, requestId }),
        ))
      )
        return;
    } catch (error) {
      message.error(String(error));
      return;
    }
    try {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['kefu', 'messages', conversationId] }),
        cache.invalidateQueries({ queryKey: ['kefu', 'selected', conversationId] }),
        cache.invalidateQueries({ queryKey: ['kefu', 'conversations'] }),
      ]);
    } catch {
      message.warning('回复已发送，消息刷新失败，请刷新后确认。');
    }
  }
  async function togglePin(row: KefuConversation) {
    try {
      await pin.mutateAsync({ id: row.id, pinned: !row.adminPinned });
      await cache.invalidateQueries({ queryKey: ['kefu', 'conversations'] });
    } catch (error) {
      message.error(String(error));
    }
  }
  async function destroy(row: KefuConversation) {
    try {
      if (!can('mall:promotion:delete')) return;
      if (!(await composer.remove(row.id, (id) => remove.mutateAsync(id)))) return;
      setSelected((id) => (id === row.id ? undefined : id));
      setSelectedRow((value) => (value?.id === row.id ? undefined : value));
      // 已经删除的会话立即从缓存移除，避免刷新期间被重新打开。
      cache.setQueriesData<{ records: KefuConversation[]; total: number }>(
        { queryKey: ['kefu', 'conversations'] },
        (old) =>
          old?.records.some((r) => r.id === row.id)
            ? { records: old.records.filter((r) => r.id !== row.id), total: old.total - 1 }
            : old,
      );
      cache.removeQueries({ queryKey: ['kefu', 'selected', row.id] });
      cache.removeQueries({ queryKey: ['kefu', 'messages', row.id] });
      await cache.invalidateQueries({ queryKey: ['kefu', 'conversations'] });
    } catch (error) {
      message.error(String(error));
    }
  }
  if (!can('mall:promotion:list')) {
    return (
      <AdminListPage title="客服管理">
        <Alert type="error" title="没有客服会话列表权限" />
      </AdminListPage>
    );
  }
  return (
    <AdminListPage
      title="客服管理"
      extra={[
        <Button
          key="refresh"
          onClick={() => {
            conversations.refetch();
            if (selected && queryAllowed && !inPage) detail.refetch();
            if (selected && queryAllowed) messages.refetch();
          }}
          loading={conversations.isFetching || messages.isFetching}
        >
          刷新
        </Button>,
      ]}
    >
      {conversations.isError && (
        <Alert type="error" title="会话读取失败" description={String(conversations.error)} />
      )}
      <div className={styles.layout}>
        <Card
          title={total === undefined ? '会话' : '会话（' + total + '）'}
          className={styles.conversations}
        >
          <Space orientation="vertical" style={{ width: '100%', marginBottom: 12 }}>
            <Input.Search
              placeholder="昵称、编号或最近消息"
              maxLength={80}
              onSearch={applySearch}
              value={keyword}
              onChange={(event) => {
                setKeyword(event.target.value);
                if (!event.target.value) applySearch('');
              }}
              allowClear
            />
            <Space>
              <Button
                type={!unreadOnly ? 'primary' : 'default'}
                size="small"
                onClick={() => {
                  setPage(1);
                  setUnreadOnly(false);
                }}
              >
                全部
              </Button>
              <Button
                type={unreadOnly ? 'primary' : 'default'}
                size="small"
                onClick={() => {
                  setPage(1);
                  setUnreadOnly(true);
                }}
              >
                未读
              </Button>
            </Space>
          </Space>
          <List
            loading={conversations.isFetching}
            dataSource={visibleConversations}
            locale={{ emptyText: '暂无客服会话' }}
            renderItem={(row) => (
              <List.Item
                className={`${styles.conversation} ${row.id === selected ? styles.active : ''}`}
                onClick={() => open(row)}
                onKeyDown={(event) => {
                  if (
                    event.target === event.currentTarget &&
                    (event.key === 'Enter' || event.key === ' ')
                  ) {
                    event.preventDefault();
                    void open(row);
                  }
                }}
                tabIndex={0}
                actions={[
                  can('mall:promotion:update') && (
                    <Button
                      key="pin"
                      type="link"
                      size="small"
                      disabled={pin.isPending}
                      onClick={(event) => {
                        event.stopPropagation();
                        togglePin(row);
                      }}
                    >
                      {row.adminPinned ? '取消置顶' : '置顶'}
                    </Button>
                  ),
                  can('mall:promotion:delete') && (
                    <Popconfirm
                      key="delete"
                      title="确认删除该客服会话？"
                      description={
                        composition.drafts.get(row.id)?.text
                          ? '该会话的未发送草稿也将删除。'
                          : undefined
                      }
                      disabled={composition.sending.has(row.id) || composition.deleting.has(row.id)}
                      onConfirm={() => destroy(row)}
                      onPopupClick={(event) => event.stopPropagation()}
                    >
                      <Button
                        type="link"
                        size="small"
                        danger
                        loading={composition.deleting.has(row.id)}
                        disabled={
                          composition.sending.has(row.id) || composition.deleting.has(row.id)
                        }
                        onClick={(event) => event.stopPropagation()}
                      >
                        {LIST_ACTION.remove}
                      </Button>
                    </Popconfirm>
                  ),
                ].filter(Boolean)}
              >
                <List.Item.Meta
                  avatar={
                    <Avatar src={row.avatar || undefined}>
                      {row.nickname?.slice(0, 1) || '客'}
                    </Avatar>
                  }
                  title={
                    <Space wrap>
                      {row.nickname || `会员 ${row.userId}`}
                      {row.adminPinned && <Tag color="gold">置顶</Tag>}
                      {composition.sending.has(row.id) ? (
                        <Tag color="processing">发送中</Tag>
                      ) : composition.drafts.get(row.id)?.text.trim() ? (
                        <Tag>草稿</Tag>
                      ) : null}
                      {row.adminUnreadMessageCount > 0 && (
                        <Badge count={row.adminUnreadMessageCount} />
                      )}
                    </Space>
                  }
                  description={
                    <span>
                      {row.lastMessageContent || '暂无消息'}
                      <br />
                      {row.lastMessageTime || ''}
                    </span>
                  }
                />
              </List.Item>
            )}
          />
          {total !== undefined && total > pageSize && (
            <Pagination
              simple
              size="small"
              current={page}
              pageSize={pageSize}
              total={total}
              showSizeChanger={false}
              onChange={setPage}
            />
          )}
        </Card>
        <Card
          title={current ? current.nickname || `会员 ${current.userId}` : '请选择会话'}
          className={styles.messages}
        >
          {selected && !inPage && detail.isError && (
            <Alert type="error" title="所选会话已不可用，请重新选择" />
          )}
          {!current && <Empty description="请选择左侧会话" />}
          {current && (
            <>
              {!queryAllowed && <Alert type="info" title="没有会话消息查询权限" />}
              {queryAllowed && messages.isError && (
                <Alert type="error" title="消息读取失败" description={String(messages.error)} />
              )}
              <div className={styles.messageList}>
                {queryAllowed && messages.hasNextPage && (
                  <Button
                    loading={messages.isFetchingNextPage}
                    disabled={messages.isFetching}
                    onClick={() => void messages.fetchNextPage()}
                  >
                    加载更早消息
                  </Button>
                )}
                {(queryAllowed ? rows : []).map((row) => (
                  <div
                    key={row.id}
                    style={{ textAlign: row.senderType === 2 ? 'right' : 'left', marginBottom: 12 }}
                  >
                    <div className={`${styles.bubble} ${row.senderType === 2 ? styles.agent : ''}`}>
                      {row.contentType === 2 ? (
                        <a
                          href={row.content}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: 'inherit' }}
                        >
                          {row.content}
                        </a>
                      ) : (
                        row.content
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                      {row.senderType === 2 ? '客服' : current.nickname || '会员'} ·{' '}
                      {row.createTime}
                    </div>
                  </div>
                ))}
                {queryAllowed && messages.isSuccess && !messages.isFetching && !rows.length && (
                  <Empty description="暂无消息" />
                )}
              </div>
              <Input.TextArea
                value={content}
                onChange={(event) => composer.setDraft(current.id, event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="输入回复内容"
                disabled={!can('mall:promotion:create') || isDeleting}
              />
              <Button
                type="primary"
                style={{ marginTop: 8 }}
                onClick={submit}
                loading={isSending}
                disabled={
                  !content.trim() || !can('mall:promotion:create') || isSending || isDeleting
                }
              >
                回复
              </Button>
            </>
          )}
        </Card>
        <Card title="会话信息" className={styles.context}>
          {current ? (
            <>
              <div className={styles.customer}>
                <Avatar src={current.avatar ?? undefined} size={48}>
                  {current.nickname?.slice(0, 1) || '客'}
                </Avatar>
                <strong>{current.nickname || `会员 ${current.userId}`}</strong>
              </div>
              <Descriptions
                column={1}
                size="small"
                items={[
                  {
                    key: 'id',
                    label: '会员编号',
                    children: <BusinessDetailLink target="member" value={current.userId} />,
                  },
                  { key: 'conversation', label: '会话编号', children: current.id },
                  { key: 'last', label: '最近消息', children: current.lastMessageTime ?? '—' },
                  { key: 'unread', label: '未读', children: current.adminUnreadMessageCount },
                  {
                    key: 'pin',
                    label: '会话状态',
                    children: (
                      <AdminStateTag tone={current.adminPinned ? 'processing' : 'default'}>
                        {current.adminPinned ? '已置顶' : '普通会话'}
                      </AdminStateTag>
                    ),
                  },
                ]}
              />
            </>
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="选择会话查看信息" />
          )}
        </Card>
      </div>
    </AdminListPage>
  );
}
