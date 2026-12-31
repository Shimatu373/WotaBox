# WotaBox FX v16

面向 WOTA 艺练习的节拍器、音乐播放器、技图鉴和多人编排工具。这个分支由 [Mitsubanya](https://github.com/Mitsubanya/WotaBox/tree/fx-v16) 在 [Shimatu373 的 WotaBox](https://github.com/Shimatu373/WotaBox) 基础上修改，基于 [上游 0.11.0 的 ff7a943](https://github.com/Shimatu373/WotaBox/tree/ff7a943948f49d1614a191432fbc320e07504851)。[原版说明](https://github.com/Shimatu373/WotaBox/blob/ff7a943948f49d1614a191432fbc320e07504851/README.md) 中的在线站点和安装包对应上游项目。

## 开始练习

- **首页**可以直接输入 30 到 400 之间的 BPM，最多保留三位小数。橙色播放键启动节拍器，底鼓音量和预备拍在「练习」里调节。
- **BPM 测试**支持导入音频或手动点拍，结果显示两位小数。超过 200 BPM 时提示高速度风险。估计的非常规拍型占比超过 10% 时显示占比。强切分和变速段可能影响判断，可以用手动点拍复核。
- **编排**支持横竖屏切换。导入完整音频，新增打师，拖动轨道两端设置上下场时间。长按动作或步伐拖入轨道，选中后拖动边缘裁切。双指放大可细调，播放时人形上方显示当前事件和技的剩余拍点。
- **技库**保留技图鉴、收藏夹和个人技池。编排草稿与主轨音频单独保存在本机，清除应用数据或卸载前请留意。

## 本地运行

使用 Node.js 22.12 或更新的受支持版本，在项目根目录执行以下命令。

```sh
git clone --branch fx-v16 https://github.com/Mitsubanya/WotaBox.git
cd WotaBox
npm ci
npm run dev
```

运行测试并构建网页，静态文件会生成到 `dist/`。

```sh
npm test
npm run test:fx
npm run build
npm run preview
```

如需验证移动端布局、旋转、缩放和吸附，可在构建后运行以下测试。脚本使用本地生成的节拍样本。触觉反馈测试检查调用，实际手感需要在设备上确认。

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/fx/ui-check.py dist
python tests/fx/snap-check.py dist
python tests/fx/rotation-check.py dist
```

## Android 调试版

安装 JDK 21 和 Android SDK 36，配置好 SDK 路径后在项目根目录运行。

```sh
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

Windows 下最后一步使用 `.\gradlew.bat assembleDebug`。调试包输出到 `android/app/build/outputs/apk/debug/app-debug.apk`。

调试版使用 `com.shimatu.wotaui1.debug`，可与 FX v16 独立安装，数据互相隔离。正式构建沿用 FX v16 的应用 ID `com.shimatu.wotaui1`、版本号 `0.10.9` 和版本代码 `32`。覆盖安装还需使用相同签名。仓库不包含签名密钥。

## 源码与致谢

| 路径 | 内容 |
| --- | --- |
| [src/components](src/components) 和 [src/composables](src/composables) | Vue 面板、共享播放状态与练习工具 |
| [src/fx](src/fx) | 导航、底鼓、音频律动、节拍分析与舞台时间轴 |
| [public/wb-live](public/wb-live) | 开场光棒模型、绘制逻辑、报幕与音效 |
| [public/wb-type](public/wb-type) | 字标与字体，附带得意黑、Tomorrow 和 Noto Sans CJK JP 的 OFL 许可文本 |
| [WotaSnap.java](android/app/src/main/java/com/shimatu/wotabox/WotaSnap.java) | Android 轨道吸附时的触觉反馈 |
| [tests/fx](tests/fx) | 编排、节拍与浏览器交互测试 |

感谢 Shimatu373 开发原版 WotaBox。技名、译名、作成者、参考视频和要点等资料沿用上游整理的[中文 WOTA 艺 wiki](https://wotagei.huijiwiki.com/)数据。系列包含基于名称的归类，具体信息请以原词条为准。
