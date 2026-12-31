package com.lemnt.system.infrastructure.file.dataobject;

import com.baomidou.mybatisplus.annotation.*;

import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("sys_commerce_image")
public class SharedImageDO {
    @TableId(type = IdType.AUTO)
    private Long id;

    private Long ownerId;
    private String scope, displayName, bucket, objectKey, objectUrl, mediaType, state;
    private int byteSize;
    private LocalDateTime createdAt;
}
