package com.lemnt.product.start;

import org.apache.dubbo.config.spring.context.annotation.EnableDubbo;
import org.apache.ibatis.annotations.Mapper;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

import lombok.extern.slf4j.Slf4j;

/**
 * 商品应用启动。
 */
@Slf4j
@EnableScheduling
@EnableDubbo(scanBasePackages = "com.lemnt.product")
@SpringBootApplication(scanBasePackages = "com.lemnt.product")
@MapperScan(basePackages = "com.lemnt.product.infrastructure.*.mapper")
public class LemntProductApplication {

    public static void main(String[] args) {
        SpringApplication.run(LemntProductApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  商品模块启动成功   ლ(´ڡ`ლ)ﾞ ");
    }
}
