<template>
  <div class="home">
    <div class="hero">
      <div class="hero-content">
        <div class="hero-text">
          <h2>任务大厅</h2>
          <p class="hero-sub">发现并完成区块链开发任务，赚取 ETH 赏金</p>
        </div>
        <div class="hero-stats" v-if="stats.totalTasks > 0">
          <div class="stat-item">
            <span class="stat-value">{{ stats.totalTasks }}</span>
            <span class="stat-label">任务总数</span>
          </div>
          <div class="stat-divider"></div>
          <div class="stat-item">
            <span class="stat-value">{{ stats.totalReward }} ETH</span>
            <span class="stat-label">累计赏金</span>
          </div>
        </div>
        <el-button
          type="primary"
          size="large"
          @click="router.push('/create')"
          :disabled="!wallet.isConnected"
          class="create-btn"
        >
          <el-icon><Plus /></el-icon> 创建任务
        </el-button>
      </div>
    </div>

    <div class="filters-section">
      <div class="filters">
        <div class="filter-tabs">
          <button
            v-for="f in stateFilters"
            :key="f.value"
            class="filter-tab"
            :class="{ active: filterState === f.value }"
            @click="filterState = f.value"
          >
            {{ f.label }}
          </button>
        </div>
        <div class="search-box">
          <el-icon :size="16" class="search-icon"><Search /></el-icon>
          <input
            v-model="searchKeyword"
            placeholder="搜索任务..."
            class="search-input"
          />
        </div>
      </div>
    </div>

    <div v-if="loading" class="loading-wrap">
      <div class="skeleton-grid">
        <div v-for="i in 6" :key="i" class="skeleton-card">
          <el-skeleton animated>
            <template #template>
              <div class="skel-top">
                <el-skeleton-item variant="text" style="width: 60px; height: 16px" />
                <el-skeleton-item variant="text" style="width: 50px; height: 22px" />
              </div>
              <el-skeleton-item variant="text" style="width: 85%; height: 20px; margin-bottom: 12px" />
              <el-skeleton-item variant="text" style="width: 95%; margin-bottom: 6px" />
              <div class="skel-bottom">
                <el-skeleton-item variant="text" style="width: 70px" />
                <el-skeleton-item variant="text" style="width: 100px" />
              </div>
            </template>
          </el-skeleton>
        </div>
      </div>
    </div>

    <div v-else-if="filteredTasks.length === 0" class="empty-state">
      <div class="empty-icon">
        <el-icon :size="48"><FolderOpened /></el-icon>
      </div>
      <h3>暂无任务</h3>
      <p class="empty-desc">还没有符合条件的任务，去创建第一个吧</p>
      <el-button type="primary" @click="router.push('/create')" :disabled="!wallet.isConnected">
        创建第一个任务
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

    <div class="pagination-wrap" v-if="totalPages > 1">
      <button
        class="page-btn"
        :disabled="page <= 1"
        @click="page--; loadTasks()"
      >
        <el-icon><ArrowLeft /></el-icon>
      </button>
      <span class="page-info">{{ page }} / {{ totalPages }}</span>
      <button
        class="page-btn"
        :disabled="page >= totalPages"
        @click="page++; loadTasks()"
      >
        <el-icon><ArrowRight /></el-icon>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Search, FolderOpened, ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import TaskCard from '../components/TaskCard.vue'
import { useWalletStore } from '../stores/wallet'
import { ethers } from 'ethers'
import { fetchTasks, fetchStats, type ApiTask } from '../services/api'

const router = useRouter()
const wallet = useWalletStore()

