<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useWalletStore } from '../stores/wallet'
import { storeToRefs } from 'pinia'
import { fetchAllTasks, getArbiter, resolveDispute, type Task } from '../services/contract'
import { useTransaction } from '../composables/useTransaction'

const wallet = useWalletStore()
const { isConnected, account } = storeToRefs(wallet)

const disputedTasks = ref<Task[]>([])
const arbiter = ref('')
const loading = ref(false)
const { loading: txLoading, execute } = useTransaction()

onMounted(async () => {
  if (!isConnected.value) return
  loading.value = true
  try {
    const provider = await wallet.getProvider()
    arbiter.value = await getArbiter(provider)
    const all = await fetchAllTasks(provider, 100)
    disputedTasks.value = all.filter(t => t.state === 'Disputed')
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
})

const isArbiter = () =>
  account.value.toLowerCase() === arbiter.value.toLowerCase()

async function handleResolve(taskId: bigint, approve: boolean) {
  const provider = await wallet.getProvider()
  const signer = await provider.getSigner()
  await execute(async () => resolveDispute(signer, taskId, approve))
  disputedTasks.value = disputedTasks.value.filter(t => t.id !== taskId)
}
</script>

<template>
  <div class="arbitration">
    <h2>Arbitration Panel</h2>

    <div v-if="!isConnected">
      <el-empty description="Connect wallet" />
    </div>
    <div v-else-if="!isArbiter()">
      <el-result icon="warning" title="Access Denied" sub-title="Only the arbiter can access this page" />
    </div>
    <template v-else>
      <div v-if="loading"><el-skeleton :rows="3" animated /></div>
      <div v-else-if="disputedTasks.length === 0">
        <el-empty description="No disputes" />
      </div>
      <div v-else>
        <el-card v-for="task in disputedTasks" :key="task.id.toString()" class="dispute-card">
          <template #header>
            <span>#{{ task.id.toString() }} — {{ task.title }}</span>
          </template>
          <el-descriptions :column="2" size="small">
            <el-descriptions-item label="Creator">{{ task.creator }}</el-descriptions-item>
            <el-descriptions-item label="Freelancer">{{ task.freelancer }}</el-descriptions-item>
            <el-descriptions-item label="Work">{{ task.workLink }}</el-descriptions-item>
          </el-descriptions>
          <div class="actions">
            <el-button type="success" :loading="txLoading" @click="handleResolve(task.id, true)">
              Freelancer Wins
            </el-button>
            <el-button type="danger" :loading="txLoading" @click="handleResolve(task.id, false)">
              Client Wins
            </el-button>
          </div>
        </el-card>
      </div>
    </template>
  </div>
</template>

<style scoped>
.arbitration { max-width: 800px; margin: 0 auto; padding: 20px; }
.dispute-card { margin-bottom: 16px; }
.actions { margin-top: 12px; display: flex; gap: 8px; }
</style>
