<template>
  <div class="task-detail">
    <div v-if="loading" class="loading-wrap">
      <div class="skeleton-detail">
        <el-skeleton animated>
          <template #template>
            <div class="skel-header">
              <el-skeleton-item variant="text" style="width: 60px; height: 30px" />
              <el-skeleton-item variant="text" style="width: 80px; height: 30px" />
            </div>
            <el-skeleton-item variant="text" style="width: 55%; height: 28px; margin-bottom: 24px" />
            <div class="skel-desc">
              <div v-for="i in 5" :key="i" style="display: flex; gap: 0; margin-bottom: 0">
                <el-skeleton-item variant="text" style="width: 120px; height: 40px" />
                <el-skeleton-item variant="text" style="width: 200px; height: 40px" />
              </div>
            </div>
            <div class="skel-actions">
              <el-skeleton-item variant="rect" style="width: 140px; height: 44px; border-radius: 12px" />
              <el-skeleton-item variant="rect" style="width: 140px; height: 44px; border-radius: 12px" />
            </div>
          </template>
        </el-skeleton>
      </div>
    </div>

    <template v-else-if="task">
      <div class="detail-header">
        <button class="back-btn" @click="router.back()">
          <el-icon><ArrowLeft /></el-icon>
          <span>返回</span>
        </button>
        <div class="header-right">
          <span class="task-id-badge">Task #{{ task.id.toString() }}</span>
          <el-tag :type="tagType" size="large" effect="dark" :class="'tag-' + tagType">
            {{ stateLabel }}
          </el-tag>
        </div>
      </div>

      <div class="detail-layout">
        <div class="detail-main">
          <div class="title-card">
            <h2 class="task-title">{{ task.title }}</h2>
            <div class="title-meta">
              <div class="meta-pair">
                <span class="meta-label">发布者</span>
                <span class="mono">{{ task.creator }}</span>
              </div>
              <div class="meta-pair">
                <span class="meta-label">乙方</span>
                <span class="mono" v-if="task.freelancer && task.freelancer !== '0x0000000000000000000000000000000000000000'">{{ task.freelancer }}</span>
                <span v-else class="empty-hint">待接单</span>
              </div>
            </div>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <div class="info-icon reward-bg">
                <el-icon :size="18"><Coin /></el-icon>
              </div>
              <div class="info-text">
                <span class="info-label">赏金</span>
                <span class="info-value reward-text">{{ formatEth(task.reward) }} ETH</span>
              </div>
            </div>
            <div class="info-item">
              <div class="info-icon time-bg">
                <el-icon :size="18"><Clock /></el-icon>
              </div>
              <div class="info-text">
                <span class="info-label">截止时间</span>
                <span class="info-value">{{ formatDeadline(task.deadline) }}</span>
              </div>
            </div>
            <div class="info-item" v-if="task.workLink">
              <div class="info-icon link-bg">
                <el-icon :size="18"><Link /></el-icon>
              </div>
              <div class="info-text">
                <span class="info-label">作品链接</span>
                <a :href="ipfsUrl(task.workLink)" target="_blank" rel="noopener" class="info-value work-link">
                  查看作品 <el-icon :size="14"><TopRight /></el-icon>
                </a>
              </div>
            </div>
          </div>

          <div class="actions-section" v-if="wallet.isConnected && actions.length > 0">
            <h3 class="section-title">可用操作</h3>
            <div class="action-buttons">
              <button
                v-for="action in actions"
                :key="action.label"
                :class="['action-btn', 'btn-' + action.type]"
                :disabled="submitting"
                @click="action.handler"
              >
                {{ action.label }}
              </button>
            </div>
          </div>
          <p v-else-if="wallet.isConnected" class="no-action">当前状态无可执行操作</p>
        </div>

        <div class="detail-sidebar">
          <div class="events-section" v-if="events.length > 0">
            <h3 class="section-title">事件时间线</h3>
            <div class="timeline">
              <div
                v-for="event in events"
                :key="event.id"
                class="timeline-item"
                :class="'tl-' + eventType(event.eventName)"
              >
                <div class="tl-dot"></div>
                <div class="tl-content">
                  <div class="tl-header">
                    <span class="tl-event">{{ event.eventName }}</span>
                    <span class="tl-time">{{ formatTime(event.createdAt) }}</span>
                  </div>
                  <a
                    v-if="event.txHash"
                    :href="'https://sepolia.etherscan.io/tx/' + event.txHash"
                    target="_blank"
                    rel="noopener"
                    class="tl-tx"
                  >
                    {{ event.txHash.slice(0, 10) }}...{{ event.txHash.slice(-6) }}
                    <el-icon :size="12"><TopRight /></el-icon>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="empty-state">
      <el-empty description="任务不存在" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft, Coin, Clock, Link, TopRight } from '@element-plus/icons-vue'
