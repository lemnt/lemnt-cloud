package com.lemnt.system.adapter.web.file.converter;

import com.lemnt.system.adapter.web.file.res.SharedImageRes;
import com.lemnt.system.application.file.dto.SharedImageDTO;

public final class SharedImageResConverter {
    private SharedImageResConverter() {}

    public static SharedImageRes toRes(SharedImageDTO i) {
        return new SharedImageRes(
                i.id(), i.name(), i.url(), i.type(), i.size(), i.createdAt(), i.mine());
    }
}
