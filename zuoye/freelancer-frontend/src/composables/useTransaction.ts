import { ref } from 'vue'
import { ElNotification } from 'element-plus'

export function useTransaction() {
  const loading = ref(false)
  const txHash = ref('')

  async function execute(fn: () => Promise<{ hash: string }>) {
    loading.value = true
    txHash.value = ''
    try {
      const receipt = await fn()
      txHash.value = receipt.hash
      ElNotification({
        title: 'Transaction Confirmed',
        message: `Tx: ${receipt.hash.slice(0, 10)}...`,
        type: 'success',
        duration: 5000,
      })
      return receipt
    } catch (e: unknown) {
      const msg = (e as { reason?: string; message?: string }).reason
        ?? (e as { message?: string }).message
        ?? 'Unknown error'
      ElNotification({ title: 'Transaction Failed', message: msg, type: 'error', duration: 6000 })
      throw e
    } finally {
      loading.value = false
    }
  }

  return { loading, txHash, execute }
}
