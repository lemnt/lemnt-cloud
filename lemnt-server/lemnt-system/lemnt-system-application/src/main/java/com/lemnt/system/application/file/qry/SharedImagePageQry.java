package com.lemnt.system.application.file.qry;

public record SharedImagePageQry(
        Long operator, boolean archived, String keyword, int pageNum, int pageSize) {}
