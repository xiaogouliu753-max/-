# 艾德莱斯绸交互网页

GitHub Pages 默认入口为 V3.0。V3.0 改善了丝线拖动，并固定浸染动画中染缸的大小与位置。

- [V3.0](https://xiaogouliu753-max.github.io/-/v3/)

- [V2.0](https://xiaogouliu753-max.github.io/-/v2/)
- [V1.0](https://xiaogouliu753-max.github.io/-/v1/)

旧版本同时保存在 v1.0 分支。V2.0 的源代码、素材及手势模型保存在 v2 目录。

工艺素材点击后播放，播放结束后再次点击继续。分色染经依次点击红、黄、蓝、绿、深蓝染缸。上一步可撤回到染色前的状态，结尾可回到开头。

纹样相册依据所提供 TouchDesigner 工程中的交互规则在浏览器实现。第一只手左右移动轮盘，握拳暂停。第二只手拇指与食指的距离控制弹出纹样的大小。相册含 16 张提供的纹样图片。摄像头需访客在 HTTPS 页面主动授权，画面在本机处理，离开相册时停止摄像头。也支持拖动和点击浏览。

源 GIF 只有约 240 像素高，放大后清晰度受原始素材限制。原 GIF 中合并的黄绿色经线已拆出独立绿色染色阶段。透明 GIF 和用于精确控制播放、暂停及分段的透明帧图集均保存在 v2/assets。

手势识别使用 MediaPipe Tasks Vision 0.10.21 及 Hand Landmarker 模型，运行文件由本站提供。库的许可证保存在 v2/vendor/LICENSE.txt。浏览器运行实现采用网页轮盘，TouchDesigner 桌面渲染器及 .toe 文件需通过 TouchDesigner 打开。
