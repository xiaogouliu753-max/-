# 艾德莱斯绸交互网页

GitHub Pages 默认入口为 V3.0。

- [V2.0](https://xiaogouliu753-max.github.io/-/v2/)
- [V1.0](https://xiaogouliu753-max.github.io/-/v1/)
- [V3.0](https://xiaogouliu753-max.github.io/-/v3/)

第一版完整保存在 v1 目录及 v1.0 分支。V2.0 的源代码、素材及手势模型保存在 v2 目录。本次修改前的远端提交已标记为 v2.0。新版源代码保存在 v3 目录。

V3.0 从选茧备丝连续向左拖动到集绪并丝，随后点击工艺素材播放动画。左上文字在操作和播放期间持续显示，切换下一组文字时更新。引导使用提供的拖动、点击 PNG。

分色染经依次点击红、黄、蓝、深蓝染缸，使用原始四阶段动画。染色完成后直接进入编织交互，已移除取丝晾干、解扎露白和原排经、织布动画。上一步可撤回染色，结尾可回到开头。

编织场景根据所提供 TD 工程的经纬线、旋转、扩散逻辑制作浏览器实现。四类纹样按背景文字中的顺序排列为植物纹、器物纹、几何纹、自然物象纹。开启摄像头后，移动手掌旋转，张合拇指与食指扩散或聚拢。也支持拖动旋转、滚轮扩散和按 1 切换纹样。

[下载修复后的 TD 工程与配套素材](https://github.com/xiaogouliu753-max/-/releases/download/v3.0/Atlas-Silk-V3-TouchDesigner.zip)。已在 TouchDesigner 2025.33230 验证素材路径、工程加载与渲染，节点错误报告为空。GitHub Pages 通过浏览器运行编织实现，原生 .toe 文件通过 TouchDesigner 打开。

纹样相册依据所提供 TouchDesigner 工程中的交互规则在浏览器实现。第一只手左右移动轮盘，握拳暂停。第二只手拇指与食指的距离控制弹出纹样的大小。相册含 16 张提供的纹样图片。摄像头需访客在 HTTPS 页面主动授权，画面在本机处理，离开相册时停止摄像头。也支持拖动和点击浏览。

源 GIF 只有约 240 像素高，放大后清晰度受原始素材限制。V3.0 保留原动画配色，已移除 V2.0 补做的绿色阶段。旧版透明 GIF 和帧图集保存在 v2/assets，新版四阶段帧图集保存在 v3/assets。

手势识别使用 MediaPipe Tasks Vision 0.10.21 及 Hand Landmarker 模型，运行文件由本站提供。库的许可证保存在 v2/vendor/LICENSE.txt。浏览器运行实现采用网页轮盘，TouchDesigner 桌面渲染器及 .toe 文件需通过 TouchDesigner 打开。
