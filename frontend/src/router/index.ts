import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
    },
    {
      path: '/task/:id',
      name: 'task-detail',
      component: () => import('../views/TaskDetail.vue'),
    },
    {
      path: '/create',
      name: 'create-task',
      component: () => import('../views/CreateTask.vue'),
    },
    {
      path: '/my-tasks',
      name: 'my-tasks',
      component: () => import('../views/MyTasks.vue'),
    },
    {
      path: '/arbitration',
      name: 'arbitration',
      component: () => import('../views/Arbitration.vue'),
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('../views/Profile.vue'),
    },
  ],
})

export default router
