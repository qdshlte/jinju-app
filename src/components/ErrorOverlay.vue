<template>
  <Transition name="overlay">
    <div v-if="error" class="error-overlay">
      <div class="error-box">
        <div class="error-icon">!</div>
        <h3 class="error-title">{{ error.title }}</h3>
        <p class="error-message">{{ error.message }}</p>
        <button class="retry-btn" @click="$emit('retry')">重试</button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed } from "vue";
import { useAppStore } from "../stores/app.js";

defineEmits(["retry"]);

const store = useAppStore();
const error = computed(() => store.state.error);
</script>

<style scoped>
.error-overlay {
  position: fixed;
  inset: 0;
  z-index: 9001;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
}

.error-box {
  background: #fff;
  border-radius: 12px;
  padding: 36px 40px;
  text-align: center;
  max-width: 320px;
  width: 90%;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
}

.error-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #fee2e2;
  color: #ef4444;
  font-size: 28px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
}

.error-title {
  font-size: 18px;
  font-weight: 600;
  color: #1f2937;
  margin: 0 0 8px;
}

.error-message {
  font-size: 14px;
  color: #6b7280;
  margin: 0 0 24px;
  line-height: 1.5;
}

.retry-btn {
  display: inline-block;
  padding: 10px 32px;
  border: none;
  border-radius: 8px;
  background: #3b82f6;
  color: #fff;
  font-size: 15px;
  cursor: pointer;
  transition: background 0.2s;
}

.retry-btn:hover {
  background: #2563eb;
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
