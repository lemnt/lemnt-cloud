import { LIST_ACTION } from '@/shared/components/listActions';
import { useState } from 'react';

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
  Popconfirm,
  Space,
  Tag,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import styles from './kefuPage.module.css';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/kefuApi';
import type { KefuConversation } from '../types';

/** 客服工作台：左侧会话，右侧消息与回复。 */
export function KefuPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const [selected, setSelected] = useState<string>();
  const [content, setContent] = useState('');
  const [keyword, setKeyword] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const conversations = useQuery({
    queryKey: ['kefu', 'conversations'],
    queryFn: api.getConversations,
    enabled: can('mall:promotion:list'),
  });
  const messages = useQuery({
    queryKey: ['kefu', 'messages', selected],
    queryFn: () => api.getMessages(selected!, 50),
    enabled: !!selected && can('mall:promotion:query'),
  });
  const send = useMutation({
    mutationFn: (value: string) => api.sendMessage(selected!, value),
  });
  const read = useMutation({ mutationFn: (id: string) => api.readConversation(id) });
  const pin = useMutation({
    mutationFn: ({ id, pinned }: { id: string; pinned: boolean }) =>
      api.pinConversation(id, pinned),
  });
  const remove = useMutation({ mutationFn: (id: string) => api.deleteConversation(id) });
  const current = conversations.data?.find((row) => row.id === selected);
  const visibleConversations = (conversations.data ?? []).filter(
    (row) =>
      (!unreadOnly || row.adminUnreadMessageCount > 0) &&
      (!keyword.trim() ||
        [row.nickname, row.userId, row.lastMessageContent].some((value) =>
          value?.toLowerCase().includes(keyword.trim().toLowerCase()),
        )),
  );

  async function open(row: KefuConversation) {
    setSelected(row.id);
    setContent('');
    if (can('mall:promotion:update') && row.adminUnreadMessageCount > 0) {
      try {
        await read.mutateAsync(row.id);
        await cache.invalidateQueries({ queryKey: ['kefu', 'conversations'] });
      } catch (error) {
        message.error(String(error));
      }
    }
  }
  async function submit() {
    if (!selected) return;
    if (!can('mall:promotion:create')) {
      message.error('没有客服回复权限');
      return;
    }
    try {
      await send.mutateAsync(content);
      setContent('');
      await cache.invalidateQueries({ queryKey: ['kefu', 'messages', selected] });
      await cache.invalidateQueries({ queryKey: ['kefu', 'conversations'] });
    } catch (error) {
      message.error(String(error));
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
      await remove.mutateAsync(row.id);
      if (selected === row.id) setSelected(undefined);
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
            if (selected) messages.refetch();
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
        <Card title={`会话（${conversations.data?.length ?? 0}）`} className={styles.conversations}>
          <Space orientation="vertical" style={{ width: '100%', marginBottom: 12 }}>
            <Input.Search
              placeholder="搜索会话、会员或消息"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              allowClear
            />
            <Space>
              <Button
                type={!unreadOnly ? 'primary' : 'default'}
                size="small"
                onClick={() => setUnreadOnly(false)}
              >
                全部
              </Button>
              <Button
                type={unreadOnly ? 'primary' : 'default'}
                size="small"
                onClick={() => setUnreadOnly(true)}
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
                  if (event.key === 'Enter' || event.key === ' ') {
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
                      onConfirm={() => destroy(row)}
                      onPopupClick={(event) => event.stopPropagation()}
                    >
                      <Button
                        type="link"
                        size="small"
                        danger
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
                    <Space>
                      {row.nickname || `会员 ${row.userId}`}
                      {row.adminPinned && <Tag color="gold">置顶</Tag>}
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
        </Card>
        <Card
          title={current ? current.nickname || `会员 ${current.userId}` : '请选择会话'}
          className={styles.messages}
        >
          {!current && <Empty description="请选择左侧会话" />}
          {current && (
            <>
              {messages.isError && (
                <Alert type="error" title="消息读取失败" description={String(messages.error)} />
              )}
              <div className={styles.messageList}>
                {(messages.data ?? []).map((row) => (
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
                {!messages.isFetching && !(messages.data ?? []).length && (
                  <Empty description="暂无消息" />
                )}
              </div>
              <Input.TextArea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="输入回复内容"
                disabled={!can('mall:promotion:create') || send.isPending}
              />
              <Button
                type="primary"
                style={{ marginTop: 8 }}
                onClick={submit}
                loading={send.isPending}
                disabled={!content.trim() || !can('mall:promotion:create')}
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
                  { key: 'id', label: '会员编号', children: current.userId },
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
              {can('mall:promotion:update') && (
                <Button block onClick={() => togglePin(current)} loading={pin.isPending}>
                  {current.adminPinned ? '取消置顶' : '置顶会话'}
                </Button>
              )}
            </>
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="选择会话查看信息" />
          )}
        </Card>
      </div>
    </AdminListPage>
  );
}
