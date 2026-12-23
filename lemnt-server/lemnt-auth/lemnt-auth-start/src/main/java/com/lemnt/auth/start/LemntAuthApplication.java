package com.lemnt.auth.start;

import com.lemnt.common.adapter.config.ServletSecurityAutoConfiguration;
import com.lemnt.common.start.snowflake.RedisSnowflakeAutoConfiguration;

import org.apache.dubbo.config.spring.context.annotation.EnableDubbo;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import lombok.extern.slf4j.Slf4j;

/**
 * 认证授权中心
 *
 * @author wangxx
 */
@Slf4j
@EnableDubbo(scanBasePackages = "com.lemnt.auth")
@ImportAutoConfiguration({
    ServletSecurityAutoConfiguration.class,
    RedisSnowflakeAutoConfiguration.class
})
@SpringBootApplication(scanBasePackages = "com.lemnt.auth")
public class LemntAuthApplication {
    public static void main(String[] args) {
        SpringApplication.run(LemntAuthApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  认证授权中心启动成功   ლ(´ڡ`ლ)ﾞ");
    }
}