import { useWalletStore } from '../stores/wallet'
import { useTransaction } from '../composables/useTransaction'
import {
  getTask,
  submitWork,
  approveWork,
  cancelTask,
  disputeTask,
  refundExpiredTask,
  TaskStateLabels,
  TaskState,
  type TaskInfo,
} from '../services/contract'
import { fetchTask, uploadFile } from '../services/api'

const route = useRoute()
const router = useRouter()
const wallet = useWalletStore()

const task = ref<TaskInfo | null>(null)
const events = ref<any[]>([])
const loading = ref(true)
const { execute, loading: submitting } = useTransaction()

const taskId = Number(route.params.id)

const stateLabel = computed(() => TaskStateLabels[task.value?.state ?? -1] || '未知')
const tagType = computed(() => {
  const map: Record<number, string> = {
    0: '', 1: 'warning', 2: 'success', 3: 'info', 4: 'danger', 5: 'danger',
  }
  return map[task.value?.state ?? 0] || ''
})

const isCreator = computed(() =>
  wallet.address.toLowerCase() === task.value?.creator.toLowerCase(),
)
const isFreelancer = computed(() =>
  wallet.address.toLowerCase() === task.value?.freelancer.toLowerCase(),
)

const isExpired = computed(() =>
  task.value ? BigInt(Math.floor(Date.now() / 1000)) > task.value.deadline : false,
)

interface Action {
  label: string
  type: 'primary' | 'success' | 'warning' | 'danger' | ''
  handler: () => void
}

const actions = computed<Action[]>(() => {
  if (!task.value) return []
  const s = task.value.state
  const acts: Action[] = []

  if (s === TaskState.Active) {
    if (!wallet.isConnected) return []
    if (!isCreator.value) {
      acts.push({ label: '提交作品', type: 'primary', handler: handleSubmitWork })
    } else {
      acts.push({ label: '取消任务', type: 'danger', handler: handleCancel })
    }
  }

  if (s === TaskState.Submitted) {
    if (isCreator.value) {
      acts.push({ label: '验收作品', type: 'success', handler: handleApprove })
    }
    if (isFreelancer.value) {
      acts.push({ label: '发起争议', type: 'warning', handler: handleDispute })
    }
  }

  if (isExpired.value && (s === TaskState.Active || s === TaskState.Submitted)) {
    acts.push({ label: '超时退款', type: 'danger', handler: handleRefund })
  }

  if (s === TaskState.Completed || s === TaskState.Cancelled) {
    acts.push({ label: '提款', type: 'success', handler: handleWithdraw })
  }

  return acts
})

function formatEth(wei: bigint | string): string {
  if (typeof wei === 'bigint') {
    return (Number(wei) / 1e18).toFixed(6)
  }
  return (Number(wei) / 1e18).toFixed(6)
}

