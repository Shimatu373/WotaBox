# WotaBox FX v19

面向 WOTA 艺练习的节拍器、音乐播放器、技图鉴和多人编排工具。这个分支由 [Mitsubanya](https://github.com/Mitsubanya/WotaBox/tree/fx-v16) 在 [Shimatu373 的 WotaBox](https://github.com/Shimatu373/WotaBox) 基础上修改，基于 [上游 0.11.0 的 ff7a943](https://github.com/Shimatu373/WotaBox/tree/ff7a943948f49d1614a191432fbc320e07504851)。[原版说明](https://github.com/Shimatu373/WotaBox/blob/ff7a943948f49d1614a191432fbc320e07504851/README.md) 中的在线站点和安装包对应上游项目。

## 开始练习

- **首页**可以直接输入 30 到 400 之间的 BPM，最多保留三位小数。橙色播放键启动节拍器，底鼓音量和预备拍在「练习」里调节。
- **BPM 测试**支持导入音频、听取手机内音或手动点拍，结果显示两位小数。超过 200 BPM 时提示高速度风险。估计的非常规拍型占比超过 10% 时显示占比。强切分和变速段可能影响判断，可以用手动点拍复核。
- **编排**支持横竖屏切换。导入完整音频，新增打师，拖动轨道两端设置上下场时间。长按动作或步伐拖入轨道，选中后拖动边缘裁切。双指放大可细调，播放时人形上方显示当前事件和技的剩余拍点。
- **技库**保留技图鉴、收藏夹和个人技池。编排草稿与主轨音频单独保存在本机，清除应用数据或卸载前请留意。

## 离线技图鉴

在「技库 → 技图鉴」搜索原名、译名、别名或技连出处。「含技连」显示附有时间标注的技，「仅分段」只显示有视频分段记录但未找到独立词条的技。这些技同样可以收藏、标记熟练度和加入编排。点开技名即可查看出处和时间，只有访问外部链接才需要联网。

本版移除了 v18 的联网刷新和验证窗口。图鉴内置 1,048 条记录，其中 626 个独立词条、413 条仅分段记录、5 条关联技及 4 条原有补录。合并同页异名时保留同一收藏夹里较高的学习进度。旧下载记录仅在迁移收藏时用于匹配技名或标题。

数据核对范围包括[技分类](https://wotagei.huijiwiki.com/wiki/分类:技)、[技连](https://wotagei.huijiwiki.com/wiki/分类:技连)和[多人技连](https://wotagei.huijiwiki.com/wiki/分类:多人技连)。13 个解析页可读取分段表。白狐的《解体新書》及らて、はら、かえで的《My Favorite Skills》仅补入能从单技资料交叉确认的分段。部分期数的表格仍为空。仅有时间记录的技不推断难度、作者或八拍数。

## 用后台音乐测试 BPM

1. 在 Android 10 或更高版本的手机上，先用其他应用播放歌曲。最好选一个鼓点清楚的段落。
2. 打开「练习 → BPM 测试 → 手机内音」，点「开始听取」，按系统提示允许录音和共享。若系统要求选择应用，请选择正在播放音乐的应用。
3. 有声音后自动采样 20 秒。听满 8 秒即可点「立即分析」。结果可直接送到节拍器，拍型占比仅反映采样片段。
4. 点「取消」、切换测试方式、离开 BPM 页面或停止系统共享都能结束采集。若一直收不到内音，约 7 秒后自动结束。

Android 的[播放音频捕获](https://developer.android.com/media/platform/av-capture)需要录音权限和每次单独的共享授权。应用只接收其他应用允许共享的媒体、游戏和未标注类型的播放音频，排除自身的声音。不会启动麦克风、抓取屏幕画面或将音频写到文件。多个应用同时发声时可能混在一起。音乐应用禁止内录、设备策略限制或不同用户空间都可能导致静音，此时可改用文件或点拍。网页版和较旧的 Android 设备保留文件与点拍两种模式。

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

如需验证移动端布局、旋转、缩放和吸附，可在构建后运行以下测试。脚本使用本地生成的节拍样本。内音测试用模拟的原生接口输入 PCM 数据。系统授权、跨应用采集和振动手感需要在 Android 设备上确认。

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/fx/ui-check.py dist
python tests/fx/wiki-offline-check.py dist
python tests/fx/playback-check.py dist
python tests/fx/snap-check.py dist
python tests/fx/rotation-check.py dist
```

## Android 调试版

安装 JDK 21 和 Android SDK 36，配置好 SDK 路径后在项目根目录运行。

```sh
npm run build
npx cap sync android
cd android
./gradlew testDebugUnitTest assembleDebug
```

Windows 下最后一步使用 `.\gradlew.bat testDebugUnitTest assembleDebug`。调试包输出到 `android/app/build/outputs/apk/debug/app-debug.apk`。

调试版使用 `com.shimatu.wotaui1.debug`，可与 FX 正式版独立安装，数据互相隔离。正式构建沿用 FX v16 的应用 ID `com.shimatu.wotaui1`。本版版本号为 `0.11.0-fx.19`，版本代码为 `35`。覆盖安装还需使用相同签名。仓库不包含签名密钥。

## 源码与致谢

| 路径 | 内容 |
| --- | --- |
| [src/components](src/components) 和 [src/composables](src/composables) | Vue 面板、共享播放状态与练习工具 |
| [src/fx](src/fx) | 导航、底鼓、音频律动、节拍分析与舞台时间轴 |
| [src/data/wiki/entries.js](src/data/wiki/entries.js) | 离线补录的技名、别名、解析出处和视频时间 |
| [public/wb-live](public/wb-live) | 开场光棒模型、绘制逻辑、报幕与音效 |
| [public/wb-type](public/wb-type) | 字标与字体，附带得意黑、Tomorrow 和 Noto Sans CJK JP 的 OFL 许可文本 |
| [WotaPlayback.java](android/app/src/main/java/com/shimatu/wotabox/WotaPlayback.java) 和 [PlaybackCaptureService.java](android/app/src/main/java/com/shimatu/wotabox/PlaybackCaptureService.java) | Android 内音授权、前台服务和音频采样 |
| [WotaSnap.java](android/app/src/main/java/com/shimatu/wotabox/WotaSnap.java) | Android 轨道吸附时的触觉反馈 |
| [tests/fx](tests/fx) | 编排、节拍与浏览器交互测试 |

感谢 Shimatu373 开发原版 WotaBox。技名、译名、作成者、参考视频和要点等资料沿用上游整理的[中文 WOTA 艺 wiki](https://wotagei.huijiwiki.com/)数据。系列包含基于名称的归类，具体信息请以原词条为准。
