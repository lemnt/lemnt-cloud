package com.lemnt.open.start;

import com.lemnt.server.security.servlet.ServletSecurityAutoConfiguration;

import org.apache.dubbo.config.spring.context.annotation.EnableDubbo;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

import lombok.extern.slf4j.Slf4j;

/**
 * 开放平台模块
 *
 * @author wangxx
 */
@Slf4j
@EnableAsync
@EnableDubbo
@ImportAutoConfiguration(ServletSecurityAutoConfiguration.class)
@SpringBootApplication(scanBasePackages = "com.lemnt.open")
public class LemntOpenApplication {

    public static void main(String[] args) {
        SpringApplication.run(LemntOpenApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  开放平台模块启动成功   ლ(´ڡ`ლ)ﾞ ");
    }
}
