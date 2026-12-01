package com.lemnt.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import lombok.extern.slf4j.Slf4j;

/**
 * 网关启动程序
 *
 * @author wangxx
 */
@Slf4j
@SpringBootApplication(
        excludeName = "org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration")
public class LemntGatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(LemntGatewayApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  网关模块启动成功   ლ(´ڡ`ლ)ﾞ");
    }
}
