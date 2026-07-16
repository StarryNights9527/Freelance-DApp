<template>
  <div class="my-tasks">
    <div class="page-header">
      <h2>我的任务</h2>
      <p class="page-sub">管理您发布和接取的任务</p>
    </div>

    <div v-if="!wallet.isConnected" class="connect-prompt">
      <div class="prompt-card">
        <div class="prompt-icon">
          <el-icon :size="36"><Wallet /></el-icon>
        </div>
        <h3>未连接钱包</h3>
        <p>请先连接 MetaMask 钱包以查看您的任务</p>
      </div>
    </div>

    <template v-else>
      <div class="tab-bar">
        <button
          class="tab-btn"
          :class="{ active: activeTab === 'created' }"
          @click="activeTab = 'created'"
        >
          <el-icon><Edit /></el-icon>
          我发布的
          <span v-if="createdCount > 0" class="tab-count">{{ createdCount }}</span>
        </button>
        <button
          class="tab-btn"
          :class="{ active: activeTab === 'taken' }"
          @click="activeTab = 'taken'"
        >
          <el-icon><Check /></el-icon>
          我接取的
          <span v-if="takenCount > 0" class="tab-count">{{ takenCount }}</span>
        </button>
      </div>

      <div v-if="loading" class="loading-wrap">
        <div class="skeleton-grid">
          <div v-for="i in 4" :key="i" class="skeleton-card">
            <el-skeleton animated>
              <template #template>
                <div class="skel-top">
                  <el-skeleton-item variant="text" style="width: 60px; height: 16px" />
                  <el-skeleton-item variant="text" style="width: 50px; height: 22px" />
                </div>
                <el-skeleton-item variant="text" style="width: 85%; height: 20px; margin-bottom: 10px" />
                <div class="skel-bottom">
                  <el-skeleton-item variant="text" style="width: 80px" />
                  <el-skeleton-item variant="text" style="width: 100px" />
                </div>
              </template>
            </el-skeleton>
          </div>
        </div>
      </div>

      <div v-else-if="filteredTasks.length === 0" class="empty-state">
        <div class="empty-icon">
          <el-icon :size="40"><FolderOpened /></el-icon>
        </div>
        <h3>{{ activeTab === 'created' ? '还没有发布过任务' : '还没有接过任务' }}</h3>
        <p class="empty-desc">
          {{ activeTab === 'created' ? '发布您的第一个任务，吸引开发者来参与' : '去任务大厅寻找能够完成的任务吧' }}
        </p>
        <el-button type="primary" size="large" @click="$router.push(activeTab === 'created' ? '/create' : '/')">
          {{ activeTab === 'created' ? '创建第一个任务' : '浏览任务大厅' }}
        </el-button>
      </div>

      <div v-else class="task-grid">
        <div
          v-for="(task, idx) in filteredTasks"
          :key="task.id"
          class="task-card-wrapper"
          :style="{ animationDelay: idx * 0.05 + 's' }"
        >
          <TaskCard :task="task" />
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { Edit, Check, FolderOpened } from '@element-plus/icons-vue'
import TaskCard from '../components/TaskCard.vue'
import { useWalletStore } from '../stores/wallet'
import { fetchUserTasks, type ApiTask } from '../services/api'

const wallet = useWalletStore()
const activeTab = ref('created')
const tasks = ref<ApiTask[]>([])
const loading = ref(false)

const filteredTasks = computed(() => {
  const addr = wallet.address.toLowerCase()
  if (activeTab.value === 'created') {
    return tasks.value.filter(t => t.creator.toLowerCase() === addr)
  }
  return tasks.value.filter(t => t.freelancer.toLowerCase() === addr)
})

const createdCount = computed(() =>
  tasks.value.filter(t => t.creator.toLowerCase() === wallet.address.toLowerCase()).length
)

const takenCount = computed(() =>
  tasks.value.filter(t => t.freelancer.toLowerCase() === wallet.address.toLowerCase()).length
)

async function loadTasks() {
  if (!wallet.address) return
  loading.value = true
  try {
    const result = await fetchUserTasks(wallet.address)
    tasks.value = result.tasks
  } catch {
    tasks.value = []
  } finally {
    loading.value = false
  }
}

onMounted(loadTasks)
watch(() => wallet.address, loadTasks)
</script>

<style scoped>
.my-tasks {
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

.prompt-card h3 {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 8px;
}

.prompt-card p {
  color: var(--text-secondary);
  font-size: 14px;
}

/* ---- Tab bar ---- */
.tab-bar {
  display: flex;
  gap: 4px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: 14px;
  padding: 5px;
  margin-bottom: 28px;
  width: fit-content;
}

.tab-btn {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 10px 22px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.25s;
  font-family: inherit;
}

.tab-btn:hover {
  color: var(--text-primary);
}

.tab-btn.active {
  background: var(--accent);
  color: #fff;
  box-shadow: 0 2px 10px var(--accent-glow);
}

.tab-count {
  font-size: 11px;
  background: rgba(255, 255, 255, 0.2);
  padding: 1px 7px;
  border-radius: 10px;
  font-weight: 600;
}

.tab-btn:not(.active) .tab-count {
  background: var(--card-border);
  color: var(--text-muted);
}

/* ---- Skeleton ---- */
.skeleton-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
}

.skeleton-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  padding: 20px 24px;
}

.skel-top {
  display: flex;
  justify-content: space-between;
  margin-bottom: 18px;
}

.skel-bottom {
  display: flex;
  gap: 24px;
  margin-top: 14px;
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
  background: var(--accent-subtle);
  color: var(--accent-light);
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
  margin-bottom: 24px;
}

/* ---- Task Grid ---- */
.task-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 20px;
}

.task-card-wrapper {
  animation: fadeInUp 0.4s ease-out both;
}

@media (max-width: 768px) {
  .tab-bar {
    width: 100%;
  }

  .tab-btn {
    flex: 1;
    justify-content: center;
    padding: 10px 16px;
  }

  .task-grid,
  .skeleton-grid {
    grid-template-columns: 1fr;
  }
}
</style>
