package com.lemnt.pay.infrastructure.channel.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.pay.infrastructure.channel.dataobject.PayChannelConfigDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Select;

/**
 * pay_channel Mapper，CRUD 复用 MyBatis Plus。
 */
@Mapper
public interface PayChannelConfigMapper extends BaseMapper<PayChannelConfigDO> {
    @Select("SELECT * FROM pay_channel WHERE id=#{id} AND deleted=0 FOR UPDATE")
    @Options(useCache = false, flushCache = Options.FlushCachePolicy.TRUE)
    PayChannelConfigDO lock(@Param("id") Long id);

    @Select("SELECT EXISTS(SELECT 1 FROM pay_payment WHERE channel=#{code})")
    @Options(useCache = false, flushCache = Options.FlushCachePolicy.TRUE)
    boolean referenced(@Param("code") String code);
}
