<template>
  <div class="profile">
    <div class="page-header">
      <h2>个人中心</h2>
      <p class="page-sub">管理您的钱包和账户信息</p>
    </div>

    <div v-if="!wallet.isConnected" class="connect-prompt">
      <div class="prompt-card">
        <div class="prompt-icon">
          <el-icon :size="36"><Wallet /></el-icon>
        </div>
        <h3>未连接钱包</h3>
        <p>请先连接 MetaMask 钱包以查看个人中心</p>
      </div>
    </div>

    <template v-else>
      <div class="profile-layout">
        <div class="profile-main">
          <div class="wallet-card">
            <div class="wallet-header">
              <div class="avatar">
                <span>{{ wallet.address.slice(2, 4).toUpperCase() }}</span>
              </div>
              <div class="wallet-info">
                <div class="role-badges">
                  <span v-if="isOwner" class="role-badge owner">Owner</span>
                  <span v-if="isArbiter" class="role-badge arbiter">Arbiter</span>
                  <span v-if="!isOwner && !isArbiter" class="role-badge user">User</span>
                </div>
                <span class="address-text mono">{{ wallet.address }}</span>
              </div>
            </div>

            <div class="balance-cards">
              <div class="balance-card">
                <div class="bal-icon eth-icon">
                  <el-icon :size="18"><Coin /></el-icon>
                </div>
                <div class="bal-info">
                  <span class="bal-label">ETH 余额</span>
                  <span class="bal-value">{{ parseFloat(wallet.balance).toFixed(6) }} ETH</span>
                </div>
              </div>
              <div class="balance-card">
                <div class="bal-icon pending-icon">
                  <el-icon :size="18"><Money /></el-icon>
                </div>
                <div class="bal-info">
                  <span class="bal-label">可提取余额</span>
                  <span class="bal-value" v-if="pendingBalance !== null">{{ formatEth(pendingBalance) }} ETH</span>
                  <span class="bal-loading" v-else>加载中...</span>
                </div>
              </div>
            </div>

            <div class="wallet-actions">
              <button
                class="action-btn btn-primary"
                :disabled="!pendingBalance || pendingBalance <= 0n || withdrawing"
                @click="handleWithdraw"
              >
                <span v-if="withdrawing" class="spinner"></span>
                <span v-else>提款</span>
              </button>
              <button class="action-btn btn-secondary" @click="wallet.refreshBalance">
                <el-icon><Refresh /></el-icon> 刷新余额
              </button>
              <router-link to="/my-tasks" class="action-btn btn-secondary">
                <el-icon><List /></el-icon> 我的任务
              </router-link>
              <router-link v-if="isArbiter" to="/arbitration" class="action-btn btn-warning-link">
                <el-icon><Warning /></el-icon> 仲裁面板
              </router-link>
            </div>
          </div>

          <div v-if="isOwner" class="admin-card">
            <h3 class="card-title">管理员功能</h3>
            <p class="card-desc">更换仲裁者地址</p>
            <div class="admin-form">
              <el-input
                v-model="newArbiter"
                placeholder="输入新的仲裁者合约地址"
                class="admin-input"
              />
              <button
                class="action-btn btn-warning"
                :disabled="!newArbiter || settingArbiter"
                @click="handleSetArbiter"
              >
                <span v-if="settingArbiter" class="spinner"></span>
                <span v-else>更换仲裁者</span>
              </button>
            </div>
          </div>
        </div>

        <div class="profile-sidebar">
          <div class="tips-card">
            <h4>平台说明</h4>
            <ul>
              <li>发布任务时赏金将锁定在智能合约中</li>
              <li>任务完成并通过验收后，赏金自动结算</li>
              <li>平台收取 5% 作为服务费</li>
              <li>争议由仲裁者裁定赏金归属</li>
            </ul>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { ethers } from 'ethers'
import { ElMessage } from 'element-plus'
import { Coin, Money, Refresh, List, Warning } from '@element-plus/icons-vue'
import { useWalletStore } from '../stores/wallet'
import { getPendingWithdrawal, getOwner, getArbiter, withdraw, setArbiter } from '../services/contract'
import { useTransaction } from '../composables/useTransaction'

const wallet = useWalletStore()
const pendingBalance = ref<bigint | null>(null)
const isOwner = ref(false)
const isArbiter = ref(false)
const newArbiter = ref('')
const { execute: executeWithdraw, loading: withdrawing } = useTransaction()
const { execute: executeSetArbiter, loading: settingArbiter } = useTransaction()

function formatEth(wei: bigint) {
  return parseFloat(ethers.formatEther(wei)).toFixed(6)
}

async function loadData() {
  if (!wallet.address) return
  try {
    const [bal, owner, arbiter] = await Promise.all([
      getPendingWithdrawal(wallet.address),
      getOwner(),
      getArbiter(),
    ])
    pendingBalance.value = bal
    isOwner.value = wallet.address.toLowerCase() === owner.toLowerCase()
    isArbiter.value = wallet.address.toLowerCase() === arbiter.toLowerCase()
  } catch {
    pendingBalance.value = null
  }
}

async function handleWithdraw() {
  try {
    await executeWithdraw(
      () => withdraw(),
      { successMsg: '提款成功，请刷新余额' },
    )
    await loadData()
    await wallet.refreshBalance()
  } catch {}
}

