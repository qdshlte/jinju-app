<template>
  <Transition name="overlay">
    <div v-if="store.state.loading" class="loading-overlay">
      <div class="loading-box">
        <div class="spinner"></div>
        <p class="loading-title" v-if="store.state.loadingTitle">{{ store.state.loadingTitle }}</p>
        <p class="loading-message" v-if="store.state.loadingMessage">{{ store.state.loadingMessage }}</p>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { useAppStore } from "../stores/app.js";

const store = useAppStore();
</script>

<style scoped>
.loading-overlay {
  position: fixed;
  inset: 0;
  z-index: 9000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
}

.loading-box {
  background: #fff;
  border-radius: 12px;
  padding: 40px 48px;
  text-align: center;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid #e0e0e0;
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 16px;
}

.loading-title {
  font-size: 16px;
  font-weight: 600;
  color: #1f2937;
  margin: 0 0 6px;
}

.loading-message {
  font-size: 13px;
  color: #6b7280;
  margin: 0;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.overlay-enter-active,
.overlay-leave-active {
  transition: opacity 0.25s;
}

.overlay-enter-from,
.overlay-leave-to {
  opacity: 0;
}
</style>
