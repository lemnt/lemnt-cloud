package com.lemnt.order.start;

import com.lemnt.server.security.servlet.ServletSecurityAutoConfiguration;

import lombok.extern.slf4j.Slf4j;
import org.apache.dubbo.config.spring.context.annotation.EnableDubbo;
import org.apache.ibatis.annotations.Mapper;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * 订单应用启动。
 */
@Slf4j
@EnableDubbo(scanBasePackages = "com.lemnt.order")
@MapperScan(basePackages = "com.lemnt.order.infrastructure", annotationClass = Mapper.class)
@ImportAutoConfiguration(ServletSecurityAutoConfiguration.class)
@SpringBootApplication(scanBasePackages = "com.lemnt.order")
public class LemntOrderApplication {

    public static void main(String[] args) {
        SpringApplication.run(LemntOrderApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  订单模块启动成功   ლ(´ڡ`ლ)ﾞ ");
    }
}
