package com.lemnt.system.application.file.service;

import com.lemnt.common.core.exception.ServiceException;

import java.awt.image.BufferedImage;
import java.io.*;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;

/** 只信任实际解码的 JPG/PNG；限制输入、像素及重编码输出，丢弃元数据和尾随内容。 */
record CatalogImageBytes(byte[] bytes, String extension, String mime, String digest) {
    private static ServiceException tooLarge(int limit) {
        return new ServiceException("图片或处理结果超过当前上传上限 " + (limit / 1024 / 1024) + " MiB", 400);
    }

    static CatalogImageBytes read(InputStream input, int configuredMax) throws IOException {
        byte[] raw = input.readNBytes(configuredMax + 1);
        if (raw.length == 0) throw bad();
        if (raw.length > configuredMax) throw tooLarge(configuredMax);
        try (var in = new MemoryCacheImageInputStream(new ByteArrayInputStream(raw))) {
            var readers = ImageIO.getImageReaders(in);
            if (!readers.hasNext()) throw bad();
            ImageReader reader = readers.next();
            try {
                String ext = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!ext.equals("png") && !ext.equals("jpeg")) throw bad();
                reader.setInput(in, true, true);
                int w = reader.getWidth(0), h = reader.getHeight(0);
                if (w < 1 || h < 1 || (long) w * h > 8_000_000) throw bad();
                BufferedImage image = reader.read(0);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                if (!ImageIO.write(image, ext, out)) throw bad();
                if (out.size() > configuredMax) throw tooLarge(configuredMax);
                byte[] bytes = out.toByteArray();
                String digest =
                        HexFormat.of()
                                .formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
                return new CatalogImageBytes(
                        bytes, ext.equals("jpeg") ? "jpg" : ext, "image/" + ext, digest);
            } catch (IOException | IllegalArgumentException e) {
                throw bad();
            } catch (NoSuchAlgorithmException e) {
                throw new IllegalStateException(e);
            } finally {
                reader.dispose();
            }
        }
    }

    static ServiceException bad() {
        return new ServiceException("请选择有效 JPG/PNG：最多 800 万像素，上传及处理后均须不超过 5 MiB", 400);
    }
}
