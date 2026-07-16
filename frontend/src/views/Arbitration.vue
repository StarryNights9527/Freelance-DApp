<template>
  <div class="arbitration">
    <div class="page-header">
      <h2>仲裁面板</h2>
      <p class="page-sub">处理争议任务，裁定赏金归属</p>
    </div>

    <div v-if="!wallet.isConnected" class="connect-prompt">
      <div class="prompt-card">
        <div class="prompt-icon">
          <el-icon :size="36"><Wallet /></el-icon>
        </div>
        <h3>未连接钱包</h3>
        <p>请先连接 MetaMask 钱包</p>
      </div>
    </div>

    <div v-else-if="!isArbiter" class="connect-prompt">
      <div class="prompt-card">
        <div class="prompt-icon deny">
          <el-icon :size="36"><WarningFilled /></el-icon>
        </div>
        <h3>权限不足</h3>
        <p>仅仲裁者可以访问此页面</p>
      </div>
    </div>

    <template v-else>
      <div v-if="loading" class="loading-wrap">
        <div v-for="i in 3" :key="i" class="skeleton-card">
          <el-skeleton animated>
            <template #template>
              <div class="skel-top">
                <el-skeleton-item variant="text" style="width: 50%; height: 22px" />
                <el-skeleton-item variant="text" style="width: 60px; height: 22px" />
              </div>
              <div class="skel-desc">
                <div v-for="j in 4" :key="j" style="display: flex; gap: 0; margin-bottom: 0">
                  <el-skeleton-item variant="text" style="width: 100px; height: 36px" />
                  <el-skeleton-item variant="text" style="width: 180px; height: 36px" />
                </div>
              </div>
              <div class="skel-actions">
                <el-skeleton-item variant="rect" style="width: 160px; height: 44px; border-radius: 12px" />
                <el-skeleton-item variant="rect" style="width: 160px; height: 44px; border-radius: 12px" />
              </div>
            </template>
          </el-skeleton>
        </div>
      </div>

      <div v-else-if="disputedTasks.length === 0" class="empty-state">
        <div class="empty-icon">
          <el-icon :size="40"><CircleCheck /></el-icon>
        </div>
        <h3>暂无争议任务</h3>
        <p class="empty-desc">所有任务目前都没有争议</p>
      </div>

      <div v-else class="dispute-list">
        <div
          v-for="(task, idx) in disputedTasks"
          :key="task.id.toString()"
          class="dispute-card"
          :style="{ animationDelay: idx * 0.08 + 's' }"
        >
          <div class="card-top">
            <div class="card-title-row">
              <span class="task-num">#{{ task.id.toString() }}</span>
              <h3>{{ task.title }}</h3>
            </div>
            <div class="dispute-badge">
              <span class="dispute-dot"></span>
              争议中
            </div>
          </div>

          <div class="dispute-info">
            <div class="party">
              <div class="party-icon creator">
                <el-icon :size="14"><User /></el-icon>
              </div>
              <div class="party-info">
                <span class="party-label">甲方（雇主）</span>
                <span class="mono">{{ task.creator }}</span>
              </div>
            </div>
            <div class="party">
              <div class="party-icon freelancer">
                <el-icon :size="14"><UserFilled /></el-icon>
              </div>
              <div class="party-info">
                <span class="party-label">乙方（接单者）</span>
                <span class="mono">{{ task.freelancer }}</span>
              </div>
            </div>
            <div class="party">
              <div class="party-icon reward-icon">
                <el-icon :size="14"><Coin /></el-icon>
              </div>
              <div class="party-info">
                <span class="party-label">赏金金额</span>
                <span class="reward-amount">{{ formatEth(task.reward) }} ETH</span>
              </div>
            </div>
            <div class="party" v-if="task.workLink">
              <div class="party-icon link-icon">
                <el-icon :size="14"><Link /></el-icon>
              </div>
              <div class="party-info">
                <span class="party-label">作品链接</span>
                <a :href="ipfsUrl(task.workLink)" target="_blank" rel="noopener" class="work-link">
                  查看作品 <el-icon :size="12"><TopRight /></el-icon>
                </a>
              </div>
            </div>
          </div>

          <div class="card-actions">
            <button
              class="resolve-btn btn-approve"
              :disabled="submitting"
              @click="handleResolve(task.id, true)"
            >
              <el-icon><Check /></el-icon>
              乙方胜诉
            </button>
            <button
              class="resolve-btn btn-reject"
              :disabled="submitting"
              @click="handleResolve(task.id, false)"
            >
              <el-icon><Close /></el-icon>
              甲方胜诉
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { WarningFilled, CircleCheck, User, UserFilled, Coin, Link, TopRight, Check, Close } from '@element-plus/icons-vue'
import { useWalletStore } from '../stores/wallet'
import { getTask, getArbiter, resolveDispute, TaskState, type TaskInfo } from '../services/contract'
import { useTransaction } from '../composables/useTransaction'

const wallet = useWalletStore()
const isArbiter = ref(false)
const disputedTasks = ref<TaskInfo[]>([])
const loading = ref(false)
const { execute, loading: submitting } = useTransaction()