function formatDeadline(ts: bigint | number): string {
  const d = new Date(Number(ts) * 1000)
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function formatTime(ts: string): string {
  const d = new Date(ts)
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function ipfsUrl(link: string): string {
  if (link.startsWith('ipfs://')) {
    return `https://gateway.pinata.cloud/ipfs/${link.slice(7)}`
  }
  return link
}

function eventType(eventName: string): string {
  const map: Record<string, string> = {
    TaskCreated: 'primary',
    WorkSubmitted: 'warning',
    WorkApproved: 'success',
    TaskCancelled: 'info',
    TaskRefunded: 'danger',
    TaskDisputed: 'danger',
    DisputeResolved: 'success',
  }
  return map[eventName] || 'info'
}

async function handleSubmitWork() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '*/*'

  const file = await new Promise<File | null>((resolve) => {
    input.onchange = () => resolve(input.files?.[0] || null)
    input.click()
  })
  if (!file) return

  try {
    ElMessage.info('正在上传文件到 IPFS...')
    const { url: workLink } = await uploadFile(file)
    ElMessage.success(`文件已上传: ${workLink}`)

    await execute(
      () => submitWork(taskId, workLink),
      { successMsg: '作品已提交' },
    )
    await loadTask()
  } catch (e: any) {
    if (e.code !== 'ACTION_REJECTED') {
      ElMessage.error(e.message || '提交失败')
    }
  }
}

async function handleApprove() {
  try {
    await execute(
      () => approveWork(taskId),
      { successMsg: '已验收，赏金已结算' },
    )
    await loadTask()
  } catch {}
}

async function handleCancel() {
  try {
    await ElMessageBox.confirm('确定取消此任务？', '确认取消', { type: 'warning' })
  } catch { return }

  try {
    await execute(
      () => cancelTask(taskId),
      { successMsg: '任务已取消，赏金已退还' },
    )
    await loadTask()
  } catch {}
}

async function handleDispute() {
  try {
    await ElMessageBox.confirm('确定对此任务发起争议？', '确认争议', { type: 'warning' })
  } catch { return }

  try {
    await execute(
      () => disputeTask(taskId),
      { successMsg: '争议已发起，等待仲裁' },
    )
    await loadTask()
  } catch {}
}

async function handleRefund() {
  try {
    await execute(
      () => refundExpiredTask(taskId),
      { successMsg: '退款成功' },
    )
    await loadTask()
  } catch {}
}

async function handleWithdraw() {
  await router.push('/profile')
}

async function loadTask() {
  loading.value = true
  try {
    const result = await fetchTask(taskId)
    if (result.task) {
      task.value = {
        id: BigInt(result.task.id),
        creator: result.task.creator,
        freelancer: result.task.freelancer,
        reward: BigInt(result.task.reward),
        title: result.task.title,
        workLink: result.task.workLink,
        deadline: BigInt(result.task.deadline),
        state: result.task.state,
      }
      events.value = result.events || []
    } else {
      task.value = null
    }
  } catch {
    try {
      const chain = await getTask(taskId)
      task.value = chain.deadline > 0n ? chain : null
    } catch {
      task.value = null
    }
  } finally {
    loading.value = false
  }
}

onMounted(loadTask)
</script>

<style scoped>
.task-detail {
  max-width: 100%;
}

/* ---- Skeleton ---- */
.skeleton-detail {
  padding: 8px 0;
}

.skel-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 24px;
}

.skel-desc {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 20px 24px;
  margin-bottom: 24px;
}

.skel-actions {
  display: flex;
  gap: 12px;
}

/* ---- Detail Header ---- */
.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 28px;
  flex-wrap: wrap;
  gap: 12px;
}

.back-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: 1px solid var(--card-border);
  border-radius: 10px;
  background: var(--card-bg);
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
}

.back-btn:hover {
  color: var(--text-primary);
  border-color: var(--card-border-hover);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.task-id-badge {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 13px;
  color: var(--text-muted);
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: 8px;
  padding: 6px 12px;
}

/* ---- Layout ---- */
.detail-layout {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: 28px;
  align-items: start;
}

/* ---- Title Card ---- */
.title-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 24px 28px;
  margin-bottom: 20px;
}

.task-title {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.5;
  margin-bottom: 20px;
}

.title-meta {
  display: flex;
  gap: 32px;
  flex-wrap: wrap;
}

.meta-pair {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meta-label {
  font-size: 11px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-weight: 500;
}

.mono {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 13px;
  word-break: break-all;
  color: var(--text-secondary);
}

.empty-hint {
  color: var(--text-muted);
  font-style: italic;
  font-size: 13px;
}

/* ---- Info Grid ---- */
.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin-bottom: 28px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 14px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-md);
  padding: 16px 20px;
}

