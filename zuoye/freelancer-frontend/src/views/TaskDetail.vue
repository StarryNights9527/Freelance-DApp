<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWalletStore } from '../stores/wallet'
import { storeToRefs } from 'pinia'
import {
  getTask, approveWork, cancelTask, submitWork, disputeTask,
  resolveDispute, refundExpiredTask, withdraw, getPendingWithdrawal,
  getArbiter, getOwner,
  type Task,
} from '../services/contract'
import { useTransaction } from '../composables/useTransaction'
import { ethers } from 'ethers'

const route = useRoute()
const router = useRouter()
const wallet = useWalletStore()
const { isConnected, account } = storeToRefs(wallet)

const taskId = computed(() => BigInt(route.params.id as string))
const task = ref<Task | null>(null)
const arbiter = ref('')
const ownerAddr = ref('')
const pendingWithdrawal = ref('0')
const loading = ref(false)

const { loading: txLoading, execute } = useTransaction()

const workLink = ref('ipfs://QmTest123')
const showSubmitForm = ref(false)

type Role = 'creator' | 'freelancer' | 'arbiter' | 'owner' | 'stranger'
const role = computed<Role>(() => {
  if (!task.value || !account.value) return 'stranger'
  const addr = account.value.toLowerCase()
  if (task.value.creator.toLowerCase() === addr) return 'creator'
  if (task.value.freelancer.toLowerCase() === addr) return 'freelancer'
  if (arbiter.value.toLowerCase() === addr) return 'arbiter'
  if (ownerAddr.value.toLowerCase() === addr) return 'owner'
  return 'stranger'
})

const isExpired = computed(() =>
  task.value ? Math.floor(Date.now() / 1000) > Number(task.value.deadline) : false
)

function formatEth(wei: bigint): string {
  return Number(ethers.formatEther(wei)).toFixed(6)
}

