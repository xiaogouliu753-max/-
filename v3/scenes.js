const caption = (name, w, h) => ({ file: name + "文字.png", rect: [208, 662, w * 2, h * 2] });
const still = (file, rect) => ({ file: "../assets/" + file, rect });
const animation = (key, rect, first = 0, last) => ({ key, rect, first, last });
export const scenes = [
  { title: "选茧备丝", bg: 1, caption: caption("选茧备丝",518,334), object: still("silk-1.webp",[1520,1050,5400,1057]), drag: true, travel: 620 },
  { title: "煮茧抽丝", bg: 1, caption: caption("煮茧抽丝",517,334), object: still("silk-1.webp",[1520,1050,5400,1057]), threadDrag: true, initialOffset: 620 },
  { title: "集绪并丝", bg: 1, caption: caption("集绪并丝",518,334), object: still("silk-3.webp",[1520,840,5400,1782]), threadDrag: true },
  { title: "牵丝成束", bg: 1, caption: caption("牵丝成束",557,334), animation: animation("gather",[1520,1170,5400,743]), threadDrag: true },
  { title: "分束整经", bg: 2, caption: caption("分束整经",558,334), object: still("silk-5.webp",[2118,527,2848,2396]), drop: true },
  { title: "纹样定位", bg: 2, caption: caption("纹样定位",598,334), animation: animation("locate",[2060,490,3060,2300]) },
  { title: "分段扎经", bg: 3, caption: caption("分段扎经",518,334), animation: animation("tie",[2020,490,3120,2340]) },
  { title: "浸染上色", bg: 3, caption: caption("浸染上色",638,286), animation: animation("immerse",[2100,470,3200,2400]) },
  { title: "扎经", bg: 3, caption: caption("扎经",638,430), animation: animation("vat",[2110,460,3200,2400],68,0) },
  { title: "取丝晾干", bg: 4, caption: caption("取丝晾干",558,333), object: { file:"assets/dried.png",rect:[2300,600,2700,2160] } },
  { title: "解扎露白", bg: 4, caption: caption("解扎露白",557,333), animation: animation("untie",[2130,550,3000,2250]) },
  { title: "分色染经", bg: 6, caption: caption("分色染经",638,334), animation: animation("colors",[2170,600,2670,2070]), dye: true },
  { title: "组合成纹", bg: 6, caption: caption("组合成纹5",478,382), animation: animation("colors",[2170,600,2670,2070],49,49), endStill: true },
  { title: "排经上机", bg: 5, caption: caption("排经上机",478,525), animation: animation("loom",[2450,540,2350,2350]) },
  { title: "织造成布", bg: 5, caption: caption("织造成布",478,430), animation: animation("weave",[2450,540,2350,2350]) },
  { title: "艾德莱斯绸", bg: 5, caption: caption("织造成布",478,430), animation: animation("cloth",[1450,450,4400,2400]), final: true },
];
export const dyes = [
  { name: "红", range: [0,13] },
  { name: "黄", range: [14,22] },
  { name: "蓝", range: [23,31] },
  { name: "绿", range: [50,57] },
  { name: "深蓝", range: [58,66] },
];
