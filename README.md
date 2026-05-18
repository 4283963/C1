# 微型民航客机信号追踪系统

基于 ADS-B 1090MHz 信号的民航客机实时追踪系统。

## 系统架构

```
┌─────────────────┐    UDP广播     ┌─────────────────┐    WebSocket    ┌─────────────────┐
│  data-collector │ ─────────────▶ │ decoder-service │ ─────────────▶ │  viewer-client  │
│   (Go语言)      │   原始ADS-B    │  (Node.js)      │   解码后数据    │  (Vue3+Three.js)│
│  模拟硬件采集   │   二进制报文   │  解码+持久化    │   实时推送      │   3D可视化      │
└─────────────────┘                └─────────────────┘                └─────────────────┘
                                            │
                                            ▼
                                    ┌─────────────────┐
                                    │     Redis       │
                                    │  数据持久化      │
                                    └─────────────────┘
```

## 模块说明

### 1. data-collector (Go)
- 模拟从硬件接收原始 1090MHz ADS-B 字节流
- 生成 DF17 格式报文（Downlink Format 17）
- 通过 UDP 定时广播报文数据
- 支持多架飞机模拟

### 2. decoder-service (Node.js)
- 多文件架构设计
- 订阅 UDP 广播接收原始报文
- ADS-B 报文解码：
  - A-Length 自适应长度校验
  - CPR (Compact Position Reporting) 奇偶帧位置解码
  - 经纬度、高度、航向计算
  - 呼号（Callsign）提取
- 解码结果持久化至 Redis
- 通过 WebSocket 实时推送给前端

### 3. viewer-client (Vue3 + Three.js)
- 多组件架构
- WebSocket 实时数据订阅
- 3D 地球场景渲染
- 飞机模型动态绘制
- 航迹线可视化
- 高度分层色彩渲染

## 快速开始

### 使用 Docker Compose

```bash
# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 停止服务
docker-compose down
```

### 手动启动

1. **启动 Redis**
```bash
redis-server
```

2. **启动 decoder-service**
```bash
cd decoder-service
npm install
npm start
```

3. **启动 data-collector**
```bash
cd data-collector
go run .
```

4. **启动 viewer-client**
```bash
cd viewer-client
npm install
npm run dev
```

访问 http://localhost:5173 查看 3D 追踪界面。
