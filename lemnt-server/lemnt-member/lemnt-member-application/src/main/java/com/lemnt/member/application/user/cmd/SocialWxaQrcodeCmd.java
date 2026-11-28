package com.lemnt.member.application.user.cmd;

import java.io.Serializable;

/**
 * 小程序码生成命令。
 *
 * @param scene 场景值，最长32
 * @param page 落地页面路径，为空进入首页
 */
public record SocialWxaQrcodeCmd(String scene, String page) implements Serializable {}
