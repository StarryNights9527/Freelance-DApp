<script setup lang="ts">
import WalletConnect from './components/WalletConnect.vue'
</script>

<template>
  <el-config-provider>
    <div class="app">
      <header class="app-header">
        <div class="logo" @click="$router.push('/')">
          <h1>Freelance DApp</h1>
        </div>
        <nav class="nav">
          <router-link to="/">Tasks</router-link>
          <router-link to="/my-tasks">My Tasks</router-link>
          <router-link to="/arbitration">Arbitration</router-link>
        </nav>
        <WalletConnect />
      </header>
      <main class="app-main">
        <router-view />
      </main>
    </div>
  </el-config-provider>
</template>

<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Helvetica, 'PingFang SC', Arial, sans-serif; background: #f5f7fa; }
.app { min-height: 100vh; }
.app-header {
  display: flex;
  align-items: center;
  padding: 0 24px;
  height: 60px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  gap: 24px;
}
.logo { cursor: pointer; }
.logo h1 { font-size: 20px; color: #409eff; }
.nav { display: flex; gap: 16px; flex: 1; }
.nav a {
  text-decoration: none;
  color: #606266;
  font-size: 14px;
}
.nav a:hover, .nav a.router-link-active { color: #409eff; }
.app-main { padding: 0; min-height: calc(100vh - 60px); }
</style>
