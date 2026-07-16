<template>
  <el-card class="task-card" shadow="never" @click="goDetail">
    <div class="card-header">
      <div class="header-left">
        <span class="task-id">#{{ typeof task.id === 'bigint' ? task.id.toString() : task.id }}</span>
      </div>
      <el-tag :type="tagType" size="small" effect="dark" :class="'tag-' + tagType">
        {{ stateLabel }}
      </el-tag>
    </div>

    <h3 class="title">{{ task.title }}</h3>

    <div class="divider"></div>

    <div class="meta">
      <div class="meta-item reward-item">
        <div class="meta-icon reward-icon">
          <el-icon :size="13"><Coin /></el-icon>
        </div>
        <span class="reward">{{ formatEth(task.reward) }} ETH</span>
      </div>
      <div class="meta-item">
        <div class="meta-icon">
          <el-icon :size="13"><User /></el-icon>
        </div>
        <span class="mono">{{ shortAddr(task.creator) }}</span>
      </div>
      <div
        v-if="task.freelancer && task.freelancer !== '0x0000000000000000000000000000000000000000'"
        class="meta-item"
      >
        <div class="meta-icon freelancer-icon">
          <el-icon :size="13"><UserFilled /></el-icon>
        </div>
        <span class="mono">{{ shortAddr(task.freelancer) }}</span>
      </div>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Coin, User, UserFilled } from '@element-plus/icons-vue'
import { TaskStateLabels } from '../services/contract'

export interface TaskDisplay {
  id: number | bigint
  creator: string
  freelancer: string
  reward: string | bigint
  title: string
  state: number
}

const props = defineProps<{ task: TaskDisplay }>()
const router = useRouter()

const stateLabel = computed(() => TaskStateLabels[props.task.state] || '未知')
const tagType = computed(() => {
  const map: Record<number, string> = {
    0: '', 1: 'warning', 2: 'success', 3: 'info', 4: 'danger', 5: 'danger',
  }
  return map[props.task.state] || ''
})

function formatEth(wei: string | bigint): string {
  if (typeof wei === 'bigint') {
    return (Number(wei) / 1e18).toFixed(4)
  }
  return (Number(wei) / 1e18).toFixed(4)
}

function shortAddr(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`
}

function goDetail() {
  router.push(`/task/${props.task.id}`)
}
</script>

<style scoped>
.task-card {
  cursor: pointer;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  overflow: hidden;
}

.task-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(600px circle at var(--mouse-x, 50%) var(--mouse-y, 0%), rgba(108, 92, 231, 0.06), transparent 40%);
  opacity: 0;
  transition: opacity 0.4s;
  pointer-events: none;
}

.task-card:hover::before {
  opacity: 1;
}

.task-card:hover {
  transform: translateY(-3px);
  border-color: var(--card-border-hover);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(108, 92, 231, 0.08);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}

.task-id {
  font-family: 'SF Mono', 'Fira Code', monospace;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 500;
}

.title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 48px;
  margin-bottom: 0;
}

.divider {
  height: 1px;
  background: linear-gradient(90deg, rgba(108, 92, 231, 0.12), rgba(108, 92, 231, 0.02));
  margin: 14px 0 14px;
  border-radius: 1px;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 13px;
  color: var(--text-secondary);
  align-items: center;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.meta-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: rgba(108, 92, 231, 0.08);
  color: var(--text-secondary);
  flex-shrink: 0;
}

.reward-icon {
  background: rgba(0, 214, 143, 0.1);
  color: var(--success);
}

.freelancer-icon {
  background: rgba(108, 92, 231, 0.1);
  color: var(--accent-light);
}

.reward {
  font-weight: 600;
  color: var(--success);
}

.mono {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 12px;
}

/* Tag color enhancements */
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
</style>
