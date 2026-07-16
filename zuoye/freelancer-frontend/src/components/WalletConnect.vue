<script setup lang="ts">
import { onMounted } from 'vue'
import { useWalletStore } from '../stores/wallet'
import { storeToRefs } from 'pinia'

const wallet = useWalletStore()
const { isConnected, isSepolia, shortAddress, balance, loading } = storeToRefs(wallet)

onMounted(() => {
  wallet.setupListeners()
})

async function handleConnect() {
  try {
    await wallet.connect()
    if (!wallet.isSepolia) {
      await wallet.switchToSepolia()
    }
  } catch (e: unknown) {
    console.error(e)
  }
}

function handleDisconnect() {
  wallet.disconnect()
}
</script>

<template>
  <div class="wallet-connect">
    <template v-if="isConnected">
      <el-tag v-if="!isSepolia" type="danger" size="small">Wrong Network</el-tag>
      <el-button v-if="!isSepolia" size="small" @click="wallet.switchToSepolia()">
        Switch to Sepolia
      </el-button>
      <span class="address">{{ shortAddress }}</span>
      <span class="balance">{{ Number(balance).toFixed(4) }} ETH</span>
      <el-button size="small" @click="handleDisconnect">Disconnect</el-button>
    </template>
    <el-button v-else type="primary" :loading="loading" @click="handleConnect">
      Connect Wallet
    </el-button>
  </div>
</template>

<style scoped>
.wallet-connect {
  display: flex;
  align-items: center;
  gap: 8px;
}
.address {
  font-family: monospace;
  font-size: 14px;
  color: #333;
}
.balance {
  font-size: 13px;
  color: #666;
}
</style>
