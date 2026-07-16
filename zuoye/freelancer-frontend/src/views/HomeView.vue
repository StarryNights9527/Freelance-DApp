<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useWalletStore } from '../stores/wallet'
import { storeToRefs } from 'pinia'
import { fetchAllTasks, type Task } from '../services/contract'
import TaskCard from '../components/TaskCard.vue'

const router = useRouter()
const wallet = useWalletStore()
const { isConnected } = storeToRefs(wallet)

const tasks = ref<Task[]>([])
const loading = ref(false)
const filterState = ref('')
const searchKeyword = ref('')

const filteredTasks = computed(() => {
  let result = tasks.value
  if (filterState.value) {
    result = result.filter(t => t.state === filterState.value)
  }
  if (searchKeyword.value.trim()) {
    const kw = searchKeyword.value.trim().toLowerCase()
    result = result.filter(t => t.title.toLowerCase().includes(kw))
  }
  return result
})

onMounted(async () => {
  if (!isConnected.value) return
  loading.value = true
  try {
    const provider = await wallet.getProvider()
    tasks.value = await fetchAllTasks(provider, 100)
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="home">
    <div class="toolbar">
      <el-input
        v-model="searchKeyword"
        placeholder="Search tasks..."
        clearable
        style="width: 240px"
      />
      <el-select v-model="filterState" placeholder="All states" clearable style="width: 160px">
        <el-option label="Active" value="Active" />
        <el-option label="Submitted" value="Submitted" />
        <el-option label="Completed" value="Completed" />
        <el-option label="Cancelled" value="Cancelled" />
        <el-option label="Expired" value="Expired" />
        <el-option label="Disputed" value="Disputed" />
      </el-select>
      <el-button type="primary" @click="router.push('/create')" v-if="isConnected">
        Create Task
      </el-button>
    </div>

    <div v-if="!isConnected" class="hint">
      <el-empty description="Connect your wallet to view tasks" />
    </div>

    <div v-else-if="loading" class="loading">
      <el-skeleton :rows="4" animated />
    </div>

    <div v-else-if="filteredTasks.length === 0" class="empty">
      <el-empty description="No tasks found" />
    </div>

    <div v-else class="task-list">
      <TaskCard
        v-for="task in filteredTasks"
        :key="task.id.toString()"
        :task="task"
        @click="(id: bigint) => router.push(`/task/${id}`)"
      />
    </div>
  </div>
</template>

<style scoped>
.home { max-width: 800px; margin: 0 auto; padding: 20px; }
.toolbar { display: flex; gap: 12px; margin-bottom: 20px; align-items: center; }
.hint, .loading, .empty { margin-top: 60px; text-align: center; }
.task-list { }
</style>
