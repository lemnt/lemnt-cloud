import { expect, it, vi } from 'vitest';
import { createKefuComposer } from './kefuComposer';

const A = '9007199254740993';
const B = '9007199254740994';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

it('分别保存每个会话草稿，切换回来仍显示原文字，不保存到其他页面实例', () => {
  const composer = createKefuComposer();
  composer.setDraft(A, '甲的回复');
  composer.setDraft(B, '乙的回复');
  expect(composer.getSnapshot().drafts.get(A)?.text).toBe('甲的回复');
  expect(composer.getSnapshot().drafts.get(B)?.text).toBe('乙的回复');
  expect(createKefuComposer().getSnapshot().drafts.size).toBe(0);
  composer.setDraft(A, '');
  expect(composer.getSnapshot().drafts.has(A)).toBe(false);
  expect(composer.getSnapshot().drafts.get(B)?.text).toBe('乙的回复');
});

it('发送绑定点击时的会话和文本，同一会话同步防重复，另一会话可独立发送', async () => {
  const composer = createKefuComposer();
  composer.setDraft(A, '甲的回复');
  composer.setDraft(B, '乙的回复');
  const first = deferred();
  const second = deferred();
  const send = vi.fn<(id: string, content: string) => Promise<void>>((id) =>
    id === A ? first.promise : second.promise,
  );
  const firstRequest = composer.send(A, send);
  // 两次点击之间不等待渲染，仍然只请求一次。
  expect(await composer.send(A, send)).toBe(false);
  const secondRequest = composer.send(B, send);
  expect(send.mock.calls).toEqual([
    [A, '甲的回复', expect.any(String)],
    [B, '乙的回复', expect.any(String)],
  ]);
  expect(composer.getSnapshot().sending).toEqual(new Set([A, B]));

  first.resolve();
  expect(await firstRequest).toBe(true);
  expect(composer.getSnapshot().drafts.has(A)).toBe(false);
  expect(composer.getSnapshot().drafts.get(B)?.text).toBe('乙的回复');
  expect(composer.getSnapshot().sending).toEqual(new Set([B]));
  second.resolve();
  expect(await secondRequest).toBe(true);
  expect(composer.getSnapshot().drafts.size).toBe(0);
  expect(composer.getSnapshot().sending.size).toBe(0);
});

it('请求尚未返回时的新草稿不会被成功响应清空，修改后改回原文字也保留', async () => {
  const composer = createKefuComposer();
  composer.setDraft(A, '旧草稿');
  const request = deferred();
  const send = vi.fn(() => request.promise);
  const pending = composer.send(A, send);
  composer.setDraft(B, '切换后输入的草稿');
  composer.setDraft(A, '新内容');
  composer.setDraft(A, '旧草稿');
  request.resolve();
  expect(await pending).toBe(true);
  expect(send).toHaveBeenCalledWith(A, '旧草稿', expect.any(String));
  expect(composer.getSnapshot().drafts.get(A)?.text).toBe('旧草稿');
  expect(composer.getSnapshot().drafts.get(B)?.text).toBe('切换后输入的草稿');
});

it('请求失败保留最新草稿并解锁重试，空白文字不会触发请求', async () => {
  const composer = createKefuComposer();
  composer.setDraft(A, '第一条');
  composer.setDraft(B, '   ');
  const request = deferred();
  const send = vi.fn(() => request.promise);
  const pending = composer.send(A, send);
  composer.setDraft(A, '修改后重试');
  expect(await composer.send(B, send)).toBe(false);
  request.reject(new Error('模拟网络错误'));
  await expect(pending).rejects.toThrow('模拟网络错误');
  expect(composer.getSnapshot().drafts.get(A)?.text).toBe('修改后重试');
  expect(composer.getSnapshot().sending.has(A)).toBe(false);
  expect(await composer.send(A, async () => undefined)).toBe(true);
  expect(composer.getSnapshot().drafts.has(A)).toBe(false);
  expect(send).toHaveBeenCalledTimes(1);
});

it('同一会话的发送与删除互斥，删除成功只丢弃目标草稿', async () => {
  const composer = createKefuComposer();
  composer.setDraft(A, '发送中的会话');
  composer.setDraft(B, '另一个会话草稿');
  const sendRequest = deferred();
  const sending = composer.send(A, () => sendRequest.promise);
  const deleteRequest = deferred();
  const remove = vi.fn(() => deleteRequest.promise);
  expect(await composer.remove(A, remove)).toBe(false);
  sendRequest.resolve();
  await sending;
  composer.setDraft(A, '未发送的会话草稿');
  const deleting = composer.remove(A, remove);
  expect(composer.getSnapshot().deleting.has(A)).toBe(true);
  expect(await composer.remove(A, remove)).toBe(false);
  expect(await composer.send(A, vi.fn())).toBe(false);
  composer.setDraft(A, '删除期间不能新编写');
  expect(composer.getSnapshot().drafts.get(A)?.text).toBe('未发送的会话草稿');
  expect(remove).toHaveBeenCalledExactlyOnceWith(A);
  deleteRequest.resolve();
  expect(await deleting).toBe(true);
  expect(composer.getSnapshot().drafts.has(A)).toBe(false);
  expect(composer.getSnapshot().drafts.get(B)?.text).toBe('另一个会话草稿');
  expect(composer.getSnapshot().deleting.size).toBe(0);
});

it('删除失败保留目标草稿；每次发布的快照保持不可变', async () => {
  const composer = createKefuComposer();
  const listener = vi.fn();
  const unsubscribe = composer.subscribe(listener);
  const empty = composer.getSnapshot();
  expect(empty).toBe(composer.getSnapshot());
  composer.setDraft(A, '草稿');
  const drafted = composer.getSnapshot();
  expect(empty.drafts.size).toBe(0);
  expect(listener).toHaveBeenCalledTimes(1);
  const request = deferred();
  const deleting = composer.remove(A, () => request.promise);
  const previous = composer.getSnapshot();
  expect(previous.deleting.has(A)).toBe(true);
  expect(drafted.deleting.size).toBe(0);
  request.reject(new Error('模拟删除失败'));
  await expect(deleting).rejects.toThrow('模拟删除失败');
  expect(composer.getSnapshot().drafts.get(A)?.text).toBe('草稿');
  expect(composer.getSnapshot().deleting.size).toBe(0);
  expect(previous.deleting.has(A)).toBe(true);
  unsubscribe();
  listener.mockClear();
  composer.setDraft(B, '其他草稿');
  expect(listener).not.toHaveBeenCalled();
});

it('响应丢失重试复用 requestId，再次发送同文生成新动作号', async () => {
  const c = createKefuComposer();
  const keys: string[] = [];
  c.setDraft(A, 'same');
  await expect(
    c.send(A, async (_id, _text, key) => {
      keys.push(key);
      throw Error('lost');
    }),
  ).rejects.toThrow('lost');
  const record = async (_id: string, _text: string, key: string) => {
    keys.push(key);
  };
  await c.send(A, record);
  c.setDraft(A, 'same');
  await c.send(A, record);
  expect(keys[0]).toMatch(/^[a-f0-9]{32}$/);
  expect(keys[1]).toBe(keys[0]);
  expect(keys[2]).not.toBe(keys[0]);
});
