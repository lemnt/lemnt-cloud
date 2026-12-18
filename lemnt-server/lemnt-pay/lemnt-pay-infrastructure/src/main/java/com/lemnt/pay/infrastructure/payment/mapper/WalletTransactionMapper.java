package com.lemnt.pay.infrastructure.payment.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.pay.infrastructure.payment.dataobject.WalletTransactionDO;
import org.apache.ibatis.annotations.Mapper;

/**
 * pay_wallet_transaction Mapper，追加与查询复用 MyBatis Plus。
 */
@Mapper
public interface WalletTransactionMapper extends BaseMapper<WalletTransactionDO> {}
