import { ethers } from 'ethers'
import FreelanceDisputeABI from '../abi/FreelanceDispute.json'

// Contract deployed on Sepolia
const CONTRACT_ADDRESS = '0x3d223411D3AA725d54586E881e6cdf7D1711B453'

export type TaskState = 'Active' | 'Submitted' | 'Completed' | 'Cancelled' | 'Expired' | 'Disputed'

export interface Task {
  id: bigint
  creator: string
  freelancer: string
  reward: bigint
  title: string
  workLink: string
  deadline: bigint
  state: TaskState
}

const STATE_MAP: Record<number, TaskState> = {
  0: 'Active', 1: 'Submitted', 2: 'Completed',
  3: 'Cancelled', 4: 'Expired', 5: 'Disputed',
}

function parseTask(raw: ethers.Result): Task {
  return {
    id: raw[0],
    creator: raw[1],
    freelancer: raw[2],
    reward: raw[3],
    title: raw[4],
    workLink: raw[5],
    deadline: raw[6],
    state: STATE_MAP[Number(raw[7])] ?? 'Active',
  }
}

export function getContract(signerOrProvider: ethers.Signer | ethers.BrowserProvider) {
  return new ethers.Contract(CONTRACT_ADDRESS, FreelanceDisputeABI.abi, signerOrProvider)
}

// ---- Write operations (need signer) ----

export async function createTask(
  signer: ethers.Signer,
  title: string,
  durationSeconds: number,
  rewardEth: string
): Promise<ethers.ContractTransactionReceipt> {
  const contract = getContract(signer)
  const value = ethers.parseEther(rewardEth)
  const tx = await contract.createTask(title, durationSeconds, { value })
  return tx.wait()
}

export async function submitWork(
  signer: ethers.Signer,
  taskId: number | bigint,
  workLink: string
): Promise<ethers.ContractTransactionReceipt> {
  const contract = getContract(signer)
  const tx = await contract.submitWork(taskId, workLink)
  return tx.wait()
}

export async function approveWork(
  signer: ethers.Signer,
  taskId: number | bigint
): Promise<ethers.ContractTransactionReceipt> {
  const contract = getContract(signer)
  const tx = await contract.approvework(taskId)
  return tx.wait()
}

export async function cancelTask(
  signer: ethers.Signer,
  taskId: number | bigint
): Promise<ethers.ContractTransactionReceipt> {
  const contract = getContract(signer)
  const tx = await contract.cancelTask(taskId)
  return tx.wait()
}

export async function disputeTask(
  signer: ethers.Signer,
  taskId: number | bigint
): Promise<ethers.ContractTransactionReceipt> {
  const contract = getContract(signer)
  const tx = await contract.disputeTask(taskId)
  return tx.wait()
}

export async function resolveDispute(
  signer: ethers.Signer,
  taskId: number | bigint,
  approve: boolean
): Promise<ethers.ContractTransactionReceipt> {
  const contract = getContract(signer)
  const tx = await contract.resolveDispute(taskId, approve)
  return tx.wait()
}

export async function refundExpiredTask(
  signer: ethers.Signer,
  taskId: number | bigint
): Promise<ethers.ContractTransactionReceipt> {
  const contract = getContract(signer)
  const tx = await contract.refundExpiredTask(taskId)
  return tx.wait()
}

export async function withdraw(
  signer: ethers.Signer
): Promise<ethers.ContractTransactionReceipt> {
  const contract = getContract(signer)
  const tx = await contract.withdraw()
  return tx.wait()
}

// ---- Read operations (can use provider) ----

export async function getTask(
  provider: ethers.BrowserProvider | ethers.Signer,
  taskId: number | bigint
): Promise<Task> {
  const contract = getContract(provider)
  const raw = await contract.tasks(taskId)
  return parseTask(raw)
}

export async function getPendingWithdrawal(
  provider: ethers.BrowserProvider | ethers.Signer,
  address: string
): Promise<bigint> {
  const contract = getContract(provider)
  return contract.pendingWithdrawals(address)
}

export async function getArbiter(
  provider: ethers.BrowserProvider | ethers.Signer
): Promise<string> {
  const contract = getContract(provider)
  return contract.arbiter()
}

export async function getOwner(
  provider: ethers.BrowserProvider | ethers.Signer
): Promise<string> {
  const contract = getContract(provider)
  return contract.owner()
}

export async function getTaskCount(
  provider: ethers.BrowserProvider | ethers.Signer,
  maxScan: number = 100
): Promise<number> {
  const contract = getContract(provider)
  for (let i = 1; i <= maxScan; i++) {
    try {
      const t = await contract.tasks(i)
      if (Number(t.deadline) === 0) return i - 1
    } catch {
      return i - 1
    }
  }
  return maxScan
}

export async function fetchAllTasks(
  provider: ethers.BrowserProvider | ethers.Signer,
  maxScan: number = 100
): Promise<Task[]> {
  const contract = getContract(provider)
  const tasks: Task[] = []
  for (let i = 1; i <= maxScan; i++) {
    try {
      const raw = await contract.tasks(i)
      if (Number(raw.deadline) === 0) break
      tasks.push(parseTask(raw))
    } catch {
      break
    }
  }
  return tasks
}
