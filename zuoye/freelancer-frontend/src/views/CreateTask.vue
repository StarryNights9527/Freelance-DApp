<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useWalletStore } from '../stores/wallet'
import { storeToRefs } from 'pinia'
import { createTask } from '../services/contract'
import { useTransaction } from '../composables/useTransaction'

const router = useRouter()
const wallet = useWalletStore()
const { isConnected, isSepolia } = storeToRefs(wallet)

const title = ref('')
const duration = ref('3600') // seconds
const reward = ref('0.01') // ETH

const { loading, execute } = useTransaction()

async function handleCreate() {
  if (!isSepolia.value) {
    await wallet.switchToSepolia()
  }
  const provider = await wallet.getProvider()
  const signer = await provider.getSigner()
  await execute(async () => createTask(signer, title.value, Number(duration.value), reward.value))
  router.push('/')
}
</script>

<template>
  <div class="create-task">
    <el-button text @click="router.push('/')">&larr; Back</el-button>
    <h2>Create New Task</h2>

    <div v-if="!isConnected" class="hint">
      <el-empty description="Connect wallet to create tasks" />
    </div>

    <el-form v-else label-width="160px" class="form">
      <el-form-item label="Task Title">
        <el-input v-model="title" placeholder="E.g. Design a website logo" />
      </el-form-item>
      <el-form-item label="Duration (seconds)">
        <el-input-number v-model="duration" :min="1" />
      </el-form-item>
      <el-form-item label="Reward (ETH)">
        <el-input v-model="reward" placeholder="0.01" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :loading="loading" @click="handleCreate">
          Create Task
        </el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<style scoped>
.create-task { max-width: 600px; margin: 0 auto; padding: 20px; }
.hint { margin-top: 60px; }
.form { margin-top: 24px; }
</style>