.info-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 10px;
  flex-shrink: 0;
}

.reward-bg {
  background: rgba(0, 214, 143, 0.1);
  color: var(--success);
}

.time-bg {
  background: rgba(108, 92, 231, 0.1);
  color: var(--accent-light);
}

.link-bg {
  background: rgba(69, 170, 242, 0.1);
  color: var(--info);
}

.info-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.info-label {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.info-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.reward-text {
  color: var(--success);
}

.work-link {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--accent-light);
  font-weight: 500;
}

.work-link:hover {
  color: var(--accent-hover);
}

/* ---- Actions ---- */
.section-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 16px;
}

.actions-section {
  margin-bottom: 24px;
}

.action-buttons {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.action-btn {
  padding: 12px 28px;
  border: none;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
  font-family: inherit;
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

.btn-success {
  background: var(--gradient-success);
  color: #fff;
  box-shadow: 0 4px 16px var(--success-glow);
}

.btn-success:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 24px var(--success-glow);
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

.btn-danger {
  background: var(--gradient-danger);
  color: #fff;
  box-shadow: 0 4px 16px var(--danger-glow);
}

.btn-danger:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 24px var(--danger-glow);
}

.no-action {
  color: var(--text-muted);
  text-align: center;
  padding: 24px;
  font-size: 14px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-md);
}

/* ---- Sidebar / Timeline ---- */
.detail-sidebar {
  position: sticky;
  top: 84px;
}

.events-section {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 24px;
}

.timeline {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.timeline-item {
  display: flex;
  gap: 14px;
  padding: 14px 0;
  position: relative;
}

.timeline-item:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 7px;
  top: 34px;
  bottom: 0;
  width: 2px;
  background: var(--card-border);
}

.tl-dot {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  flex-shrink: 0;
  margin-top: 2px;
  background: var(--card-border);
  border: 3px solid var(--card-bg);
  z-index: 1;
}

.tl-primary .tl-dot { background: var(--accent); border-color: var(--accent-subtle); }
.tl-success .tl-dot { background: var(--success); border-color: rgba(0, 214, 143, 0.2); }
.tl-warning .tl-dot { background: var(--warning); border-color: rgba(245, 166, 35, 0.2); }
.tl-danger .tl-dot { background: var(--danger); border-color: rgba(255, 77, 106, 0.2); }
.tl-info .tl-dot { background: var(--info); border-color: rgba(69, 170, 242, 0.2); }

.tl-content {
  flex: 1;
  min-width: 0;
}

.tl-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 4px;
}

.tl-event {
  font-size: 13px;
  font-weight: 600;
}

.tl-time {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}

.tl-tx {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 11px;
  color: var(--accent-light);
  text-decoration: none;
  transition: color 0.2s;
}

.tl-tx:hover {
  color: var(--accent-hover);
}

/* ---- Tag Colors ---- */
.tag-success {
  background: rgba(0, 214, 143, 0.15) !important;
  color: #00d68f !important;
}

.tag-warning {
  background: rgba(245, 166, 35, 0.15) !important;
  color: #f5a623 !important;
}

.tag-danger {
  background: rgba(255, 77, 106, 0.15) !important;
  color: #ff4d6a !important;
}

.tag-info {
  background: rgba(69, 170, 242, 0.1) !important;
  color: #45aaf2 !important;
}

/* ---- Empty ---- */
.empty-state {
  padding: 80px 0;
}

/* ---- Responsive ---- */
@media (max-width: 900px) {
  .detail-layout {
    grid-template-columns: 1fr;
  }

  .detail-sidebar {
    position: static;
  }
}

@media (max-width: 768px) {
  .title-meta {
    flex-direction: column;
    gap: 16px;
  }

  .info-grid {
    grid-template-columns: 1fr;
  }

  .action-buttons {
    flex-direction: column;
  }

  .action-btn {
    width: 100%;
    text-align: center;
    justify-content: center;
  }
}
</style>
