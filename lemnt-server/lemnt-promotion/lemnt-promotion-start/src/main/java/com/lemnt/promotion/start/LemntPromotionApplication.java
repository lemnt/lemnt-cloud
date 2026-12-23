package com.lemnt.promotion.start;

import com.lemnt.server.security.servlet.ServletSecurityAutoConfiguration;

import org.apache.dubbo.config.spring.context.annotation.EnableDubbo;
import org.apache.ibatis.annotations.Mapper;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import lombok.extern.slf4j.Slf4j;

/**
 * 促销应用启动。
 */
@Slf4j
@EnableDubbo(scanBasePackages = "com.lemnt.promotion")
@MapperScan(basePackages = "com.lemnt.promotion.infrastructure", annotationClass = Mapper.class)
@ImportAutoConfiguration(ServletSecurityAutoConfiguration.class)
@SpringBootApplication(scanBasePackages = "com.lemnt.promotion")
public class LemntPromotionApplication {

    public static void main(String[] args) {
        SpringApplication.run(LemntPromotionApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  促销模块启动成功   ლ(´ڡ`ლ)ﾞ ");
    }
}
