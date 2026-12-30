package com.lemnt.member.application.address.executor;

import com.lemnt.member.application.address.cmd.AddressSetDefaultCmd;
import com.lemnt.member.application.address.service.MemberAddressService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 切换默认地址命令执行器。
 */
@Component
@RequiredArgsConstructor
public class MemberAddressSetDefaultCmdExe {

    private final MemberAddressService memberAddressService;

    /**
     * 执行切换默认地址命令。
     */
    public Boolean execute(AddressSetDefaultCmd cmd) {
        return memberAddressService.setDefaultAddress(cmd.memberId(), cmd.id());
    }
}
