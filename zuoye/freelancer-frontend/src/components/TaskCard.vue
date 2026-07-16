<script setup lang="ts">
import { computed } from 'vue'
import type { Task } from '../services/contract'
import { ethers } from 'ethers'

const props = defineProps<{
  task: Task
}>()

defineEmits<{
  click: [taskId: bigint]
}>()

const stateTagType = computed<'' | 'success' | 'warning' | 'danger' | 'info'>(() => {
  const map: Record<string, '' | 'success' | 'warning' | 'danger' | 'info'> = {
    Active: '',
    Submitted: 'warning',
    Completed: 'success',
    Cancelled: 'info',
    Expired: 'danger',
    Disputed: 'danger',
  }
  return map[props.task.state] ?? 'info'
})

function formatEth(wei: bigint): string {
  return Number(ethers.formatEther(wei)).toFixed(4)
}
</script>

<template>
  <el-card class="task-card" shadow="hover" @click="$emit('click', task.id)">
    <template #header>
      <div class="card-header">
        <span class="task-id">#{{ task.id.toString() }}</span>
        <el-tag :type="stateTagType" size="small">{{ task.state }}</el-tag>
      </div>
    </template>
    <div class="title">{{ task.title }}</div>
    <div class="details">
      <span class="reward">{{ formatEth(task.reward) }} ETH</span>
      <span class="deadline">Due: {{ new Date(Number(task.deadline) * 1000).toLocaleDateString() }}</span>
    </div>
  </el-card>
</template>

<style scoped>
.task-card {
  cursor: pointer;
  margin-bottom: 12px;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.task-id {
  font-family: monospace;
  color: #999;
}
.title {
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 8px;
}
.details {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: #666;
}
.reward {
  color: #e6a23c;
  font-weight: 600;
}
</style>