async function loadTask() {
  loading.value = true
  try {
    const provider = await wallet.getProvider()
    task.value = await getTask(provider, taskId.value)
    arbiter.value = await getArbiter(provider)
    ownerAddr.value = await getOwner(provider)
    if (account.value) {
      pendingWithdrawal.value = ethers.formatEther(await getPendingWithdrawal(provider, account.value))
    }
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

onMounted(loadTask)

async function handleApproveWork() {
  const provider = await wallet.getProvider()
  const signer = await provider.getSigner()
  await execute(async () => approveWork(signer, taskId.value))
  await loadTask()
}

async function handleCancelTask() {
  const provider = await wallet.getProvider()
  const signer = await provider.getSigner()
  await execute(async () => cancelTask(signer, taskId.value))
  await loadTask()
}

async function handleSubmitWork() {
  const provider = await wallet.getProvider()
  const signer = await provider.getSigner()
  await execute(async () => submitWork(signer, taskId.value, workLink.value))
  showSubmitForm.value = false
  await loadTask()
}

async function handleDispute() {
  const provider = await wallet.getProvider()
  const signer = await provider.getSigner()
  await execute(async () => disputeTask(signer, taskId.value))
  await loadTask()
}

async function handleResolveDispute(approve: boolean) {
  const provider = await wallet.getProvider()
  const signer = await provider.getSigner()
  await execute(async () => resolveDispute(signer, taskId.value, approve))
  await loadTask()
}

async function handleRefund() {
  const provider = await wallet.getProvider()
  const signer = await provider.getSigner()
  await execute(async () => refundExpiredTask(signer, taskId.value))
  await loadTask()
}

async function handleWithdraw() {
  const provider = await wallet.getProvider()
  const signer = await provider.getSigner()
  await execute(async () => withdraw(signer))
  await loadTask()
}
</script>

<template>
  <div class="task-detail">
    <el-button text @click="router.push('/')">&larr; Back</el-button>

    <div v-if="loading">
      <el-skeleton :rows="5" animated />
    </div>

    <template v-else-if="task">
      <div class="header">
        <h2>#{{ task.id.toString() }} {{ task.title }}</h2>
        <el-tag
          :type="({ Active: '', Submitted: 'warning', Completed: 'success', Cancelled: 'info', Expired: 'danger', Disputed: 'danger' } as Record<string, string>)[task.state] as string"
        >
          {{ task.state }}
        </el-tag>
      </div>

      <el-descriptions :column="2" border>
        <el-descriptions-item label="Reward">{{ formatEth(task.reward) }} ETH</el-descriptions-item>
        <el-descriptions-item label="Deadline">{{ new Date(Number(task.deadline) * 1000).toLocaleString() }}</el-descriptions-item>
        <el-descriptions-item label="Creator">{{ task.creator }}</el-descriptions-item>
        <el-descriptions-item label="Freelancer">{{ task.freelancer || '-' }}</el-descriptions-item>
        <el-descriptions-item label="Work Link" :span="2">
          <template v-if="task.workLink">{{ task.workLink }}</template>
          <template v-else>-</template>
        </el-descriptions-item>
      </el-descriptions>

      <div v-if="isConnected && Number(pendingWithdrawal) > 0" class="withdrawal-hint">
        <el-alert type="info" :closable="false">
          You have {{ pendingWithdrawal }} ETH pending withdrawal
        </el-alert>
      </div>

      <!-- Role-based action buttons -->
      <div class="actions" v-if="isConnected">
        <!-- Creator / Active: Cancel -->
        <el-button
          v-if="role === 'creator' && task.state === 'Active'"
          type="danger"
          :loading="txLoading"
          @click="handleCancelTask"
        >
          Cancel Task
        </el-button>

        <!-- Creator / Submitted: Approve -->
        <el-button
          v-if="role === 'creator' && task.state === 'Submitted'"
          type="success"
          :loading="txLoading"
          @click="handleApproveWork"
        >
          Approve Work
        </el-button>

        <!-- Non-creator / Active: Submit work -->
        <div v-if="task.state === 'Active' && role !== 'creator'" class="submit-section">
          <el-button type="primary" @click="showSubmitForm = !showSubmitForm">
            Submit Work
          </el-button>
          <div v-if="showSubmitForm" class="submit-form">
            <el-input v-model="workLink" placeholder="ipfs://CID or work link" />
            <el-button type="primary" :loading="txLoading" @click="handleSubmitWork">
              Confirm Submit
            </el-button>
          </div>
        </div>

        <!-- Freelancer / Submitted: Dispute -->
        <el-button
          v-if="role === 'freelancer' && task.state === 'Submitted'"
          type="warning"
          :loading="txLoading"
          @click="handleDispute"
        >
          Raise Dispute
        </el-button>

        <!-- Anyone / Expired: Refund -->
        <el-button
          v-if="isExpired && (task.state === 'Active' || task.state === 'Submitted')"
          type="warning"
          :loading="txLoading"
          @click="handleRefund"
        >
          Refund (Expired)
        </el-button>

        <!-- Arbiter / Disputed: Resolve -->
        <div v-if="role === 'arbiter' && task.state === 'Disputed'" class="arbitration-actions">
          <span class="label">Arbitration:</span>
          <el-button type="success" :loading="txLoading" @click="handleResolveDispute(true)">
            Freelancer Wins (Pay)
          </el-button>
          <el-button type="danger" :loading="txLoading" @click="handleResolveDispute(false)">
            Client Wins (Refund)
          </el-button>
        </div>

        <!-- Anyone with pendingWithdrawals: Withdraw -->
        <el-button
          v-if="Number(pendingWithdrawal) > 0"
          type="primary"
          :loading="txLoading"
          @click="handleWithdraw"
        >
          Withdraw {{ pendingWithdrawal }} ETH
        </el-button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.task-detail { max-width: 800px; margin: 0 auto; padding: 20px; }
.header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.header h2 { margin: 0; }
.actions { margin-top: 20px; display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
.actions .label { font-weight: 600; }
.submit-section { }
.submit-form { margin-top: 10px; display: flex; gap: 8px; max-width: 500px; }
.submit-form .el-input { flex: 1; }
.arbitration-actions { display: flex; gap: 8px; align-items: center; }
.withdrawal-hint { margin-top: 16px; }
</style>
