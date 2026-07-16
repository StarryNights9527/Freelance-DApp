<<<<<<< HEAD
# Freelance DApp

基于以太坊智能合约的去中心化自由职业者平台，结合 IPFS 存储与 Go 后端，实现链上任务发布、赏金托管、作品提交与争议仲裁。

雇主发布任务时 ETH 赏金由智能合约托管，自由职业者通过 IPFS 提交作品，雇主验收后资金自动释放。超时退款、争议仲裁全部由合约处理，无需第三方信任。

## 架构概览

```
浏览器 (MetaMask)
    │
    ├── 交易 ────► 以太坊 Sepolia 测试网 (智能合约)
    │                   ├── FreelanceAccess    (权限控制、费用、提现)
    │                   ├── FreelanceCore      (任务创建、提交、验收)
    │                   └── FreelanceDispute   (超时退款、争议仲裁)
    │
    ├── 文件上传 ──► Pinata IPFS (去中心化存储)
    │
    └── REST API ──► Go 后端 (localhost:8080)
                        ├── 事件同步服务 (轮询链上日志)
                        ├── Gin HTTP API
                        └── SQLite (链上数据缓存)
```

## 任务状态流转

```
Active (进行中) ──► Submitted (已提交) ──► Completed (已完成，雇主验收通过)
  │                    │
  │                    ├──► Disputed (争议中) ──► Completed / Cancelled (仲裁裁决)
  │
  ├──► Cancelled (已取消，雇主主动取消)
  └──► Expired (已超时，到期退款)
```

## 技术栈

| 层级 | 技术 |
|------|------|
| 智能合约 | Solidity ^0.8.20, Hardhat 3, OpenZeppelin v5 |
| 后端 | Go 1.25, Gin, GORM, go-ethereum |
| 数据库 | SQLite (glebarez, 纯 Go 实现) |
| 前端 | Vue 3, Vue Router, Pinia, Element Plus, Ethers.js, Vite |
| 存储 | IPFS (Pinata) |
| 区块链 | 以太坊 Sepolia 测试网 |

## 项目结构

```
dapp_go/
├── backend/                       # Go 后端
│   ├── main.go                    # 入口文件
│   ├── config/config.go           # 配置加载 (.env)
│   ├── models/task.go             # 数据模型 (Task, TaskEvent, User)
│   ├── handlers/task.go           # REST API 路由处理
│   ├── services/
│   │   ├── sync.go                # 链上事件同步服务
│   │   └── ipfs.go                # Pinata IPFS 上传服务
│   ├── .env.example               # 环境变量模板
│   └── go.mod
│
├── frontend/                      # Vue 3 前端
│   ├── src/
│   │   ├── views/               # 页面组件
│   │   ├── components/          # 公共组件
│   │   ├── services/          # API 和合约服务
│   │   ├── stores/            # Pinia 状态管理
│   │   └── router/            # 路由配置
│   ├── package.json
│   └── vite.config.ts
│
└── zuoye/                         # 智能合约 (Hardhat 3)
    ├── contracts/
    │   ├── FreelanceAccess.sol    # 权限控制与平台费用
    │   ├── FreelanceCore.sol      # 核心业务逻辑
    │   ├── FreelanceDispute.sol   # 争议处理与仲裁
    │   └── interfaces/
    │       └── IFreelanceTypes.sol # 类型与枚举定义
    ├── ignition/
    │   └── modules/          # 部署脚本
    ├── test/                  # 测试用例
    ├── hardhat.config.ts
    └── package.json
```

## 智能合约说明

### FreelanceAccess（权限与费用）
- 继承 OpenZeppelin 的 `Ownable` 和 `ReentrancyGuard`
- 平台费率：5%（500 个基点）
- 采用 `pendingWithdrawals` 内部记账，不直接转账（防重入）
- 设置仲裁者地址，用于争议裁决

### FreelanceCore（核心业务）
- `createTask(title, duration)` — 雇主创建任务，锁定 ETH 赏金，设定截止时间
- `submitWork(taskId, workLink)` — 自由职业者提交作品 IPFS 链接
- `approveWork(taskId)` — 雇主验收通过，赏金释放给自由职业者（扣除 5% 平台费）
- `cancelTask(taskId)` — 雇主取消进行中的任务，全额退还赏金

