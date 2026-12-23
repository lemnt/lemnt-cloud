package com.lemnt.gateway;

import com.lemnt.common.security.config.TokenConfig;
import com.lemnt.common.security.service.TokenService;
import com.lemnt.common.start.snowflake.RedisSnowflakeAutoConfiguration;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * 网关启动程序
 *
 * @author wangxx
 */
@Slf4j
@ImportAutoConfiguration({
    TokenConfig.class,
    TokenService.class,
    RedisSnowflakeAutoConfiguration.class
})
@SpringBootApplication(
        excludeName = "org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration")
public class LemntGatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(LemntGatewayApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  网关模块启动成功   ლ(´ڡ`ლ)ﾞ");
    }
}
