<template>
  <Transition name="fade">
    <div v-if="store.state.splashVisible" id="splash-screen" class="splash-screen">
      <div class="splash-content">
        <img src="/assets/logo-180.png" alt="应用Logo" class="splash-logo" loading="eager" width="120" height="120">
        <p class="splash-text">每日一言，启迪心灵</p>
        <div class="loading-dots" aria-label="加载中">
          <div class="dot"></div>
          <div class="dot"></div>
          <div class="dot"></div>
        </div>
        <p class="splash-version">v4.0.0</p>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { onMounted } from "vue";
import { useAppStore } from "../stores/app.js";

const store = useAppStore();

onMounted(() => {
  setTimeout(() => {
    store.state.splashVisible = false;
  }, 1500);
});
</script>

<style scoped>
.splash-screen {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0f0c29, #302b63, #24243e);
}

.splash-content {
  text-align: center;
  color: #fff;
}

.splash-logo {
  width: 120px;
  height: 120px;
  margin-bottom: 24px;
  object-fit: contain;
}

.splash-text {
  font-size: 18px;
  letter-spacing: 2px;
  margin-bottom: 20px;
  opacity: 0.9;
}

.loading-dots {
  display: flex;
  gap: 8px;
  justify-content: center;
  margin-bottom: 20px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.6);
  animation: dot-pulse 1.2s ease-in-out infinite;
}

.dot:nth-child(2) {
  animation-delay: 0.2s;
}

.dot:nth-child(3) {
  animation-delay: 0.4s;
}

.splash-version {
  font-size: 14px;
  opacity: 0.5;
  letter-spacing: 1px;
}

@keyframes dot-pulse {
  0%, 80%, 100% {
    transform: scale(0.6);
    opacity: 0.4;
  }
  40% {
    transform: scale(1);
    opacity: 1;
  }
}

.fade-leave-active {
  transition: opacity 0.5s ease;
}

.fade-leave-to {
  opacity: 0;
}
</style>
