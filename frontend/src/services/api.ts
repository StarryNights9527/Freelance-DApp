const API_BASE = '/api'

export interface ApiTask {
  id: number
  creator: string
  freelancer: string
  reward: string
  title: string
  workLink: string
  deadline: number
  state: number
  createdAtBlock: number
  updatedAt: string
}

export interface TaskEvent {
  id: number
  taskId: number
  eventName: string
  eventData: string
  txHash: string
  blockNumber: number
  createdAt: string
}

export async function fetchTasks(params: {
  page?: number
  pageSize?: number
  state?: number
  keyword?: string
} = {}): Promise<{ tasks: ApiTask[]; total: number; page: number; pageSize: number }> {
  const qs = new URLSearchParams()
  if (params.page) qs.set('page', String(params.page))
  if (params.pageSize) qs.set('pageSize', String(params.pageSize))
  if (params.state !== undefined && params.state !== -1) qs.set('state', String(params.state))
  if (params.keyword) qs.set('keyword', params.keyword)

  const res = await fetch(`${API_BASE}/tasks?${qs}`)
  if (!res.ok) throw new Error('Failed to fetch tasks')
  return res.json()
}

export async function fetchTask(id: number): Promise<{ task: ApiTask; events: TaskEvent[] }> {
  const res = await fetch(`${API_BASE}/tasks/${id}`)
  if (!res.ok) throw new Error('Task not found')
  return res.json()
}

export async function fetchTaskEvents(id: number): Promise<{ events: TaskEvent[] }> {
  const res = await fetch(`${API_BASE}/tasks/${id}/events`)
  if (!res.ok) throw new Error('Failed to fetch events')
  return res.json()
}

export async function fetchUserTasks(address: string): Promise<{ tasks: ApiTask[] }> {
  const res = await fetch(`${API_BASE}/users/${address}/tasks`)
  if (!res.ok) throw new Error('Failed to fetch user tasks')
  return res.json()
}

export async function uploadFile(file: File): Promise<{ cid: string; url: string }> {
  const formData = new FormData()
  formData.append('file', file)

  const res = await fetch(`${API_BASE}/upload`, {
    method: 'POST',
    body: formData,
  })
  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error || 'Upload failed')
  }
  return res.json()
}

export async function fetchStats(): Promise<{ totalTasks: number; totalReward: string }> {
  const res = await fetch(`${API_BASE}/stats`)
  if (!res.ok) throw new Error('Failed to fetch stats')
  return res.json()
}
