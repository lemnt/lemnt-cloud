package com.lemnt.order.start;

import org.apache.dubbo.config.spring.context.annotation.EnableDubbo;
import org.apache.ibatis.annotations.Mapper;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

import lombok.extern.slf4j.Slf4j;

/**
 * 订单应用启动。
 */
@Slf4j
@EnableScheduling
@EnableDubbo(scanBasePackages = "com.lemnt.order")
@MapperScan(basePackages = "com.lemnt.order.infrastructure", annotationClass = Mapper.class)
@SpringBootApplication(scanBasePackages = "com.lemnt.order")
public class LemntOrderApplication {

    public static void main(String[] args) {
        SpringApplication.run(LemntOrderApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  订单模块启动成功   ლ(´ڡ`ლ)ﾞ ");
    }
}
