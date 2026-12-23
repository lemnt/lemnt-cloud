package com.lemnt.member.start;

import com.lemnt.server.security.servlet.ServletSecurityAutoConfiguration;

import org.apache.dubbo.config.spring.context.annotation.EnableDubbo;
import org.apache.ibatis.annotations.Mapper;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import lombok.extern.slf4j.Slf4j;

/**
 * Lemnt会员应用启动。
 */
@Slf4j
@EnableDubbo(scanBasePackages = "com.lemnt.member")
@MapperScan(basePackages = "com.lemnt.member.infrastructure", annotationClass = Mapper.class)
@ImportAutoConfiguration(ServletSecurityAutoConfiguration.class)
@SpringBootApplication(scanBasePackages = "com.lemnt.member")
public class LemntMemberApplication {

    public static void main(String[] args) {
        SpringApplication.run(LemntMemberApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  会员模块启动成功   ლ(´ڡ`ლ)ﾞ ");
    }
}
