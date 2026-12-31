package com.lemnt.system.application.file.cmd;

import java.io.InputStream;

public record SharedImageUploadCmd(Long operator, String name, InputStream data) {}