const tasks = ref<ApiTask[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 18
const loading = ref(false)
const filterState = ref(-1)
const searchKeyword = ref('')
const stats = ref({ totalTasks: 0, totalReward: '0' })

const stateFilters = [
  { label: '全部', value: -1 },
  { label: '进行中', value: 0 },
  { label: '已提交', value: 1 },
  { label: '已完成', value: 2 },
  { label: '争议中', value: 5 },
]

const totalPages = computed(() => Math.ceil(total.value / pageSize) || 1)

const filteredTasks = computed(() => tasks.value)

async function loadTasks() {
  loading.value = true
  try {
    const result = await fetchTasks({
      page: page.value,
      pageSize,
      state: filterState.value,
      keyword: searchKeyword.value || undefined,
    })
    tasks.value = result.tasks
    total.value = result.total
  } catch {
    tasks.value = []
  } finally {
    loading.value = false
  }
}

async function loadStats() {
  try {
    const result = await fetchStats()
    stats.value = {
      totalTasks: result.totalTasks,
      totalReward: parseFloat(ethers.formatEther(result.totalReward)).toFixed(2),
    }
  } catch {
    // silent
  }
}

let searchTimer: ReturnType<typeof setTimeout>
watch(searchKeyword, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    loadTasks()
  }, 300)
})

watch(filterState, () => {
  page.value = 1
  loadTasks()
})

watch(() => wallet.address, () => {
  loadTasks()
})

onMounted(() => {
  loadTasks()
  loadStats()
})
</script>

<style scoped>
.home {
  max-width: 100%;
}

/* ---- Hero ---- */
.hero {
  margin-bottom: 32px;
}

.hero-content {
  display: flex;
  align-items: center;
  gap: 32px;
  flex-wrap: wrap;
}

.hero-text h2 {
  font-size: 28px;
  font-weight: 700;
  margin-bottom: 4px;
  letter-spacing: -0.5px;
}

.hero-sub {
  font-size: 15px;
  color: var(--text-secondary);
}

.hero-stats {
  display: flex;
  align-items: center;
  gap: 20px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-md);
  padding: 12px 20px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-value {
  font-size: 16px;
  font-weight: 700;
  color: var(--accent-light);
}

.stat-label {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.stat-divider {
  width: 1px;
  height: 32px;
  background: var(--card-border);
  border-radius: 1px;
}

.create-btn {
  margin-left: auto;
}

/* ---- Filters ---- */
.filters-section {
  margin-bottom: 28px;
}

.filters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.filter-tabs {
  display: flex;
  gap: 4px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: 12px;
  padding: 4px;
}

.filter-tab {
  padding: 7px 16px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
  white-space: nowrap;
}

.filter-tab:hover {
  color: var(--text-primary);
}

.filter-tab.active {
  background: var(--accent);
  color: #fff;
  box-shadow: 0 2px 8px var(--accent-glow);
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 12px;
  color: var(--text-muted);
  pointer-events: none;
  z-index: 1;
}

.search-input {
  width: 240px;
  padding: 9px 12px 9px 36px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: 12px;
  color: var(--text-primary);
  font-size: 13px;
  font-family: inherit;
  outline: none;
  transition: all 0.3s;
}

.search-input::placeholder {
  color: var(--text-muted);
}

.search-input:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-subtle);
}

/* ---- Skeleton Grid ---- */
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

/* ---- Task Grid ---- */
.task-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 20px;
}

.task-card-wrapper {
  animation: fadeInUp 0.4s ease-out both;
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
  width: 88px;
  height: 88px;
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

/* ---- Pagination ---- */
.pagination-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-top: 40px;
  padding-top: 24px;
}

.page-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 1px solid var(--card-border);
  border-radius: 10px;
  background: var(--card-bg);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
}

.page-btn:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent-light);
}

.page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.page-info {
  font-size: 14px;
  color: var(--text-secondary);
  font-weight: 500;
  min-width: 60px;
  text-align: center;
}

@media (max-width: 768px) {
  .hero-content {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }

  .create-btn {
    margin-left: 0;
    width: 100%;
  }

  .hero-stats {
    width: 100%;
    justify-content: center;
  }

  .filters {
    flex-direction: column;
    align-items: stretch;
  }

  .filter-tabs {
    overflow-x: auto;
  }

  .search-input {
    width: 100%;
  }

  .task-grid,
  .skeleton-grid {
    grid-template-columns: 1fr;
  }
}
</style>
