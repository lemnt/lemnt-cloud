/** 收银台图标随配置保存，限制尺寸并去除原图元数据，避免依赖对象存储的匿名读权限。 */
export async function prepareChannelIcon(file: File): Promise<string> {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    !file.size ||
    file.size > 5 * 1024 * 1024
  )
    throw Error('请选择不超过 5 MB 的 JPG、PNG 或 WebP 图片');
  const src = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const scale = Math.min(1, 64 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw Error('浏览器不支持图片处理');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/png');
    if (!png.startsWith('data:image/png;base64,') || png.length > 24576)
      throw Error('图标处理失败');
    return png;
  } catch {
    throw Error('无法读取图标，请检查图片内容');
  } finally {
    URL.revokeObjectURL(src);
  }
}
