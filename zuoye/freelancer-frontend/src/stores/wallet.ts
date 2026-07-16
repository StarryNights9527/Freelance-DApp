import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { ethers } from 'ethers'

export const useWalletStore = defineStore('wallet', () => {
  const account = ref('')
  const balance = ref('0')
  const chainId = ref(0)
  const loading = ref(false)

  const SEPOLIA_CHAIN_ID = 11155111

  const isConnected = computed(() => !!account.value)
  const isSepolia = computed(() => chainId.value === SEPOLIA_CHAIN_ID)
  const shortAddress = computed(() =>
    account.value ? `${account.value.slice(0, 6)}...${account.value.slice(-4)}` : ''
  )

  async function getProvider() {
    if (!window.ethereum) throw new Error('Please install MetaMask')
    return new ethers.BrowserProvider(window.ethereum)
  }

  async function connect() {
    if (!window.ethereum) {
      throw new Error('Please install MetaMask')
    }
    loading.value = true
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' }) as string[]
      if (accounts.length > 0) {
        account.value = accounts[0]
        await refreshChainId()
        await refreshBalance()
      }
    } finally {
      loading.value = false
    }
  }

  function disconnect() {
    account.value = ''
    balance.value = '0'
    chainId.value = 0
  }

  async function refreshChainId() {
    if (!window.ethereum) return
    const id = await window.ethereum.request({ method: 'eth_chainId' }) as string
    chainId.value = parseInt(id, 16)
  }

  async function refreshBalance() {
    if (!account.value || !window.ethereum) return
    const provider = await getProvider()
    const bal = await provider.getBalance(account.value)
    balance.value = ethers.formatEther(bal)
  }

  async function switchToSepolia() {
    if (!window.ethereum) return
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0xaa36a7' }],
      })
    } catch (e: unknown) {
      // If chain not added, add it
      if ((e as { code?: number }).code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: '0xaa36a7',
            chainName: 'Sepolia Testnet',
            nativeCurrency: { name: 'SepoliaETH', symbol: 'ETH', decimals: 18 },
            rpcUrls: ['https://rpc.sepolia.org'],
            blockExplorerUrls: ['https://sepolia.etherscan.io'],
          }],
        })
      }
    }
  }

  function setupListeners() {
    if (!window.ethereum) return
    window.ethereum.on('accountsChanged', (accounts: unknown) => {
      const accs = accounts as string[]
      account.value = accs.length > 0 ? accs[0] : ''
      if (!account.value) {
        disconnect()
      } else {
        refreshBalance()
      }
    })
    window.ethereum.on('chainChanged', () => {
      refreshChainId()
      if (account.value) refreshBalance()
    })
  }

  return {
    account, balance, chainId, loading, isConnected, isSepolia, shortAddress,
    connect, disconnect, refreshChainId, refreshBalance, switchToSepolia,
    setupListeners, getProvider, SEPOLIA_CHAIN_ID,
  }
})
