<template>
  <div class="page" :class="{ active: store.state.currentPage === 'settings' }">
    <div class="settings-header">
      <h1 class="settings-title">设置</h1>
    </div>

    <div class="settings-body">
      <!-- 1. 每日提醒 -->
      <section class="settings-section">
        <h2 class="section-title">每日提醒</h2>
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">每日推送</span>
            <span class="setting-desc">每天定时推送金句提醒</span>
          </div>
          <label class="toggle-switch">
            <input
              type="checkbox"
              :checked="store.state.settings.dailyReminder"
              @change="onDailyReminderChange"
            />
            <span class="toggle-track"></span>
          </label>
        </div>
        <div v-if="store.state.settings.dailyReminder" class="setting-item">
          <div class="setting-info">
            <span class="setting-label">提醒时间</span>
            <span class="setting-desc">选择每日推送时间</span>
          </div>
          <input
            type="time"
            class="time-input"
            :value="store.state.settings.reminderTime"
            @change="onReminderTimeChange"
          />
        </div>
      </section>

      <!-- 2. 显示设置 -->
      <section class="settings-section">
        <h2 class="section-title">显示设置</h2>

        <!-- 字体大小 -->
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">字体大小</span>
          </div>
          <div class="btn-group">
            <button
              v-for="opt in fontSizeOptions"
              :key="opt.value"
              class="btn-option"
              :class="{ active: store.state.settings.fontSize === opt.value }"
              @click="onFontSizeChange(opt.value)"
            >{{ opt.label }}</button>
          </div>
        </div>

        <!-- 字体风格 -->
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">字体风格</span>
          </div>
          <div class="btn-group">
            <button
              v-for="opt in fontFamilyOptions"
              :key="opt.value"
              class="btn-option"
              :class="{ active: store.state.settings.fontFamily === opt.value }"
              @click="onFontFamilyChange(opt.value)"
            >{{ opt.label }}</button>
          </div>
        </div>

        <!-- 主题 -->
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">主题</span>
          </div>
          <div class="btn-group">
            <button
              v-for="opt in themeOptions"
              :key="opt.value"
              class="btn-option"
              :class="{ active: store.state.settings.theme === opt.value }"
              @click="onThemeChange(opt.value)"
            >{{ opt.label }}</button>
          </div>
        </div>
      </section>

      <!-- 3. 数据管理 -->
      <section class="settings-section">
        <h2 class="section-title">数据管理</h2>

        <div class="setting-item action-item" @click="onClearCache">
          <div class="setting-info">
            <span class="setting-label">清除缓存</span>
            <span class="setting-desc">清除本地缓存数据</span>
          </div>
          <span class="action-arrow">&rsaquo;</span>
        </div>

        <div class="setting-item action-item" @click="onExportFavorites">
          <div class="setting-info">
            <span class="setting-label">导出收藏</span>
            <span class="setting-desc">将收藏导出为 JSON 文件</span>
          </div>
          <span class="action-arrow">&rsaquo;</span>
        </div>

        <div class="setting-item action-item" @click="onImportFavorites">
          <div class="setting-info">
            <span class="setting-label">导入收藏</span>
            <span class="setting-desc">从 JSON 文件导入收藏</span>
          </div>
          <span class="action-arrow">&rsaquo;</span>
        </div>
        <input
          ref="fileInputRef"
          type="file"
          accept=".json,application/json"
          style="display:none"
          @change="onFileSelected"
        />
      </section>

      <!-- 4. 刷新金句 -->
      <section class="settings-section">
        <h2 class="section-title">刷新金句</h2>
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">今日剩余刷新次数</span>
            <span class="setting-desc">{{ store.state.refreshRemaining }} 次</span>
          </div>
          <button
            class="btn-primary"
            :disabled="store.state.refreshRemaining <= 0 || refreshing"
            @click="onRefreshPhrases"
          >{{ refreshing ? '刷新中...' : '刷新' }}</button>
        </div>
      </section>

      <!-- 5. 反馈与评价 -->
      <section class="settings-section">
        <h2 class="section-title">反馈与评价</h2>

        <div class="setting-item action-item" @click="showFeedbackModal = true">
          <div class="setting-info">
            <span class="setting-label">意见反馈</span>
            <span class="setting-desc">告诉我们你的想法</span>
          </div>
          <span class="action-arrow">&rsaquo;</span>
        </div>

        <div class="setting-item action-item" @click="showRatingModal = true">
          <div class="setting-info">
            <span class="setting-label">评价应用</span>
            <span class="setting-desc">为应用打分</span>
          </div>
          <span class="action-arrow">&rsaquo;</span>
        </div>
      </section>

      <!-- 6. 关于 -->
      <section class="settings-section about-section">
        <div class="about-content">
          <div class="about-logo">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
              <rect width="48" height="48" rx="12" fill="#f59e0b"/>
              <text x="24" y="30" text-anchor="middle" fill="#fff" font-size="24" font-family="serif">言</text>
            </svg>
          </div>
          <h2 class="about-name">金句</h2>
          <p class="about-version">版本 {{ appVersion }}</p>
          <p class="about-desc">每日精选，触动心灵</p>
        </div>
      </section>
    </div>

    <!-- 意见反馈弹窗 -->
    <div v-if="showFeedbackModal" class="modal-mask" @click.self="showFeedbackModal = false">
      <div class="modal-content">
        <h3 class="modal-title">意见反馈</h3>
        <textarea
          v-model="feedbackText"
          class="modal-textarea"
          placeholder="请描述你的意见或建议..."
          rows="5"
        ></textarea>
        <div class="modal-actions">
          <button class="btn-secondary" @click="showFeedbackModal = false">取消</button>
          <button
            class="btn-primary"
            :disabled="!feedbackText.trim() || submittingFeedback"
            @click="onSubmitFeedback"
          >{{ submittingFeedback ? '提交中...' : '提交' }}</button>
        </div>
      </div>
    </div>

    <!-- 评分弹窗 -->
    <div v-if="showRatingModal" class="modal-mask" @click.self="showRatingModal = false">
      <div class="modal-content rating-modal">
        <h3 class="modal-title">评价应用</h3>
        <div class="star-rating">
          <button
            v-for="star in 5"
            :key="star"
            class="star-btn"
            :class="{ active: star <= selectedRating }"
            @click="selectedRating = star"
          >&#9733;</button>
        </div>
        <p v-if="selectedRating > 0" class="rating-text">{{ ratingLabels[selectedRating - 1] }}</p>
        <textarea
          v-if="selectedRating > 0"
          v-model="ratingComment"
          class="modal-textarea"
          placeholder="可选：留下你的评语..."
          rows="3"
        ></textarea>
        <div class="modal-actions">
          <button class="btn-secondary" @click="showRatingModal = false">取消</button>
          <button
            class="btn-primary"
            :disabled="selectedRating === 0 || submittingRating"
            @click="onSubmitRating"
          >{{ submittingRating ? '提交中...' : '提交评分' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { useAppStore } from "../stores/app.js";
import * as api from "../api/index.js";
import { Storage } from "../utils/storage.js";

const store = useAppStore();

const appVersion = "4.0.0";

// 选项
const fontSizeOptions = [
  { label: "小", value: "small" },
  { label: "中", value: "medium" },
  { label: "大", value: "large" },
];

const fontFamilyOptions = [
  { label: "衬线体", value: "serif" },
  { label: "非衬线体", value: "sans" },
];

const themeOptions = [
  { label: "浅色", value: "light" },
  { label: "深色", value: "dark" },
  { label: "自动", value: "auto" },
];

const ratingLabels = ["不满意", "一般", "不错", "满意", "非常满意"];

// --- 每日提醒 ---
function onDailyReminderChange(e) {
  store.state.settings.dailyReminder = e.target.checked;
  applyAndNotify();
}

function onReminderTimeChange(e) {
  store.state.settings.reminderTime = e.target.value;
  applyAndNotify();
}

// --- 显示设置 ---
function onFontSizeChange(value) {
  store.state.settings.fontSize = value;
  applyAndNotify();
}

function onFontFamilyChange(value) {
  store.state.settings.fontFamily = value;
  applyAndNotify();
}

function onThemeChange(value) {
  store.state.settings.theme = value;
  applyAndNotify();
}

// --- 数据管理 ---
async function onClearCache() {
  Storage.remove("phrases_cache");
  // 清除 Cache Storage API
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  } catch (err) {
    console.warn("清除 Cache Storage 失败:", err);
  }
  showNotification("缓存已清除", "success");
}

function onExportFavorites() {
  const favorites = store.state.favorites;
  if (!favorites.length) {
    showNotification("暂无收藏可导出", "info");
    return;
  }
  const blob = new Blob([JSON.stringify(favorites, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `jinju-favorites-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showNotification("收藏已导出", "success");
}

const fileInputRef = ref(null);

function onImportFavorites() {
  fileInputRef.value?.click();
}

async function onFileSelected(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data)) {
      throw new Error("无效的收藏文件格式");
    }
    // 合并导入
    for (const item of data) {
      if (item.phrase) {
        store.addFavorite(item);
      }
    }
    store.saveFavorites();
    showNotification(`成功导入 ${data.length} 条收藏`, "success");
  } catch (err) {
    showNotification("导入失败：" + (err.message || "文件格式错误"), "error");
  }
  // 重置 input，允许重复选择同一文件
  e.target.value = "";
}

// --- 刷新金句 ---
const refreshing = ref(false);

async function onRefreshPhrases() {
  if (store.state.refreshRemaining <= 0 || refreshing.value) return;
  refreshing.value = true;
  try {
    const data = await api.refreshPhrases();
    if (data.data?.resonant_phrases) {
      store.state.currentPhrases = data.data.resonant_phrases;
      store.state.currentIndex = 0;
    }
    const remaining = Math.max(0, store.state.refreshRemaining - 1);
    store.updateRefreshRemaining(remaining);
    showNotification("金句已刷新", "success");
  } catch (err) {
    showNotification("刷新失败：" + (err.message || "请稍后重试"), "error");
  } finally {
    refreshing.value = false;
  }
}

// --- 反馈弹窗 ---
const showFeedbackModal = ref(false);
const feedbackText = ref("");
const submittingFeedback = ref(false);

async function onSubmitFeedback() {
  const text = feedbackText.value.trim();
  if (!text) return;
  submittingFeedback.value = true;
  try {
    await api.submitFeedback({ content: text });
    showNotification("感谢你的反馈！", "success");
    showFeedbackModal.value = false;
    feedbackText.value = "";
  } catch (err) {
    showNotification("提交失败：" + (err.message || "请稍后重试"), "error");
  } finally {
    submittingFeedback.value = false;
  }
}

// --- 评分弹窗 ---
const showRatingModal = ref(false);
const selectedRating = ref(0);
const ratingComment = ref("");
const submittingRating = ref(false);

async function onSubmitRating() {
  if (selectedRating.value === 0) return;
  submittingRating.value = true;
  try {
    await api.submitRating({
      rating: selectedRating.value,
      comment: ratingComment.value.trim() || "",
    });
    showNotification("感谢你的评价！", "success");
    showRatingModal.value = false;
    selectedRating.value = 0;
    ratingComment.value = "";
  } catch (err) {
    showNotification("提交失败：" + (err.message || "请稍后重试"), "error");
  } finally {
    submittingRating.value = false;
  }
}

// --- 工具函数 ---
function applyAndNotify() {
  store.saveSettings();
  applySettingsToBody();
}

function applySettingsToBody() {
  const s = store.state.settings;
  document.body.classList.remove("font-small", "font-medium", "font-large");
  document.body.classList.add(`font-${s.fontSize}`);
  document.body.classList.remove("serif-font", "sans-font");
  document.body.classList.add(s.fontFamily === "serif" ? "serif-font" : "sans-font");

  document.body.classList.remove("dark-theme", "light-theme");
  if (s.theme === "dark") {
    document.body.classList.add("dark-theme");
  } else if (s.theme === "light") {
    document.body.classList.add("light-theme");
  } else {
    const isDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    document.body.classList.add(isDark ? "dark-theme" : "light-theme");
  }
}

function showNotification(message, type = "info") {
  window.dispatchEvent(
    new CustomEvent("show-notification", { detail: { message, type } })
  );
}
</script>

<style scoped>
.page {
  display: none;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.page.active {
  display: flex;
}

.settings-header {
  flex-shrink: 0;
  padding: 20px 20px 12px;
}

.settings-title {
  font-size: 24px;
  font-weight: 700;
  margin: 0;
  color: var(--text-primary, #1f2937);
}

.settings-body {
  flex: 1;
  overflow-y: auto;
  padding: 0 20px 100px;
  -webkit-overflow-scrolling: touch;
}

/* 章节 */
.settings-section {
  margin-bottom: 24px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary, #f59e0b);
  margin: 0 0 8px;
  padding-left: 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* 设置项 */
.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  background: var(--card-bg, #fff);
  border-radius: 12px;
  margin-bottom: 2px;
}

.setting-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.setting-label {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary, #1f2937);
}

.setting-desc {
  font-size: 12px;
  color: var(--text-tertiary, #9ca3af);
}

.action-item {
  cursor: pointer;
  transition: background 0.15s;
}

.action-item:active {
  background: var(--card-bg-active, #f3f4f6);
}

.action-arrow {
  font-size: 24px;
  color: var(--text-tertiary, #d1d5db);
  line-height: 1;
}

/* 开关 */
.toggle-switch {
  position: relative;
  display: inline-block;
  width: 48px;
  height: 28px;
  flex-shrink: 0;
}

.toggle-switch input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.toggle-track {
  position: absolute;
  inset: 0;
  background: #d1d5db;
  border-radius: 14px;
  cursor: pointer;
  transition: background 0.25s;
}

.toggle-track::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  background: #fff;
  border-radius: 50%;
  transition: transform 0.25s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.15);
}

.toggle-switch input:checked + .toggle-track {
  background: #f59e0b;
}

.toggle-switch input:checked + .toggle-track::after {
  transform: translateX(20px);
}

/* 时间输入 */
.time-input {
  border: 1px solid var(--border-color, #e5e7eb);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 14px;
  color: var(--text-primary, #1f2937);
  background: var(--input-bg, #f9fafb);
  outline: none;
  flex-shrink: 0;
}

.time-input:focus {
  border-color: #f59e0b;
}

/* 按钮组 */
.btn-group {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.btn-option {
  border: 1px solid var(--border-color, #e5e7eb);
  background: var(--btn-bg, #f9fafb);
  color: var(--text-primary, #1f2937);
  padding: 6px 14px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.btn-option.active {
  background: #f59e0b;
  color: #fff;
  border-color: #f59e0b;
}

.btn-option:active {
  transform: scale(0.96);
}

/* 主要按钮 */
.btn-primary {
  border: none;
  background: #f59e0b;
  color: #fff;
  padding: 8px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, opacity 0.15s;
  flex-shrink: 0;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary:not(:disabled):active {
  background: #d97706;
}

.btn-secondary {
  border: 1px solid var(--border-color, #e5e7eb);
  background: var(--btn-bg, #f9fafb);
  color: var(--text-primary, #1f2937);
  padding: 8px 20px;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.15s;
}

.btn-secondary:active {
  background: var(--card-bg-active, #f3f4f6);
}

/* 关于 */
.about-section {
  text-align: center;
  padding-top: 16px;
}

.about-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 24px 0;
}

.about-logo {
  margin-bottom: 4px;
}

.about-name {
  font-size: 20px;
  font-weight: 700;
  margin: 0;
  color: var(--text-primary, #1f2937);
}

.about-version {
  font-size: 13px;
  color: var(--text-tertiary, #9ca3af);
  margin: 0;
}

.about-desc {
  font-size: 13px;
  color: var(--text-secondary, #6b7280);
  margin: 0;
}

/* 弹窗遮罩 */
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.modal-content {
  background: #fff;
  border-radius: 16px;
  padding: 24px;
  width: 100%;
  max-width: 360px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.12);
}

.modal-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 16px;
  color: #1f2937;
  text-align: center;
}

.modal-textarea {
  width: 100%;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 12px;
  font-size: 14px;
  font-family: inherit;
  color: #1f2937;
  background: #f9fafb;
  resize: vertical;
  outline: none;
  box-sizing: border-box;
}

.modal-textarea:focus {
  border-color: #f59e0b;
}

.modal-textarea::placeholder {
  color: #9ca3af;
}

.modal-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 16px;
}

/* 评分 */
.rating-modal {
  text-align: center;
}

.star-rating {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 12px;
}

.star-btn {
  font-size: 36px;
  color: #d1d5db;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  line-height: 1;
  transition: color 0.15s, transform 0.15s;
}

.star-btn.active {
  color: #f59e0b;
}

.star-btn:active {
  transform: scale(1.2);
}

.rating-text {
  font-size: 14px;
  color: #6b7280;
  margin: 0 0 12px;
}
</style>
