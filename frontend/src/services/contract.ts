import { ethers } from 'ethers'
import FreelanceDisputeABI from '../abi/FreelanceDispute.json'

const CONTRACT_ADDRESS = '0x3d223411D3AA725d54586E881e6cdf7D1711B453'
const RPC_URL = 'https://eth-sepolia.g.alchemy.com/v2/jdJWsnIboLzXy1yVCGCzs'

export const TaskState = {
  Active: 0,
  Submitted: 1,
  Completed: 2,
  Cancelled: 3,
  Expired: 4,
  Disputed: 5,
} as const

export const TaskStateLabels: Record<number, string> = {
  0: '进行中',
  1: '已提交',
  2: '已完成',
  3: '已取消',
  4: '已超时',
  5: '争议中',
}

export interface TaskInfo {
  id: bigint
  creator: string
  freelancer: string
  reward: bigint
  title: string
  workLink: string
  deadline: bigint
  state: number
}

function getReadProvider() {
  return new ethers.JsonRpcProvider(RPC_URL)
}

async function getSigner() {
  if (!window.ethereum) throw new Error('请安装 MetaMask 钱包')
  const provider = new ethers.BrowserProvider(window.ethereum)
  return await provider.getSigner()
}

function getContract(signer?: ethers.Signer) {
  if (signer) {
    return new ethers.Contract(CONTRACT_ADDRESS, FreelanceDisputeABI, signer)
  }
  return new ethers.Contract(CONTRACT_ADDRESS, FreelanceDisputeABI, getReadProvider())
}

// ---------- Read ----------

export async function getTask(taskId: number): Promise<TaskInfo> {
  const contract = getContract()
  const result = await contract.tasks(taskId)
  return {
    id: result[0],
    creator: result[1],
    freelancer: result[2],
    reward: result[3],
    title: result[4],
    workLink: result[5],
    deadline: result[6],
    state: result[7],
  }
}

export async function getPendingWithdrawal(address: string): Promise<bigint> {
  const contract = getContract()
  return await contract.pendingWithdrawals(address)
}

export async function getArbiter(): Promise<string> {
  const contract = getContract()
  return await contract.arbiter()
}

export async function getOwner(): Promise<string> {
  const contract = getContract()
  return await contract.owner()
}

export async function getTaskCount(): Promise<number> {
  const contract = getContract()
  let count = 0
  while (true) {
    try {
      const task = await contract.tasks(count + 1)
      if (task.deadline === 0n) break
      count++
    } catch {
      break
    }
  }
  return count
}

// ---------- Write ----------

export async function createTask(title: string, durationSeconds: number, rewardEth: string) {
  const signer = await getSigner()
  const contract = getContract(signer) as ethers.Contract
  const tx = await contract.createTask(title, durationSeconds, {
    value: ethers.parseEther(rewardEth),
  })
  return tx
}

export async function submitWork(taskId: number, workLink: string) {
  const signer = await getSigner()
  const contract = getContract(signer) as ethers.Contract
  const tx = await contract.submitWork(taskId, workLink)
  return tx
}

export async function approveWork(taskId: number) {
  const signer = await getSigner()
  const contract = getContract(signer) as ethers.Contract
  const tx = await contract.approvework(taskId)
  return tx
}

export async function cancelTask(taskId: number) {
  const signer = await getSigner()
  const contract = getContract(signer) as ethers.Contract
  const tx = await contract.cancelTask(taskId)
  return tx
}

export async function disputeTask(taskId: number) {
  const signer = await getSigner()
  const contract = getContract(signer) as ethers.Contract
  const tx = await contract.disputeTask(taskId)
  return tx
}

export async function refundExpiredTask(taskId: number) {
  const signer = await getSigner()
  const contract = getContract(signer) as ethers.Contract
  const tx = await contract.refundExpiredTask(taskId)
  return tx
}

export async function resolveDispute(taskId: number, approve: boolean) {
  const signer = await getSigner()
  const contract = getContract(signer) as ethers.Contract
  const tx = await contract.resolveDispute(taskId, approve)
  return tx
}

export async function setArbiter(newAddress: string) {
  const signer = await getSigner()
  const contract = getContract(signer) as ethers.Contract
  const tx = await contract.setArbiter(newAddress)
  return tx
}

export async function withdraw() {
  const signer = await getSigner()
  const contract = getContract(signer) as ethers.Contract
  const tx = await contract.withdraw()
  return tx
}