### FreelanceDispute（争议仲裁）
- `refundExpiredTask(taskId)` — 任务超时后任何人可触发退款
- `disputeTask(taskId)` — 自由职业者对已提交任务发起争议
- `resolveDispute(taskId, approve)` — 仲裁者裁决：approve=true 乙方胜诉放款，false 甲方胜诉退款

## 后端 API

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/tasks` | 任务列表（支持分页、状态筛选、关键词搜索） |
| GET | `/api/tasks/:id` | 查看任务详情及关联事件 |
| GET | `/api/tasks/:id/events` | 查看某个任务的事件日志 |
| GET | `/api/users/:address/tasks` | 查询用户创建或承接的任务 |
| POST | `/api/upload` | 上传文件至 IPFS（multipart 表单） |
| GET | `/api/stats` | 平台统计数据（任务总数、累计赏金） |

事件同步服务每 15 秒轮询 Sepolia 链上事件，同时每 10 分钟执行一次完整重同步，防止遗漏区块。

## 快速开始

### 环境要求

- Go 1.25+
- Node.js 18+
- MetaMask 钱包
- Sepolia RPC 节点（Alchemy / Infura）
- Pinata 账号（用于 IPFS 上传）

### 1. 安装依赖

```bash
# 合约工程
cd zuoye
npm install

# 后端
cd ../backend
go mod download

# 前端
cd ../frontend
npm install
```

### 2. 配置环境变量

```bash
cd backend
copy .env.example .env
# 编辑 .env 文件，填入以下变量
```

### 3. 编译与测试合约

```bash
cd zuoye
npx hardhat compile
npx hardhat test
```

### 4. 部署合约到 Sepolia

```bash
cd zuoye
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat ignition deploy --network sepolia ignition/modules/FreelanceDispute.ts
```

### 5. 启动后端

```bash
cd backend
go run main.go
```

API 服务启动在 `http://localhost:8080`。

### 6. 启动前端

```bash
cd frontend
npm run dev
```

前端访问 `http://localhost:5173`。

## 环境变量

### 后端环境变量

| 变量 | 必填 | 说明 |
|------|------|------|
| `SEPOLIA_RPC_URL` | 是 | Sepolia RPC 节点地址（Alchemy/Infura） |
| `CONTRACT_ADDRESS` | 是 | 已部署的 FreelanceDispute 合约地址 |
| `PINATA_JWT` | 是 | Pinata API 的 JWT 令牌 |
| `PINATA_GATEWAY` | 否 | IPFS 网关地址（默认：`https://gateway.pinata.cloud`） |
| `DB_PATH` | 否 | SQLite 数据库路径（默认：`./data/freelance.db`） |
| `PORT` | 否 | API 服务端口（默认：`8080`） |

### 合约部署环境变量

| 变量 | 必填 | 说明 |
|------|------|------|
| `SEPOLIA_RPC_URL` | 是 | Sepolia RPC |
| `SEPOLIA_PRIVATE_KEY` | 是 | 部署用私钥 |
| `ETHERSCAN_API_KEY` | 否 | 合约验证 |

## 核心功能

### 任务发布
- 雇主可创建任务并锁定 ETH 赏金
- 设置任务截止时间
- 赏金由智能合约托管，确保资金安全

### 作品提交
- 自由职业者通过 IPFS 提交作品
- 支持任意类型文件上传
- 作品永久存储在 IPFS 网络

### 验收与结算
- 雇主验收通过后自动结算
- 扣除 5% 平台服务费
- 资金转入待提款余额，用户可随时提取

### 超时退款
- 任务到期未提交可申请退款
- 任何人可触发退款操作
- 资金原路返回雇主

### 争议仲裁
- 提交后可发起争议
- 仲裁者进行裁决
- 裁决结果直接执行

## 本地运行完整流程

```bash
# 1. 合约编译与测试
cd zuoye
npm install
npx hardhat compile
npx hardhat test

# 2. 配置后端环境
cd ../backend
copy .env.example .env
# 编辑 .env 填入配置

# 3. 启动后端
go run main.go

# 4. 启动前端（新开终端
cd ../frontend
npm install
npm run dev
```

## License

MIT

