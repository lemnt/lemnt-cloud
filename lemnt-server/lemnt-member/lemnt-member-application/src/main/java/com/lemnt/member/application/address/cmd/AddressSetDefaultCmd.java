package com.lemnt.member.application.address.cmd;

import java.io.Serializable;

/**
 * 切换默认地址命令。
 */
public record AddressSetDefaultCmd(Long memberId, Long id) implements Serializable {}
