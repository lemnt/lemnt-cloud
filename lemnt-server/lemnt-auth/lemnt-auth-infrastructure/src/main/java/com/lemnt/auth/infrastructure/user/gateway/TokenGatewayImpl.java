package com.lemnt.auth.infrastructure.user.gateway;

import com.lemnt.auth.domain.user.entity.LoginUser;
import com.lemnt.auth.domain.user.entity.TokenResult;
import com.lemnt.auth.domain.user.gateway.TokenGateway;
import com.lemnt.auth.infrastructure.token.SessionTokenIssuer;
import com.lemnt.auth.infrastructure.user.converter.TokenConverter;
import com.lemnt.common.core.constant.CacheConstants;
import com.lemnt.common.security.auth.AuthUtil;
import com.lemnt.common.security.model.SecurityUser;
import com.lemnt.common.security.service.TokenService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Token 网关实现（基于 JWT + Redis）
 *
 * @author wangxx
 */
@Component
@RequiredArgsConstructor
public class TokenGatewayImpl implements TokenGateway {
    private final TokenService tokenService;
    private final SessionTokenIssuer tokenIssuer;

    @Override
    public TokenResult createToken(LoginUser loginUser, String clientIp) {
        String accessToken = tokenIssuer.issue(TokenConverter.toCommon(loginUser), clientIp);
        return new TokenResult(accessToken, CacheConstants.TOKEN_TTL_SECONDS);
    }

    @Override
    public void refreshToken(LoginUser loginUser) {
        tokenService.refreshToken(TokenConverter.toCommon(loginUser));
    }

    @Override
    public LoginUser getLoginUser(String token) {
        SecurityUser common = tokenService.getSecurityUser(token);
        return common != null ? TokenConverter.toDomain(common) : null;
    }

    @Override
    public void logoutByToken(String token) {
        AuthUtil.logoutByToken(token);
    }
}
