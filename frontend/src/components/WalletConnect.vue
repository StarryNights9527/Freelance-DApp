<template>
  <div class="wallet-connect">
    <template v-if="wallet.isConnected">
      <div class="connected-info">
        <div class="network-badge" :class="{ sepolia: wallet.isSepolia, wrong: !wallet.isSepolia }">
          <span class="dot"></span>
          {{ wallet.isSepolia ? 'Sepolia' : 'Wrong Network' }}
        </div>
        <div class="address-badge">
          <span class="addr">{{ wallet.formatAddress(wallet.address) }}</span>
        </div>
        <div class="balance-badge">
          <el-icon :size="14"><Coin /></el-icon>
          <span>{{ parseFloat(wallet.balance).toFixed(4) }} ETH</span>
        </div>
        <button class="disconnect-btn" @click="wallet.disconnect" title="断开连接">
          <el-icon :size="16"><SwitchButton /></el-icon>
        </button>
      </div>
    </template>
    <template v-else>
      <button class="connect-btn" @click="handleConnect">
        <el-icon :size="18"><Wallet /></el-icon>
        <span>连接 MetaMask</span>
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { Wallet, Coin, SwitchButton } from '@element-plus/icons-vue'
import { useWalletStore } from '../stores/wallet'
import { ElMessage } from 'element-plus'

const wallet = useWalletStore()

async function handleConnect() {
  try {
    await wallet.connect()
    ElMessage.success('钱包已连接')
  } catch (e: any) {
    ElMessage.error(e.message || '连接失败')
  }
}

onMounted(() => {
  wallet.startListeners()
})
</script>

<style scoped>
.wallet-connect {
  display: flex;
  align-items: center;
}

/* ---- Connect button ---- */
.connect-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border: none;
  border-radius: 12px;
  background: var(--gradient-primary);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
  box-shadow: 0 4px 16px var(--accent-glow);
  font-family: inherit;
}

.connect-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 24px rgba(108, 92, 231, 0.35);
}

.connect-btn:active {
  transform: translateY(0);
}

/* ---- Connected state ---- */
.connected-info {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: 14px;
  padding: 6px 8px 6px 14px;
}

.network-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
  white-space: nowrap;
}

.network-badge.sepolia {
  background: rgba(0, 214, 143, 0.1);
  color: var(--success);
}

.network-badge.wrong {
  background: rgba(255, 77, 106, 0.1);
  color: var(--danger);
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.address-badge {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 13px;
  color: var(--text-secondary);
  padding: 4px 8px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 6px;
}

.balance-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--success);
  padding: 4px 8px;
}

.disconnect-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: rgba(255, 77, 106, 0.08);
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.2s;
}

.disconnect-btn:hover {
  background: rgba(255, 77, 106, 0.18);
  color: var(--danger);
}

/* ---- Responsive ---- */
@media (max-width: 768px) {
  .address-badge,
  .balance-badge {
    display: none;
  }

  .connected-info {
    padding: 6px 8px;
  }
}
</style>
