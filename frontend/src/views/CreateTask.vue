<template>
  <div class="create-task">
    <div class="page-header">
      <h2>创建任务</h2>
      <p class="page-sub">在智能合约上发布任务，赏金将锁定在链上</p>
    </div>

    <div v-if="!wallet.isConnected" class="connect-prompt">
      <div class="prompt-card">
        <div class="prompt-icon">
          <el-icon :size="36"><Wallet /></el-icon>
        </div>
        <h3>未连接钱包</h3>
        <p>请先连接 MetaMask 钱包以创建任务</p>
      </div>
    </div>

    <div v-else class="form-wrapper">
      <div class="form-card">
        <div class="form-steps">
          <div class="step active">
            <div class="step-num">1</div>
            <span>填写信息</span>
          </div>
          <div class="step-divider"></div>
          <div class="step">
            <div class="step-num">2</div>
            <span>链上确认</span>
          </div>
        </div>

        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          label-position="top"
          @submit.prevent="handleCreate"
        >
          <el-form-item label="任务标题" prop="title">
            <el-input
              v-model="form.title"
              placeholder="描述您需要的任务内容，例如：开发一个 DApp 前端页面..."
              maxlength="200"
              show-word-limit
            />
          </el-form-item>

          <div class="two-col">
            <el-form-item label="赏金" prop="reward">
              <el-input v-model="form.reward" placeholder="例如 0.01">
                <template #suffix>
                  <span class="suffix-text">ETH</span>
                </template>
              </el-input>
            </el-form-item>
            <el-form-item label="截止时间" prop="deadline">
              <el-date-picker
                v-model="form.deadline"
                type="datetime"
                placeholder="选择日期"
                :disabled-date="disabledDate"
                style="width: 100%"
              />
            </el-form-item>
          </div>

          <div class="info-box">
            <div class="info-box-icon">
              <el-icon :size="20"><InfoFilled /></el-icon>
            </div>
            <div class="info-box-content">
              <h4>赏金说明</h4>
              <ul>
                <li>赏金将锁定在智能合约中，创建后不可撤回</li>
                <li>验收通过后，<strong>95%</strong> 归乙方，<strong>5%</strong> 为平台费</li>
                <li>任务到期未完成可申请退款</li>
              </ul>
            </div>
          </div>

          <button
            type="submit"
            class="submit-btn"
            :disabled="submitting"
          >
            <span v-if="submitting" class="spinner"></span>
            <span v-else><el-icon><Plus /></el-icon></span>
            {{ submitting ? '交易确认中...' : '创建任务' }}
          </button>
        </el-form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useWalletStore } from '../stores/wallet'
import { createTask } from '../services/contract'
import { ElMessage } from 'element-plus'
import { useTransaction } from '../composables/useTransaction'
import { InfoFilled } from '@element-plus/icons-vue'
import type { FormInstance, FormRules } from 'element-plus'

const router = useRouter()
const wallet = useWalletStore()
const formRef = ref<FormInstance>()
const { execute, loading: submitting } = useTransaction()

const form = reactive({
  title: '',
  deadline: null as Date | null,
  reward: '',
})

const rules: FormRules = {
  title: [{ required: true, message: '请输入任务标题', trigger: 'blur' }],
  deadline: [{ required: true, message: '请选择截止时间', trigger: 'change' }],
  reward: [
    { required: true, message: '请输入赏金金额', trigger: 'blur' },
    {
      pattern: /^[0-9]*\.?[0-9]+$/,
      message: '请输入有效的赏金金额',
      trigger: 'blur',
    },
  ],
}

function disabledDate(date: Date) {
  return date.getTime() < Date.now() - 8.64e7
}

async function handleCreate() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  const durationSeconds = Math.floor((form.deadline!.getTime() - Date.now()) / 1000)
  if (durationSeconds <= 0) {
    ElMessage.error('截止时间必须在未来')
    return
  }

  try {
    await execute(
      () => createTask(form.title, durationSeconds, form.reward),
      { successMsg: '任务创建成功！' },
    )
    router.push('/')
  } catch {
    // Error already handled by useTransaction
  }
}
</script>

<style scoped>
.create-task {
  max-width: 640px;
  margin: 0 auto;
}

.page-header {
  text-align: center;
  margin-bottom: 32px;
}

.page-header h2 {
  font-size: 26px;
  font-weight: 700;
  margin-bottom: 6px;
}

.page-sub {
  color: var(--text-secondary);
  font-size: 15px;
}

/* ---- Connect prompt ---- */
.connect-prompt {
  text-align: center;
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

/* ---- Form card ---- */
.form-wrapper {
  animation: fadeInUp 0.4s ease-out;
}

.form-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-xl);
  padding: 32px;
}

/* ---- Steps ---- */
.form-steps {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0;
  margin-bottom: 32px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--card-border);
}

.step {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text-muted);
  font-weight: 500;
}

.step.active {
  color: var(--text-primary);
}

.step-num {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--card-border);
  font-size: 12px;
  font-weight: 700;
  color: var(--text-muted);
}

.step.active .step-num {
  background: var(--gradient-primary);
  color: #fff;
  box-shadow: 0 4px 12px var(--accent-glow);
}

.step-divider {
  width: 48px;
  height: 1px;
  background: var(--card-border);
  margin: 0 16px;
}

/* ---- Two column ---- */
.two-col {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 20px;
}

/* ---- Suffix ---- */
.suffix-text {
  color: var(--text-muted);
  font-weight: 600;
  font-size: 13px;
}

/* ---- Info box ---- */
.info-box {
  display: flex;
  gap: 14px;
  background: rgba(108, 92, 231, 0.06);
  border: 1px solid rgba(108, 92, 231, 0.15);
  border-radius: 14px;
  padding: 20px 22px;
  margin-bottom: 28px;
}

.info-box-icon {
  color: var(--accent-light);
  flex-shrink: 0;
  margin-top: 2px;
}

.info-box-content h4 {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.info-box-content ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.info-box-content li {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.9;
  padding-left: 16px;
  position: relative;
}

.info-box-content li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--accent);
}

.info-box-content strong {
  color: var(--accent-light);
}

/* ---- Submit button ---- */
.submit-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 14px 24px;
  border: none;
  border-radius: 14px;
  background: var(--gradient-primary);
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.3s;
  box-shadow: 0 4px 20px var(--accent-glow);
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 8px 30px rgba(108, 92, 231, 0.4);
}

.submit-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ---- Responsive ---- */
@media (max-width: 640px) {
  .form-card {
    padding: 20px;
    border-radius: var(--radius-lg);
  }

  .two-col {
    grid-template-columns: 1fr;
  }

  .form-steps {
    margin-bottom: 24px;
    padding-bottom: 20px;
  }

  .submit-btn {
    font-size: 15px;
    padding: 12px 20px;
  }
}
</style>
