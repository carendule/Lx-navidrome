<a href="https://github.com/navidrome/navidrome"><img src="resources/logo-192x192.png" alt="Lx-Navidrome logo" title="lx-navidrome" align="right" height="60px" /></a>

# Lx-Navidrome Music Server

> 🎵 **Navidrome × LX Music** — 将本地音乐库管理与多平台在线音源聚合融为一体的自托管音乐服务

[![基于 Navidrome](https://img.shields.io/badge/based%20on-Navidrome-4EACD5?style=flat-square&logo=github)](https://github.com/navidrome/navidrome)
[![LX Music](https://img.shields.io/badge/integrated-LX%20Music-FF6B6B?style=flat-square)](https://github.com/lyswhut/lx-music-desktop)
[![License](https://img.shields.io/github/license/carendule/lx-navidrome?style=flat-square)](LICENSE)
[![Build](https://img.shields.io/github/actions/workflow/status/carendule/lx-navidrome/pipeline.yml?branch=master&logo=github&style=flat-square)](https://github.com/carendule/lx-navidrome/actions)
[![Docker Pulls](https://img.shields.io/docker/pulls/carendule/lx-navidrome?logo=docker&label=pulls&style=flat-square)](https://hub.docker.com/r/carendule/lx-navidrome)

Lx-Navidrome 是一个基于 [Navidrome](https://github.com/navidrome/navidrome) 的增强版自托管音乐服务器，深度集成了 [LX Music（洛雪音乐）](https://github.com/lyswhut/lx-music-desktop) 的在线功能。你不仅可以管理和串流本地音乐库，还可以通过 LX Music 自定义音源直接在 Web 界面中搜索、同步来自多个主流音乐平台的在线曲目和歌单。

> ⚠️ **声明**：本项目仅供个人学习与技术研究使用，请尊重版权，勿将本项目用于任何商业用途。  
> 🤖 **注意**：项目 90% 以上的代码由 AI 完成，欢迎社区参与改进与审查。

---

## ✨ 核心功能

### 继承自 Navidrome
- 🗂️ 支持**超大本地音乐库**的高效管理与流式播放
- 🎵 支持几乎**所有音频格式**的串流
- 📋 完善的**元数据**读取与展示（专辑封面、歌词、标签等）
- 🎼 出色的**合辑**（Various Artists）与**套装**（多碟专辑）支持
- 👥 **多用户**模式，每位用户拥有独立的播放记录、播放列表与收藏
- ⚡ 极低的**资源占用**
- 🌐 **多平台**支持：macOS、Linux、Windows，提供 **Docker** 镜像
- 📦 覆盖树莓派在内的主流平台的**开箱即用**二进制文件
- 🔄 自动**监控音乐库**变更并更新元数据
- 🎨 基于 [Material UI](https://material-ui.com) 的**可主题化**现代响应式 Web 界面
- 📱 兼容所有 Subsonic / Madsonic / Airsonic [客户端](https://www.navidrome.org/docs/overview/#apps)
- 🔉 按需**转码**，支持 Opus 编码，可按用户/播放器分别设置
- 🌍 支持**多语言**界面(在线功能暂未完善除中文外其他语言)

### 新增：LX Music 在线功能集成 🆕 *"在线功能请 点击用户头像-在线设置 配置"*
- 🔍 **在线音乐搜索**：直接在 Navidrome Web 界面中搜索多平台在线曲目
- 🔄 **在线歌单同步**：直接同步热门歌单或搜索的歌单到Navidrome,自动创建Navidrome歌单,同步任务自动匹配库内已有歌曲入歌单,未匹配到的直接调用lx下载
- 📦 **自定义音源支持**：可从本地文件或 HTTP(S) URL 导入 LX Music 自定义 JS 音源（URL 下载上限为 9 MiB）。链接中的 key/token 只用于下载脚本；解析认证由脚本自行处理。启用的脚本可在下载和歌词解析之间复用运行状态，空闲两分钟后释放。
- ⬇️ **一键缓存/下载**：将在线音乐通过浏览器下载或保存至设置的服务器路径，与本地曲目统一管理,单脚本下载失败自动切换其他脚本尝试
- 📄 **元数据/歌词嵌入**：获取歌曲元数据,封面及歌词,可选嵌入歌曲
- 🔗 **在线/本地统一界面**：本地库与在线音源在同一界面无缝切换

### 新增：MCP功能 🆕
- 🤖 **提供标准MCP**：包含ping|searchSongs|confirmDownload|startDownload|getDownloadStatus|waitDownload标准MCP方法,可集成在任意Agent中使用(已测试 [Moviepilot](https://github.com/jxxghp/MoviePilot)),支持HTTP post,json集成,API路径:/api/mcp
Agent提示词模板请参考 [MCP_AGENT_PROMPT](https://github.com/carendule/Lx-navidrome/blob/develop/MCP_AGENT_PROMPT.md)
---

Several cloud hosting providers partner with us to offer [officially supported, cloud-hosted solutions](https://www.navidrome.org/docs/installation/managed). If you sign up with any of these providers, a share of the revenue funds the development of Navidrome at no additional cost for you.

<a href="https://www.pikapods.com/pods?run=navidrome"><img src="resources/hosting/pikapods.svg" alt="Run on PikaPods" width="200" height="40"></a>
<br>
<a href="https://zenith.hosting/host/navidrome?ref=navidrome"><img src="resources/hosting/zenith.svg" alt="Deploy with Zenith" width="200" height="40"></a>
<br>
<a href="https://store.elfhosted.com/product/navidrome/"><img src="resources/hosting/elfhosted.svg" alt="Deploy on ElfHosted" width="200" height="40"></a>
## 🚀 安装

### Docker（推荐）

```yaml
# docker-compose.yml
version: "3"
services:
  lx-navidrome:
    image: carendule/lx-navidrome:latest
    container_name: lx-navidrome
    restart: unless-stopped
    environment:
      - ND_SCANSCHEDULE=1h
      - ND_LOGLEVEL=info
      - ND_SESSIONTIMEOUT=24h
      - ND_BASEURL=""
    volumes:
      - "./data:/data"
      - "./music:/music:ro"
    ports:
      - "4533:4533"