async function handleSetArbiter() {
  if (!ethers.isAddress(newArbiter.value)) {
    ElMessage.error('请输入有效的地址')
    return
  }
  try {
    await executeSetArbiter(
      () => setArbiter(newArbiter.value),
      { successMsg: '仲裁者已更换' },
    )
    newArbiter.value = ''
  } catch {}
}

onMounted(loadData)
watch(() => wallet.address, loadData)
</script>

<style scoped>
.profile {
  max-width: 100%;
}

.page-header {
  margin-bottom: 28px;
}

.page-header h2 {
  font-size: 26px;
  font-weight: 700;
  margin-bottom: 4px;
}

.page-sub {
  color: var(--text-secondary);
  font-size: 15px;
}

/* ---- Connect prompt ---- */
.connect-prompt {
  text-align: center;
  max-width: 480px;
  margin: 0 auto;
}

.prompt-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 48px 24px;
}

.prompt-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--accent-subtle);
  color: var(--accent-light);
  margin-bottom: 16px;
}

.prompt-card h3 {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 8px;
}

.prompt-card p {
  color: var(--text-secondary);
  font-size: 14px;
}

/* ---- Layout ---- */
.profile-layout {
  display: grid;
  grid-template-columns: 1fr 280px;
  gap: 28px;
  align-items: start;
}

/* ---- Wallet Card ---- */
.wallet-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-xl);
  padding: 28px;
  margin-bottom: 20px;
}

.wallet-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: var(--gradient-primary);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  flex-shrink: 0;
}

.wallet-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.role-badges {
  display: flex;
  gap: 6px;
}

.role-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 10px;
  border-radius: 5px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.role-badge.owner {
  background: rgba(255, 77, 106, 0.15);
  color: var(--danger);
}

.role-badge.arbiter {
  background: rgba(245, 166, 35, 0.15);
  color: var(--warning);
}

.role-badge.user {
  background: rgba(108, 92, 231, 0.1);
  color: var(--accent-light);
}

.address-text {
  font-size: 14px;
  color: var(--text-secondary);
}

.mono {
  font-family: 'SF Mono', 'Fira Code', monospace;
  word-break: break-all;
}

/* ---- Balance Cards ---- */
.balance-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 14px;
  margin-bottom: 24px;
}

.balance-card {
  display: flex;
  align-items: center;
  gap: 14px;
  background: rgba(255, 255, 255, 0.015);
  border: 1px solid rgba(255, 255, 255, 0.04);
  border-radius: 12px;
  padding: 16px 20px;
}

.bal-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  flex-shrink: 0;
}

.eth-icon {
  background: rgba(108, 92, 231, 0.1);
  color: var(--accent-light);
}

.pending-icon {
  background: rgba(0, 214, 143, 0.1);
  color: var(--success);
}

.bal-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bal-label {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.bal-value {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.bal-loading {
  font-size: 13px;
  color: var(--text-muted);
  font-style: italic;
}

/* ---- Action buttons ---- */
.wallet-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 20px;
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.25s;
  font-family: inherit;
  text-decoration: none;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--gradient-primary);
  color: #fff;
  box-shadow: 0 4px 16px var(--accent-glow);
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 24px var(--accent-glow);
}

.btn-secondary {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  color: var(--text-secondary);
}

.btn-secondary:hover {
  color: var(--text-primary);
  border-color: var(--card-border-hover);
}

.btn-warning-link {
  background: rgba(245, 166, 35, 0.1);
  border: 1px solid rgba(245, 166, 35, 0.2);
  color: var(--warning);
}

.btn-warning-link:hover {
  background: rgba(245, 166, 35, 0.18);
}

.btn-warning {
  background: var(--gradient-warning);
  color: #fff;
  box-shadow: 0 4px 16px var(--warning-glow);
}

.btn-warning:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 24px var(--warning-glow);
}

.spinner {
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ---- Admin Card ---- */
.admin-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-xl);
  padding: 24px 28px;
}

.card-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}

.card-desc {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 20px;
}

.admin-form {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.admin-input {
  flex: 1;
  min-width: 280px;
}

/* ---- Sidebar ---- */
.tips-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 24px;
  position: sticky;
  top: 84px;
}

.tips-card h4 {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 14px;
  color: var(--text-primary);
}

.tips-card ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.tips-card li {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 2;
  padding-left: 16px;
  position: relative;
}

.tips-card li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 11px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--accent);
}

/* ---- Responsive ---- */
@media (max-width: 900px) {
  .profile-layout {
    grid-template-columns: 1fr;
  }

  .tips-card {
    position: static;
  }
}

@media (max-width: 640px) {
  .wallet-card {
    padding: 20px;
  }

  .wallet-header {
    flex-direction: column;
    align-items: flex-start;
    text-align: center;
  }

  .balance-cards {
    grid-template-columns: 1fr;
  }

  .wallet-actions {
    flex-direction: column;
  }

  .action-btn {
    width: 100%;
    justify-content: center;
  }

  .admin-form {
    flex-direction: column;
  }

  .admin-input {
    min-width: 0;
  }

  .admin-form .action-btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
