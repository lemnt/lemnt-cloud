package com.lemnt.auth.infrastructure.user.gateway;

import com.lemnt.auth.domain.user.gateway.LoginSecurityGateway;
import com.lemnt.auth.domain.user.model.LoginRetryPolicy;
import com.lemnt.common.core.constant.CacheConstants;
import com.lemnt.common.redis.service.RedisStringService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.concurrent.TimeUnit;

/**
 * 登录安全网关实现（基于 Redis）
 *
 * @author wangxx
 */
@Component
@RequiredArgsConstructor
public class LoginSecurityGatewayImpl implements LoginSecurityGateway {
    private final RedisStringService redisStringService;

    @Override
    public int getRetryCount(String username) {
        Integer count = redisStringService.getObj(getCacheKey(username), Integer.class);
        return count != null ? count : 0;
    }

    @Override
    public void incrementRetryCount(String username) {
        int count = getRetryCount(username) + 1;
        redisStringService.setObj(
                getCacheKey(username), count, LoginRetryPolicy.LOCK_MINUTES, TimeUnit.MINUTES);
    }

    @Override
    public void clearRetryCount(String username) {
        String key = getCacheKey(username);
        if (redisStringService.hasKey(key)) {
            redisStringService.delete(key);
        }
    }

    @Override
    public boolean isLocked(String username) {
        int retryCount = getRetryCount(username);
        return retryCount >= LoginRetryPolicy.MAX_RETRY_COUNT;
    }

    @Override
    public String getBlackIpList() {
        Object value = redisStringService.get(CacheConstants.SYS_LOGIN_BLACK_IP_LIST);
        return value != null ? String.valueOf(value) : null;
    }

    private String getCacheKey(String username) {
        return CacheConstants.PWD_ERR_CNT_KEY + username;
    }
}