function formatEth(wei: bigint) {
  return (Number(wei) / 1e18).toFixed(6)
}

function ipfsUrl(link: string) {
  if (link.startsWith('ipfs://')) return `https://gateway.pinata.cloud/ipfs/${link.slice(7)}`
  return link
}

async function handleResolve(taskId: bigint, approve: boolean) {
  try {
    await execute(
      () => resolveDispute(Number(taskId), approve),
      { successMsg: approve ? '乙方胜诉，赏金已打款' : '甲方胜诉，赏金已退款' },
    )
    await loadTasks()
  } catch {}
}

async function loadTasks() {
  loading.value = true
  try {
    const arbiterAddr = await getArbiter()
    isArbiter.value = wallet.address.toLowerCase() === arbiterAddr.toLowerCase()
    if (!isArbiter.value) return

    const raw: TaskInfo[] = []
    let i = 1
    const BATCH = 5
    let consecutive = 0
    while (consecutive < 3) {
      const batch = await Promise.allSettled(
        Array.from({ length: BATCH }, (_, j) => getTask(i + j)),
      )
      let allEmpty = true
      for (const r of batch) {
        if (r.status === 'fulfilled' && r.value.deadline > 0n) {
          if (r.value.state === TaskState.Disputed) {
            raw.push(r.value)
          }
          allEmpty = false
          consecutive = 0
        } else {
          consecutive++
        }
      }
      if (allEmpty) break
      i += BATCH
    }
    disputedTasks.value = raw
  } finally {
    loading.value = false
  }
}

onMounted(loadTasks)
</script>

<style scoped>
.arbitration {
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

.prompt-icon.deny {
  background: rgba(255, 77, 106, 0.1);
  color: var(--danger);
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

/* ---- Skeleton ---- */
.skeleton-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 24px;
  margin-bottom: 20px;
}

.skel-top {
  display: flex;
  justify-content: space-between;
  margin-bottom: 20px;
}

.skel-desc {
  background: transparent;
  border-radius: 8px;
  margin-bottom: 20px;
}

.skel-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

/* ---- Empty ---- */
.empty-state {
  text-align: center;
  padding: 80px 20px;
}

.empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: rgba(0, 214, 143, 0.08);
  color: var(--success);
  margin-bottom: 20px;
}

.empty-state h3 {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 8px;
}

.empty-desc {
  color: var(--text-secondary);
  font-size: 14px;
}

/* ---- Dispute List ---- */
.dispute-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.dispute-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 24px 28px;
  animation: fadeInUp 0.4s ease-out both;
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24px;
  flex-wrap: wrap;
  gap: 12px;
}

.card-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.task-num {
  font-family: 'SF Mono', 'Fira Code', monospace;
  color: var(--text-muted);
  font-size: 14px;
}

.card-title-row h3 {
  font-size: 17px;
  font-weight: 600;
}

.dispute-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--danger);
  background: rgba(255, 77, 106, 0.1);
  padding: 6px 14px;
  border-radius: 8px;
}

.dispute-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--danger);
}

/* ---- Dispute Info Grid ---- */
.dispute-info {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

.party {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(255, 255, 255, 0.015);
  border: 1px solid rgba(255, 255, 255, 0.04);
  border-radius: 10px;
  padding: 12px 16px;
}

.party-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  flex-shrink: 0;
}

.party-icon.creator {
  background: rgba(108, 92, 231, 0.1);
  color: var(--accent-light);
}

.party-icon.freelancer {
  background: rgba(69, 170, 242, 0.1);
  color: var(--info);
}

.party-icon.reward-icon {
  background: rgba(0, 214, 143, 0.1);
  color: var(--success);
}

.party-icon.link-icon {
  background: rgba(245, 166, 35, 0.1);
  color: var(--warning);
}

.party-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.party-label {
  font-size: 10px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-weight: 500;
}

.mono {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 12px;
  word-break: break-all;
  color: var(--text-secondary);
}

.reward-amount {
  font-weight: 600;
  color: var(--success);
  font-size: 14px;
}

.work-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--accent-light);
}

.work-link:hover {
  color: var(--accent-hover);
}

/* ---- Actions ---- */
.card-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  flex-wrap: wrap;
  padding-top: 20px;
  border-top: 1px solid var(--card-border);
}

.resolve-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 12px 24px;
  border: none;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
  font-family: inherit;
}

.resolve-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-approve {
  background: var(--gradient-success);
  color: #fff;
  box-shadow: 0 4px 16px var(--success-glow);
}

.btn-approve:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 24px var(--success-glow);
}

.btn-reject {
  background: var(--gradient-danger);
  color: #fff;
  box-shadow: 0 4px 16px var(--danger-glow);
}

.btn-reject:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 24px var(--danger-glow);
}

@media (max-width: 768px) {
  .dispute-card {
    padding: 20px;
  }

  .card-actions {
    flex-direction: column;
  }

  .resolve-btn {
    width: 100%;
    justify-content: center;
  }

  .dispute-info {
    grid-template-columns: 1fr;
  }
}
</style>
