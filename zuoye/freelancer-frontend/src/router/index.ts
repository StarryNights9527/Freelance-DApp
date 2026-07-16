import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'Home', component: () => import('../views/HomeView.vue') },
    { path: '/task/:id', name: 'TaskDetail', component: () => import('../views/TaskDetail.vue') },
    { path: '/create', name: 'CreateTask', component: () => import('../views/CreateTask.vue') },
    { path: '/my-tasks', name: 'MyTasks', component: () => import('../views/MyTasks.vue') },
    { path: '/arbitration', name: 'Arbitration', component: () => import('../views/Arbitration.vue') },
  ],
})

export default router
