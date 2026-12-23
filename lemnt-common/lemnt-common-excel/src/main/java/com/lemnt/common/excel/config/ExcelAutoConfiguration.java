package com.lemnt.common.excel.config;

import com.lemnt.common.excel.factory.ExcelExportTaskFactory;
import com.lemnt.common.excel.factory.ExcelImportTaskFactory;
import com.lemnt.common.excel.listener.producer.ExcelExportTaskProducer;
import com.lemnt.common.excel.listener.producer.ExcelImportTaskProducer;
import com.lemnt.common.excel.service.BaseExcelTaskServiceImpl;
import com.lemnt.common.excel.service.TaskLifecycleTemplate;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.context.annotation.Import;

/**
 * Excel 任务自动配置
 * <p>
 * 业务服务只扫描自身包，任务工厂、任务生命周期模板与 MQ 生产者需由本配置注册。
 * </p>
 *
 * @author wangxx
 */
@AutoConfiguration
@Import({
    BaseExcelTaskServiceImpl.class,
    TaskLifecycleTemplate.class,
    ExcelExportTaskFactory.class,
    ExcelImportTaskFactory.class,
    ExcelExportTaskProducer.class,
    ExcelImportTaskProducer.class
})
public class ExcelAutoConfiguration {}
