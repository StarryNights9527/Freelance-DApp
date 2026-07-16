export {}

declare global {
  interface Window {
    ethereum?: import('ethers').Eip1193Provider & {
      on(event: 'accountsChanged', handler: (accounts: string[]) => void): void
      on(event: 'chainChanged', handler: (chainId: string) => void): void
      removeListener(event: string, handler: (...args: any[]) => void): void
      request(args: { method: 'wallet_switchEthereumChain'; params: [{ chainId: string }] }): Promise<null>
      request(args: { method: 'eth_requestAccounts' }): Promise<string[]>
      request(args: { method: 'eth_chainId' }): Promise<string>
      request(args: { method: 'eth_getBalance'; params: [string, string] }): Promise<string>
    }
  }
}
