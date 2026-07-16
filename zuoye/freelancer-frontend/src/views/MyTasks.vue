<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useWalletStore } from '../stores/wallet'
import { storeToRefs } from 'pinia'
import { fetchAllTasks, type Task } from '../services/contract'
import TaskCard from '../components/TaskCard.vue'

const router = useRouter()
const wallet = useWalletStore()
const { isConnected, account } = storeToRefs(wallet)

const tasks = ref<Task[]>([])
const loading = ref(false)
const activeTab = ref('published')

const publishedTasks = computed(() =>
  tasks.value.filter(t => t.creator.toLowerCase() === account.value.toLowerCase())
)
const acceptedTasks = computed(() =>
  tasks.value.filter(t => t.freelancer.toLowerCase() === account.value.toLowerCase())
)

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
  <div class="my-tasks">
    <h2>My Tasks</h2>

    <div v-if="!isConnected" class="hint">
      <el-empty description="Connect your wallet to view your tasks" />
    </div>

    <template v-else>
      <el-tabs v-model="activeTab">
        <el-tab-pane label="Published" name="published">
          <div v-if="loading"><el-skeleton :rows="3" animated /></div>
          <div v-else-if="publishedTasks.length === 0">
            <el-empty description="No published tasks" />
          </div>
          <TaskCard
            v-else
            v-for="task in publishedTasks"
            :key="task.id.toString()"
            :task="task"
            @click="(id: bigint) => router.push(`/task/${id}`)"
          />
        </el-tab-pane>

        <el-tab-pane label="Accepted" name="accepted">
          <div v-if="loading"><el-skeleton :rows="3" animated /></div>
          <div v-else-if="acceptedTasks.length === 0">
            <el-empty description="No accepted tasks" />
          </div>
          <TaskCard
            v-else
            v-for="task in acceptedTasks"
            :key="task.id.toString()"
            :task="task"
            @click="(id: bigint) => router.push(`/task/${id}`)"
          />
        </el-tab-pane>
      </el-tabs>
    </template>
  </div>
</template>

<style scoped>
.my-tasks { max-width: 800px; margin: 0 auto; padding: 20px; }
.hint { margin-top: 60px; }
</style>
