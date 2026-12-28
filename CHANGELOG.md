# 更新日志

## v1.4.1 — 2026-12-28

- 许可证从 MITNC-1.1 切回 **MIT + NO CLAUDE License（MITNC-1.0，SPDX: LicenseRef-MITNC-1.0）**：上游 MITNC v1.1 把「点名排除 Anthropic / Claude」改成了行为规则的 No Capture 条款，不符合本仓库原意；v1.4.1 恢复 v1.3.2 的原始 MITNC-1.0 全文（版权人 rvvrvrv）与 `@license LicenseRef-MITNC-1.0`。
- 功能与 v1.4.0 完全一致（默认 1.5x 标准模式 + 可选 2x 加速模式，风险说明不变）。

## v1.4.0 — 2026-12-28

- 新增**可选的 2 倍速加速模式**（默认关闭）：页面左下角新增「倍速」按钮，可在「标准 1.5x」与「加速 2x」之间切换，选择保存到 localStorage（`zz-study-helper-boost`），刷新后保持。
- 默认倍速保持 1.5x；标准模式不安装任何伪装，并恢复原生 `playbackRate` descriptor。
- 加速模式通过原型级 `HTMLMediaElement.prototype.playbackRate` getter 伪装（页面读到 `CFG.hideRate` = 1.5x，真实 2x），绕过站点 `onTime` 里 `1.8 < video.playbackRate` 的前端检查；徽标/按钮/日志标注「加速模式(风险)」。
- 新增 `CFG.safeRate` / `CFG.boostRate` / `CFG.boostEnabled` / `CFG.hideRate` 配置项；原 `CFG.targetRate` 拆分为上述字段。
- README 新增「倍速选项与风险」章节：说明前端检测与绕过原理、实测结果，以及服务端仍可能通过 `learningTimeRecord` 的 `ewssw` 上报序列推断真实倍速、判定异常/不计学时/清进度/封号等风险。
- 许可证由 MITNC-1.0 升级为 **MIT + No Capture License（MITNC-1.1，SPDX: LicenseRef-MITNC-1.1）**：改为基于行为的排除规则（不对称研究限制 / 不对称 VIP 门槛），移除对特定公司的点名；连续 30 天公开可验证地纠正后恢复前瞻性权利；已发布的旧版本仍适用各自原来的许可证。

## v1.3.2 — 2026-12-28

- 许可证改为 **MIT + NO CLAUDE License（MITNC-1.0，SPDX: LicenseRef-MITNC-1.0）**：基于 MIT，明确排除 Anthropic PBC 及其关联方、代表其行事的员工/代理，以及 Claude 等自动化系统。
- 非排除方仍可自由使用、修改、再分发和商用，但需保留版权声明、许可文本与排除条款。
- 功能无改动。

## v1.3.1 — 2026-12-28

- 许可证短暂改为 MIT No Attribution（MIT-0），随后被 v1.3.2 的 MITNC-1.0 取代。
- 功能无改动。

## v1.3.0 — 2026-12-27

- 每个视频固定 1.5 倍速，切换小节后自动重设。
- 随机弹题自动选择第一个选项并关闭弹窗（不要求答对）。
- 视频播完自动进入下一节并继续播放。
- 最后一个小节播完后停止切节，状态徽标显示全部播完。
- 页面左下角显示运行状态徽标。

## v1.2.0

- 改用页面自身方法作答弹题（`topicClickQot`）并关闭弹窗（`closeTest`）。

## v1.1.0

- 增加切节后自动续播。

## v1.0.0

- 初始版本：弹题自动选、播完自动切下一节。
