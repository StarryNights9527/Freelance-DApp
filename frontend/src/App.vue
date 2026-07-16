<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="header-inner">
        <div class="header-left">
          <router-link to="/" class="logo-link">
            <div class="logo-icon">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <rect width="28" height="28" rx="8" fill="url(#logo-grad)"/>
                <path d="M14 6L22 12L14 18L6 12L14 6Z" fill="white" fill-opacity="0.9"/>
                <path d="M14 12L22 18L14 24L6 18L14 12Z" fill="white" fill-opacity="0.5"/>
                <defs>
                  <linearGradient id="logo-grad" x1="0" y1="0" x2="28" y2="28">
                    <stop stop-color="#6c5ce7"/>
                    <stop offset="1" stop-color="#a29bfe"/>
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div class="logo-text">
              <span class="logo-title">Freelance</span>
              <span class="logo-badge">DApp</span>
            </div>
          </router-link>
        </div>

        <button
          class="hamburger"
          :class="{ open: menuOpen }"
          @click="menuOpen = !menuOpen"
          aria-label="菜单"
        >
          <span></span><span></span><span></span>
        </button>

        <nav class="nav-links" :class="{ open: menuOpen }">
          <router-link to="/" @click="menuOpen = false">
            <el-icon><House /></el-icon>
            <span>任务大厅</span>
          </router-link>
          <router-link to="/my-tasks" @click="menuOpen = false">
            <el-icon><List /></el-icon>
            <span>我的任务</span>
          </router-link>
          <router-link v-if="isArbiter" to="/arbitration" @click="menuOpen = false">
            <el-icon><Warning /></el-icon>
            <span>仲裁面板</span>
          </router-link>
          <router-link to="/profile" @click="menuOpen = false">
            <el-icon><User /></el-icon>
            <span>个人中心</span>
          </router-link>
        </nav>

        <div class="header-right">
          <WalletConnect />
        </div>
      </div>
    </header>

    <main class="app-main">
      <router-view v-slot="{ Component }">
        <transition name="page" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>

    <footer class="app-footer">
      <div class="footer-inner">
        <div class="footer-brand">
          <span class="footer-logo">Freelance DApp</span>
          <span class="footer-dot">·</span>
          <span class="footer-network">Sepolia Testnet</span>
        </div>
        <span class="footer-copy">&copy; 2026</span>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import WalletConnect from './components/WalletConnect.vue'
import { useWalletStore } from './stores/wallet'
import { getArbiter } from './services/contract'

const wallet = useWalletStore()
const router = useRouter()
const isArbiter = ref(false)
const menuOpen = ref(false)

watch(() => wallet.address, async (addr) => {
  if (addr) {
    try {
      const arbiterAddr = await getArbiter()
      isArbiter.value = addr.toLowerCase() === arbiterAddr.toLowerCase()
    } catch {
      isArbiter.value = false
    }
  } else {
    isArbiter.value = false
  }
}, { immediate: true })

router.afterEach(() => {
  menuOpen.value = false
})
</script>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

/* ---- Header ---- */
.app-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(10, 14, 26, 0.8);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-bottom: 1px solid rgba(108, 92, 231, 0.08);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 32px;
  height: 68px;
  gap: 24px;
}

.header-left {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.logo-link {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
}

.logo-icon {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.logo-text {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.logo-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.3px;
}

.logo-badge {
  font-size: 11px;
  font-weight: 600;
  color: var(--accent-light);
  background: var(--accent-subtle);
  padding: 2px 8px;
  border-radius: 4px;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

/* ---- Nav ---- */
.nav-links {
  display: flex;
  gap: 2px;
  align-items: center;
}

.nav-links a {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
  transition: all 0.25s;
  white-space: nowrap;
  position: relative;
}

.nav-links a:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.04);
}

.nav-links a.router-link-exact-active {
  color: var(--accent-light);
  background: var(--accent-subtle);
}

.nav-links a.router-link-exact-active::after {
  content: '';
  position: absolute;
  bottom: -2px;
  left: 50%;
  transform: translateX(-50%);
  width: 20px;
  height: 2px;
  background: var(--accent);
  border-radius: 1px;
}

/* ---- Header right ---- */
.header-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

/* ---- Hamburger ---- */
.hamburger {
  display: none;
  flex-direction: column;
  justify-content: center;
  gap: 5px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 8px;
  z-index: 101;
}

.hamburger span {
  display: block;
  width: 22px;
  height: 2px;
  background: var(--text-primary);
  border-radius: 2px;
  transition: all 0.3s;
}

.hamburger.open span:nth-child(1) {
  transform: rotate(45deg) translate(5px, 5px);
}

.hamburger.open span:nth-child(2) {
  opacity: 0;
}

.hamburger.open span:nth-child(3) {
  transform: rotate(-45deg) translate(5px, -5px);
}

/* ---- Main ---- */
.app-main {
  flex: 1;
  padding: 32px;
  max-width: 1280px;
  width: 100%;
  margin: 0 auto;
}

/* ---- Page transition ---- */
.page-enter-active,
.page-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.page-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.page-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* ---- Footer ---- */
.app-footer {
  border-top: 1px solid rgba(108, 92, 231, 0.06);
  padding: 20px 32px;
}

.footer-inner {
  max-width: 1280px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: var(--text-muted);
}

.footer-brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.footer-logo {
  color: var(--text-secondary);
  font-weight: 500;
}

.footer-dot {
  color: var(--accent);
}

.footer-network {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 12px;
}

/* ---- Responsive ---- */
@media (max-width: 768px) {
  .header-inner {
    padding: 0 16px;
    height: auto;
    min-height: 60px;
    flex-wrap: wrap;
  }

  .hamburger {
    display: flex;
    order: 3;
  }

  .header-right {
    order: 2;
    margin-left: auto;
  }

  .nav-links {
    display: none;
    flex-direction: column;
    width: 100%;
    order: 4;
    padding: 4px 0 16px;
    gap: 2px;
    border-top: 1px solid var(--card-border);
  }

  .nav-links.open {
    display: flex;
  }

  .nav-links a {
    width: 100%;
    padding: 10px 12px;
    font-size: 15px;
  }

  .nav-links a.router-link-exact-active::after {
    display: none;
  }

  .app-main {
    padding: 20px 16px;
  }

  .footer-inner {
    flex-direction: column;
    gap: 6px;
    text-align: center;
  }
}
</style>
