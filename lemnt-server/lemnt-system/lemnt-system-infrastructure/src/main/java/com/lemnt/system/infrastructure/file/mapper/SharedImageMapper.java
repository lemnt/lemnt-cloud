package com.lemnt.system.infrastructure.file.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.system.infrastructure.file.dataobject.SharedImageDO;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface SharedImageMapper extends BaseMapper<SharedImageDO> {
    void stage(
            @Param("ownerId") long ownerId,
            @Param("name") String name,
            @Param("bucket") String bucket,
            @Param("key") String key,
            @Param("url") String url,
            @Param("type") String type,
            @Param("size") int size);

    List<SharedImageDO> search(
            @Param("viewer") long viewer,
            @Param("archive") boolean archived,
            @Param("word") String word,
            @Param("offset") long offset,
            @Param("limit") int limit);

    long countSearch(
            @Param("viewer") long viewer,
            @Param("archive") boolean archived,
            @Param("word") String word);
}
