# 栗格演示片音效

[观看 73 秒演示](https://zy-tolearn.github.io/ligrid/ligrid-promo.mp4) · [成片文件](../../site/ligrid-promo.mp4)

在仓库根目录用 Node.js 20.10 或更高版本运行以下命令。脚本只用 Node.js 内置模块。

```sh
node scripts/promo-audio/sounds.mjs
```

`out/promo-sfx/` 里会生成 16 个音效文件和一条与成片等长的 `ligrid-sfx.wav`。这条 48 kHz 立体声音轨只含音效，放在剪辑时间线第 0 帧就能对齐画面。再次运行会覆盖这些 WAV 文件。

## 调整声音

在 [cues.json](cues.json) 里改触发时机和音量。每行依次记录从 0 开始的帧号、音效名和线性增益。比如 `[621, "open", 0.42]` 表示在第 621 帧（20.70 秒）播放开盖声，增益为 0.42。把增益减半约等于调低 6 dB。改完重新运行脚本。

在 [sounds.mjs](sounds.mjs) 里改音色。`lid` 用两次相隔几毫秒的撞击模拟塑料边缘和盒身的共振。`slide` 生成收拢和摊开声。`logo` 把落位声与 G5、C6 两个音叠在一起。噪声使用固定种子，方便反复调整和比较。

演示片配乐为 Kevin MacLeod 的 [Getting it Done](https://incompetech.com/)，按画面剪辑并与自制音效混音。配乐遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，原曲和录屏工程单独管理。
