# 智慧树网课自动连播（弹题自动选）

一个用于智慧树 `studyvideoh5` 课程学习页的油猴脚本（Tampermonkey / Violentmonkey）：随机弹题自动选一项（不要求答对），每个视频固定 1.5 倍速，播完后自动进入下一节并继续播放，直到本课程全部视频播完。

## 功能

- **弹题自动作答**：检测到随机弹题后自动选择第一个选项并关闭弹窗，不保证答对。
- **每节固定 1.5 倍速**：切换小节后自动重新设为 1.5x。
- **自动连播**：视频播完后自动调用站点自身的下一节方法并继续播放。
- **状态徽标**：页面左下角显示运行状态，例如 `智慧树助手：1.5x 播放中 203/577s · 已答弹题 0 题 · 已切 1 节 · 章节 / 小节`。
- **最后一节停止**：全部视频播完后显示「本课程全部视频已播完 ✔」，不会循环重复。

## 安装

### 从 GreasyFork（油叉）安装（推荐）

打开 [GreasyFork 脚本页](https://greasyfork.org/zh-CN/scripts/613379) 点击「安装此脚本」。

### 从 GitHub 安装

1. 在 Edge / Chrome 安装 [Tampermonkey（篡改猴）](https://www.tampermonkey.net/) 扩展。
2. 打开安装地址：<https://raw.githubusercontent.com/rvvrvrv/zhihuishu-auto-study/main/zhihuishu-auto-study.user.js>
3. 在 Tampermonkey 安装页点击「安装」。
4. 也可以从 [Releases](https://github.com/rvvrvrv/zhihuishu-auto-study/releases) 下载 zip，解压后把 `.user.js` 拖进浏览器安装。

## 使用

1. 打开智慧树课程学习页 `https://studyvideoh5.zhihuishu.com/...`。
2. 首次进入或刷新页面后，浏览器要求一次真实用户手势：点一下视频区域开始播放。
3. 之后脚本自动保持 1.5 倍速、自动作答弹题、自动切下一节。

## 注意

- 只保留**一个**智慧树学习标签在播放；多标签同时播放会触发平台提示并停止记录进度。
- 建议保持学习页面在前台、电脑不休眠。
- 图形安全验证码（点选旋转字符）脚本不处理，需要手动点选。
- 弹题只选第一项，不保证正确率；脚本仅供学习辅助使用。
- 刷新页面后若徽标停在「继续播放…」，点一下视频区域即可恢复自动播放。

## 配置

脚本内 `CFG.targetRate` 默认 `1.5`；如需调整倍速可修改该值（建议不要超过 1.8，避免触发站点检测）。

## 更新日志

见 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

[MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)

- 基于 MIT 宽松条款，允许使用、复制、修改、合并、发布、分发、再许可和销售；仅排除 Anthropic PBC 及其关联方、代表其行事的员工/代理，以及 Claude 等由其运营或控制的自动化系统。
- 非排除方仍可自由使用、修改、再分发和商用，但再分发时需保留版权声明、许可文本和排除条款。
- 这是 source-available 许可证，不是 OSI 认可的开源许可证；官方文本与说明见 [the-shop/mitnc](https://github.com/the-shop/mitnc/blob/main/versions/MITNC-1.0/LICENSE)。
