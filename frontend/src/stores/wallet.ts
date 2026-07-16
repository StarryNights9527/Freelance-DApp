import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { ethers } from 'ethers'

const SEPOLIA_CHAIN_ID = '0xaa36a7' // 11155111

export const useWalletStore = defineStore('wallet', () => {
  const address = ref('')
  const balance = ref('')
  const chainId = ref('')
  const isConnected = computed(() => !!address.value)
  const isSepolia = computed(() => chainId.value === SEPOLIA_CHAIN_ID)

  function formatAddress(addr: string): string {
    if (!addr) return ''
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }

  async function connect() {
    if (!window.ethereum) {
      throw new Error('请安装 MetaMask 钱包浏览器扩展')
    }

    // 先撤销旧的 eth_accounts 权限，确保每次连接都弹出账户选择窗口
    try {
      await window.ethereum.request({
        method: 'wallet_revokePermissions',
        params: [{ eth_accounts: {} }],
      })
    } catch {
      // 没有旧权限则忽略
    }

    // 请求权限，MetaMask 会弹出窗口让用户选择账户
    await window.ethereum.request({
      method: 'wallet_requestPermissions',
      params: [{ eth_accounts: {} }],
    })

    // 获取选中的账户
    const accounts: string[] = await window.ethereum.request({
      method: 'eth_requestAccounts',
    })

    const chain = await window.ethereum.request({ method: 'eth_chainId' })

    address.value = accounts[0]
    chainId.value = chain

    if (chain !== SEPOLIA_CHAIN_ID) {
      await switchToSepolia()
    }

    await refreshBalance()
  }

  async function switchToSepolia() {
    try {
      await window.ethereum!.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: SEPOLIA_CHAIN_ID }],
      })
    } catch (e: any) {
      if (e.code === 4902) {
        await window.ethereum!.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: SEPOLIA_CHAIN_ID,
            chainName: 'Sepolia Testnet',
            nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
            rpcUrls: ['https://sepolia.infura.io/v3/'],
            blockExplorerUrls: ['https://sepolia.etherscan.io/'],
          }],
        })
      } else {
        throw e
      }
    }
  }

  async function refreshBalance() {
    if (!address.value || !window.ethereum) return
    const bal = await window.ethereum.request({
      method: 'eth_getBalance',
      params: [address.value, 'latest'],
    })
    balance.value = ethers.formatEther(bal)
  }

  async function disconnect() {
    // 撤销权限，下次连接时强制重新选择账户
    try {
      await window.ethereum!.request({
        method: 'wallet_revokePermissions',
        params: [{ eth_accounts: {} }],
      })
    } catch {
      // 忽略撤销失败
    }

    address.value = ''
    balance.value = ''
    chainId.value = ''
  }

  function startListeners() {
    if (!window.ethereum?.on) return

    window.ethereum.on('accountsChanged', (accounts: string[]) => {
      if (accounts.length === 0) {
        disconnect()
      } else {
        address.value = accounts[0]
        refreshBalance()
      }
    })

    window.ethereum.on('chainChanged', (newChainId: string) => {
      chainId.value = newChainId
      if (address.value) {
        refreshBalance()
      }
    })
  }

  return {
    address,
    balance,
    chainId,
    isConnected,
    isSepolia,
    formatAddress,
    connect,
    disconnect,
    refreshBalance,
    startListeners,
  }
})
