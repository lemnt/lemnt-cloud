package com.lemnt.common.oss.utils;

import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.net.URL;
import java.util.Iterator;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

/**
 * 图像等比压缩工具类
 *
 * @author: zc
 * @date: 2024/11/19 15:52
 * @version: 1.0.0
 */
public class ImageUtilsV2 {

    /**
     * 目标图片格式
     */
    private static final String[] SUPPORTED_FORMATS = {"jpeg", "png", "gif", "bmp", "webp"};

    /**
     * 目标图片格式
     */
    private static final String TARGET_FORMAT = "jpg";

    /**
     * 白色背景（用于处理透明通道）
     */
    private static final Color TRANSPARENT_BACKGROUND = Color.WHITE;

    /**
     * 提取文件后缀  - 识别不准
     *
     * @param fileName 文件名
     * @return 后缀字符串，不带点，例如 "jpg"
     */
    public static String getSuffix(String fileName) {
        if (fileName == null) {
            return "";
        }
        int idx = fileName.lastIndexOf('.');
        return (idx != -1 && idx < fileName.length() - 1)
                ? fileName.substring(idx + 1).toLowerCase()
                : "";
    }

    /**
     * 获取图片文件流
     *
     * @param imageUrl 图片网络地址
     * @return 文件流
     */
    public static byte[] getInputStream(String imageUrl) {
        try (InputStream inputStream = new URL(imageUrl).openStream()) {
            // 将输入流完全读入字节数组（缓存）
            byte[] imageData = inputStream.readAllBytes();
            // 1. 检测真实图片格式
            String actualFormat = detectImageFormat(new ByteArrayInputStream(imageData));

            // 2. 格式验证和转换
            if (!isSupportedFormat(actualFormat)) {
                return null;
            }
            return convertToJpg(new ByteArrayInputStream(imageData));
        } catch (IOException e) {
            throw new RuntimeException("Image processing failed", e);
        }
    }

    /**
     * 检测图片真实格式
     */
    public static String detectImageFormat(InputStream inputStream) throws IOException {
        try (ImageInputStream imageInputStream = ImageIO.createImageInputStream(inputStream)) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(imageInputStream);
            if (readers.hasNext()) {
                ImageReader reader = readers.next();
                return reader.getFormatName().toLowerCase();
            }
            throw new IOException("Cannot detect image format");
        }
    }

    /**
     * 判断是否为需要处理的格式
     */
    public static Boolean isSupportedFormat(String format) {
        for (String supported : SUPPORTED_FORMATS) {
            if (supported.equals(format)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 图片格式转换
     */
    public static byte[] convertToJpg(InputStream inputStream) throws IOException {
        BufferedImage originalImage = ImageIO.read(inputStream);
        if (originalImage == null) {
            throw new IOException("Failed to read image");
        }

        // 处理透明背景
        BufferedImage convertedImage =
                new BufferedImage(
                        originalImage.getWidth(),
                        originalImage.getHeight(),
                        BufferedImage.TYPE_INT_RGB);
        Graphics2D g = convertedImage.createGraphics();
        g.setBackground(TRANSPARENT_BACKGROUND);
        g.clearRect(0, 0, originalImage.getWidth(), originalImage.getHeight());
        g.drawImage(originalImage, 0, 0, null);
        g.dispose();
        // 转换为JPG格式
        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        ImageIO.write(convertedImage, TARGET_FORMAT, outputStream);
        // 设置JPG压缩质量（0.85为平衡质量和大小的值）
        return outputStream.toByteArray();
    }

    /**
     * 压缩图片，按给定的宽度或高度等比压缩图片，并将其保存为 JPEG 格式
     *
     * @param inputImage 输入图片流-原图
     * @param width      新的宽度
     * @param height     新的高度
     * @throws IOException
     */
    public static byte[] resizeAndSaveImage(InputStream inputImage, int width, int height)
            throws IOException {
        // 读取原图
        BufferedImage originalImage = ImageIO.read(inputImage);

        // 计算等比缩放后的尺寸
        int newWidth = width;
        int newHeight = height;

        double aspectRatio = (double) originalImage.getWidth() / originalImage.getHeight();
        if (width > 0 && height == 0) {
            // 按宽度压缩
            newHeight = (int) (newWidth / aspectRatio);
        } else if (height > 0 && width == 0) {
            // 按高度压缩
            newWidth = (int) (newHeight * aspectRatio);
        } else {
            // 如果都传入了，默认按宽度调整，高度保持等比
            newHeight = (int) (newWidth / aspectRatio);
        }
        // 判断图片是否透明
        boolean isTransparent = isImageTransparent(originalImage);
        // 创建一个新的图像对象，进行缩放
        Image scaledImage =
                originalImage.getScaledInstance(newWidth, newHeight, Image.SCALE_SMOOTH);
        BufferedImage resizedImage =
                new BufferedImage(
                        newWidth,
                        newHeight,
                        isTransparent ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);

        // 将缩放后的图像绘制到新图像中
        Graphics2D g2d = resizedImage.createGraphics();
        g2d.setRenderingHint(
                RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g2d.setComposite(AlphaComposite.Src);
        g2d.drawImage(scaledImage, 0, 0, null);
        g2d.dispose();
        ByteArrayOutputStream bao = new ByteArrayOutputStream();
        // 保存为 JPEG 格式
        ImageIO.write(resizedImage, isTransparent ? "PNG" : "JPEG", bao);
        return bao.toByteArray();
    }

    public static boolean isImageTransparent(BufferedImage image) {
        for (int y = 0; y < image.getHeight(); y++) {
            for (int x = 0; x < image.getWidth(); x++) {
                int pixel = image.getRGB(x, y);
                int alpha = (pixel >> 24) & 0xff;
                if (alpha < 255) {
                    return true; // 找到透明像素
                }
            }
        }
        return false; // 没有找到透明像素
    }
}
