package com.lemnt.system.start;

import com.lemnt.server.security.servlet.ServletSecurityAutoConfiguration;

import lombok.extern.slf4j.Slf4j;
import org.apache.dubbo.config.spring.context.annotation.EnableDubbo;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

/**
 * 系统模块
 *
 * @author wangxx
 */
@Slf4j
@EnableAsync
@EnableDubbo(scanBasePackages = "com.lemnt.system")
@ImportAutoConfiguration(ServletSecurityAutoConfiguration.class)
@SpringBootApplication(scanBasePackages = "com.lemnt.system")
@MapperScan(basePackages = "com.lemnt.system.infrastructure.*.mapper")
public class LemntSystemApplication {

    public static void main(String[] args) {
        SpringApplication.run(LemntSystemApplication.class, args);
        log.info("(♥◠‿◠)ﾉﾞ  系统模块启动成功   ლ(´ڡ`ლ)ﾞ  \n");
    }
}
