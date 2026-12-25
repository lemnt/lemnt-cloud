import type { MemberProfile } from './types';

/** 只展示已读取的真实标签名，区分未知与已知无绑定。 */
export function memberTagsText(profile: MemberProfile) {
  if (profile.tagNames?.length) return profile.tagNames.join('、');
  return profile.tagIds === undefined ? '未读取' : profile.tagIds.length ? '名称未记录' : '未设置';
}
