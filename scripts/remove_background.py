from PIL import Image
import numpy as np

# 加载图像
img = Image.open("../static/image/logo.png").convert("RGBA")
img_array = np.array(img)

# 创建透明背景版本
# 假设白色背景为 RGB(255,255,255)
mask = (img_array[:, :, :3] == [255, 255, 255]).all(axis=2)
img_array[mask, 3] = 0  # 将白色区域的 Alpha 通道设为 0（透明）
transparent_img = Image.fromarray(img_array)
transparent_img.save("../static/image/logo-foreground.png")

# 保存白底版本（直接复制原图）
img.save("../static/image/logo-background.png")