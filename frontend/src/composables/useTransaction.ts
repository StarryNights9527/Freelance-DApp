import { ref } from 'vue'
import { ElNotification } from 'element-plus'

export function useTransaction() {
  const loading = ref(false)
  const txHash = ref('')
  const error = ref('')

  async function execute(fn: () => Promise<{ hash: string; wait: () => Promise<any> }>, options?: {
    successMsg?: string
    confirmMsg?: string
  }) {
    loading.value = true
    txHash.value = ''
    error.value = ''

    try {
      const tx = await fn()

      txHash.value = tx.hash

      ElNotification({
        title: '交易已提交',
        message: `TxHash: ${tx.hash.slice(0, 10)}...${tx.hash.slice(-6)}`,
        type: 'info',
        duration: 5000,
      })

      await tx.wait()

      ElNotification({
        title: '交易已确认',
        message: options?.successMsg || '操作成功',
        type: 'success',
        duration: 4000,
      })
    } catch (e: any) {
      if (e.code === 'ACTION_REJECTED' || e.code === 4001) {
        ElNotification({
          title: '交易已取消',
          message: '您在 MetaMask 中取消了交易',
          type: 'warning',
          duration: 4000,
        })
      } else {
        const msg = e.reason || e.message || '交易失败'
        error.value = msg
        ElNotification({
          title: '交易失败',
          message: msg,
          type: 'error',
          duration: 6000,
        })
      }
      throw e
    } finally {
      loading.value = false
    }
  }

  return { execute, loading, txHash, error }
}
