<template>
  <div id="settings-page" class="page" v-show="store.state.currentPage === 'settings'" role="region" aria-label="设置">
    <div class="page-header">
      <h1 class="page-title"><i class="fas fa-cog"></i> 设置</h1>
    </div>
    <div class="settings-container">

      <!-- 每日提醒 -->
      <div class="settings-section">
        <h3 class="section-title"><i class="far fa-bell"></i> 每日提醒</h3>
        <div class="setting-item">
          <div class="setting-info">
            <p class="setting-name">启用每日提醒</p>
            <p class="setting-desc">每天定时接收精选金句</p>
          </div>
          <label class="switch">
            <input type="checkbox" v-model="store.state.settings.dailyReminder">
            <span class="slider"></span>
          </label>
        </div>
        <div class="setting-item">
          <div class="setting-info">
            <p class="setting-name">提醒时间</p>
            <p class="setting-desc">设置每日接收金句的时间</p>
          </div>
          <input type="time" v-model="store.state.settings.reminderTime" class="time-picker">
        </div>
      </div>

      <!-- 显示设置 -->
      <div class="settings-section">
        <h3 class="section-title"><i class="far fa-eye"></i> 显示设置</h3>
        <div class="setting-item">
          <div class="setting-info">
            <p class="setting-name">字体大小</p>
            <p class="setting-desc">调整金句显示大小</p>
          </div>
          <div class="font-size-control">
            <button v-for="s in sizes" :key="s.val" class="size-btn" :class="{ active: store.state.settings.fontSize === s.val }" @click="setFontSize(s.val)">{{ s.label }}</button>
          </div>
        </div>
        <div class="setting-item">
          <div class="setting-info">
            <p class="setting-name">字体风格</p>
            <p class="setting-desc">选择衬线或非衬线字体</p>
          </div>
          <div class="font-family-control">
            <button class="font-btn" :class="{ active: store.state.settings.fontFamily === 'serif' }" @click="store.state.settings.fontFamily='serif'">衬线体</button>
            <button class="font-btn" :class="{ active: store.state.settings.fontFamily === 'sans' }" @click="store.state.settings.fontFamily='sans'">非衬线体</button>
          </div>
        </div>
        <div class="setting-item">
          <div class="setting-info">
            <p class="setting-name">主题</p>
            <p class="setting-desc">选择浅色或深色主题</p>
          </div>
          <div class="theme-control">
            <button v-for="t in themes" :key="t.val" class="theme-btn" :class="{ active: store.state.settings.theme === t.val }" @click="store.state.settings.theme=t.val"><i :class="t.icon"></i> {{ t.label }}</button>
          </div>
        </div>
      </div>

      <!-- 数据管理 -->
      <div class="settings-section">
        <h3 class="section-title"><i class="fas fa-database"></i> 数据管理</h3>
        <div class="setting-item"><button class="action-setting-btn" @click="clearCache"><i class="fas fa-broom"></i><span>清除缓存</span></button></div>
        <div class="setting-item"><button class="action-setting-btn" @click="exportFavorites"><i class="fas fa-file-export"></i><span>导出收藏</span></button></div>
        <div class="setting-item"><button class="action-setting-btn" @click="triggerImport"><i class="fas fa-file-import"></i><span>导入收藏</span></button></div>
      </div>

      <!-- 刷新金句 -->
      <div class="settings-section">
        <h3 class="section-title"><i class="fas fa-sync-alt"></i> 刷新金句</h3>
        <div class="setting-item">
          <div class="setting-info">
            <p class="setting-name">手动刷新</p>
            <p class="setting-desc">获取10条新的金句（每日限3次）</p>
          </div>
          <button class="refresh-btn" @click="doRefresh"><i class="fas fa-redo"></i> 刷新金句</button>
        </div>
        <p class="refresh-hint">今日还可刷新 <span class="refresh-remaining">{{ store.state.refreshRemaining }}</span> 次</p>
      </div>

      <!-- 隐私与安全 -->
      <div class="settings-section">
        <h3 class="section-title"><i class="fas fa-shield-alt"></i> 隐私与安全</h3>
        <div class="setting-item">
          <div class="setting-info">
            <p class="setting-name">隐私模式</p>
            <p class="setting-desc">隐藏敏感信息，保护隐私</p>
          </div>
          <label class="switch">
            <input type="checkbox" v-model="store.state.settings.privacyMode">
            <span class="slider"></span>
          </label>
        </div>
      </div>

      <!-- 反馈与评价 -->
      <div class="settings-section">
        <h3 class="section-title"><i class="fas fa-heart"></i> 反馈与评价</h3>
        <div class="setting-item"><button class="action-setting-btn" @click="showFeedback=true"><i class="fas fa-comment-dots"></i><span>意见反馈</span></button></div>
        <div class="setting-item"><button class="action-setting-btn" @click="showRating=true"><i class="fas fa-star"></i><span>评价应用</span></button></div>
      </div>

      <!-- 关于 -->
      <div class="settings-section">
        <h3 class="section-title"><i class="far fa-address-card"></i> 关于我们</h3>
        <div class="app-info">
          <img src="/assets/logo-180.png" alt="应用Logo" class="app-logo" width="80" height="80">
          <p class="app-name">启迪心灵 - 每日金句</p>
          <p class="app-version">版本 4.0.0</p>
        </div>
      </div>
    </div>

    <!-- 反馈对话框 -->
    <div v-if="showFeedback" class="dialog-overlay" role="dialog" aria-label="意见反馈">
      <div class="dialog feedback-dialog">
        <h3 class="dialog-title">意见反馈</h3>
        <div class="feedback-type-selector">
          <button v-for="ft in feedbackTypes" :key="ft.val" class="feedback-type-btn" :class="{ active: feedbackType === ft.val }" @click="feedbackType=ft.val">{{ ft.label }}</button>
        </div>
        <textarea v-model="feedbackContent" class="feedback-textarea" placeholder="请在这里输入您的反馈内容..." rows="5"></textarea>
        <input v-model="feedbackContact" type="text" class="feedback-input" placeholder="联系方式（选填）">
        <div class="dialog-actions">
          <button class="dialog-btn cancel-btn" @click="showFeedback=false">取消</button>
          <button class="dialog-btn confirm-btn" @click="submitFeedback">提交</button>
        </div>
      </div>
    </div>

    <!-- 评分对话框 -->
    <div v-if="showRating" class="dialog-overlay" role="dialog" aria-label="应用评分">
      <div class="dialog rating-dialog">
        <h3 class="dialog-title">评价应用</h3>
        <div class="rating-stars">
          <i v-for="s in 5" :key="s" class="star" :class="s <= ratingScore ? 'fas fa-star' : 'far fa-star'" @click="ratingScore=s"></i>
        </div>
        <textarea v-model="ratingComment" class="feedback-textarea" placeholder="分享您的使用体验（选填）" rows="3"></textarea>
        <div class="dialog-actions">
          <button class="dialog-btn cancel-btn" @click="showRating=false">取消</button>
          <button class="dialog-btn confirm-btn" @click="submitRating">提交</button>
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

// --- reactive state ---
const sizes = [
  { val: "small", label: "小" },
  { val: "medium", label: "中" },
  { val: "large", label: "大" },
];

const themes = [
  { val: "light", label: "浅色", icon: "far fa-sun" },
  { val: "dark", label: "深色", icon: "far fa-moon" },
  { val: "auto", label: "自动", icon: "fas fa-adjust" },
];

const feedbackTypes = [
  { val: "suggestion", label: "建议" },
  { val: "bug", label: "问题反馈" },
  { val: "praise", label: "表扬" },
  { val: "other", label: "其他" },
];

const showFeedback = ref(false);
const showRating = ref(false);
const feedbackType = ref("suggestion");
const feedbackContent = ref("");
const feedbackContact = ref("");
const ratingScore = ref(0);
const ratingComment = ref("");

// --- methods ---
function setFontSize(val) {
  store.state.settings.fontSize = val;
  store.saveSettings();
}

function clearCache() {
  Storage.remove("phrases_cache");
  window.dispatchEvent(
    new CustomEvent("show-notification", {
      detail: { message: "缓存已清除", type: "success" },
    })
  );
}

function exportFavorites() {
  const favorites = store.state.favorites;
  if (!favorites || favorites.length === 0) {
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "暂无收藏可导出", type: "info" },
      })
    );
    return;
  }
  const blob = new Blob([JSON.stringify(favorites, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `jinju-favorites-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function triggerImport() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!Array.isArray(data)) throw new Error("无效的收藏文件格式");
      for (const item of data) {
        if (item && item.phrase) {
          store.addFavorite(item);
        }
      }
      store.saveFavorites();
      window.dispatchEvent(
        new CustomEvent("show-notification", {
          detail: { message: `成功导入 ${data.length} 条收藏`, type: "success" },
        })
      );
    } catch (err) {
      window.dispatchEvent(
        new CustomEvent("show-notification", {
          detail: { message: "导入失败：" + (err.message || "文件格式错误"), type: "error" },
        })
      );
    }
  });
  input.click();
}

async function doRefresh() {
  try {
    const data = await api.refreshPhrases();
    if (data?.data?.resonant_phrases) {
      store.state.currentPhrases = data.data.resonant_phrases;
      store.state.currentIndex = 0;
    }
    const remaining = Math.max(0, store.state.refreshRemaining - 1);
    store.state.refreshRemaining = remaining;
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "金句已刷新", type: "success" },
      })
    );
  } catch (err) {
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "刷新失败：" + (err.message || "请稍后重试"), type: "error" },
      })
    );
  }
}

async function submitFeedback() {
  try {
    await api.submitFeedback({
      type: feedbackType.value,
      content: feedbackContent.value,
      contact: feedbackContact.value,
    });
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "感谢您的反馈！", type: "success" },
      })
    );
    showFeedback.value = false;
    feedbackContent.value = "";
    feedbackContact.value = "";
    feedbackType.value = "suggestion";
  } catch (err) {
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "提交失败：" + (err.message || "请稍后重试"), type: "error" },
      })
    );
  }
}

async function submitRating() {
  try {
    await api.submitRating({
      rating: ratingScore.value,
      comment: ratingComment.value,
    });
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "感谢您的评价！", type: "success" },
      })
    );
    showRating.value = false;
    ratingScore.value = 0;
    ratingComment.value = "";
  } catch (err) {
    window.dispatchEvent(
      new CustomEvent("show-notification", {
        detail: { message: "提交失败：" + (err.message || "请稍后重试"), type: "error" },
      })
    );
  }
}
</script>

<style scoped>
#settings-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.page-header {
  flex-shrink: 0;
  padding: 20px 20px 8px;
}

.page-title {
  font-size: 24px;
  font-weight: 700;
  margin: 0;
  color: var(--text-primary, #1f2937);
}

.page-title i {
  margin-right: 8px;
  color: var(--accent-color, #f59e0b);
}

.settings-container {
  flex: 1;
  overflow-y: auto;
  padding: 0 20px 100px;
  -webkit-overflow-scrolling: touch;
}

.settings-section {
  margin-bottom: 24px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--accent-color, #f59e0b);
  margin: 0 0 10px;
  padding-left: 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.section-title i {
  margin-right: 6px;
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

.setting-name {
  font-size: 15px;
  font-weight: 500;
  margin: 0;
  color: var(--text-primary, #1f2937);
}

.setting-desc {
  font-size: 12px;
  margin: 0;
  color: var(--text-tertiary, #9ca3af);
}

/* 开关 */
.switch {
  position: relative;
  display: inline-block;
  width: 48px;
  height: 28px;
  flex-shrink: 0;
}

.switch input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  inset: 0;
  background: #d1d5db;
  border-radius: 14px;
  cursor: pointer;
  transition: background 0.25s;
}

.slider::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  background: #fff;
  border-radius: 50%;
  transition: transform 0.25s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
}

.switch input:checked + .slider {
  background: #f59e0b;
}

.switch input:checked + .slider::after {
  transform: translateX(20px);
}

/* 时间选择 */
.time-picker {
  border: 1px solid var(--border-color, #e5e7eb);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 14px;
  color: var(--text-primary, #1f2937);
  background: var(--input-bg, #f9fafb);
  outline: none;
  flex-shrink: 0;
}

.time-picker:focus {
  border-color: #f59e0b;
}

/* 字体大小控制 */
.font-size-control {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.size-btn {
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

.size-btn.active {
  background: #f59e0b;
  color: #fff;
  border-color: #f59e0b;
}

.size-btn:active {
  transform: scale(0.96);
}

/* 字体风格控制 */
.font-family-control {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.font-btn {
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

.font-btn.active {
  background: #f59e0b;
  color: #fff;
  border-color: #f59e0b;
}

.font-btn:active {
  transform: scale(0.96);
}

/* 主题控制 */
.theme-control {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.theme-btn {
  border: 1px solid var(--border-color, #e5e7eb);
  background: var(--btn-bg, #f9fafb);
  color: var(--text-primary, #1f2937);
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.theme-btn i {
  margin-right: 4px;
}

.theme-btn.active {
  background: #f59e0b;
  color: #fff;
  border-color: #f59e0b;
}

.theme-btn:active {
  transform: scale(0.96);
}

/* 数据管理操作按钮 */
.action-setting-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  border: none;
  background: var(--card-bg, #fff);
  color: var(--text-primary, #1f2937);
  font-size: 15px;
  padding: 14px 16px;
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.15s;
  text-align: left;
}

.action-setting-btn:active {
  background: var(--card-bg-active, #f3f4f6);
}

.action-setting-btn i {
  width: 20px;
  color: var(--accent-color, #f59e0b);
  font-size: 16px;
}

/* 刷新 */
.refresh-btn {
  border: none;
  background: #f59e0b;
  color: #fff;
  padding: 8px 18px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;
  flex-shrink: 0;
}

.refresh-btn:active {
  background: #d97706;
}

.refresh-btn i {
  margin-right: 6px;
}

.refresh-hint {
  font-size: 12px;
  color: var(--text-tertiary, #9ca3af);
  margin: 8px 0 0;
  padding-left: 16px;
}

.refresh-remaining {
  font-weight: 600;
  color: var(--accent-color, #f59e0b);
}

/* 关于 */
.app-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 24px 0;
  text-align: center;
}

.app-logo {
  border-radius: 16px;
  margin-bottom: 4px;
}

.app-name {
  font-size: 18px;
  font-weight: 700;
  margin: 0;
  color: var(--text-primary, #1f2937);
}

.app-version {
  font-size: 13px;
  margin: 0;
  color: var(--text-tertiary, #9ca3af);
}

/* --- 对话框 --- */
.dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.dialog {
  background: #fff;
  border-radius: 16px;
  padding: 24px;
  width: 100%;
  max-width: 380px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
}

.dialog-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 16px;
  color: #1f2937;
  text-align: center;
}

/* 反馈类型选择 */
.feedback-type-selector {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.feedback-type-btn {
  flex: 1;
  min-width: 60px;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  color: #374151;
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  text-align: center;
}

.feedback-type-btn.active {
  background: #f59e0b;
  color: #fff;
  border-color: #f59e0b;
}

/* 文本域 */
.feedback-textarea {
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
  margin-bottom: 10px;
}

.feedback-textarea:focus {
  border-color: #f59e0b;
}

.feedback-textarea::placeholder {
  color: #9ca3af;
}

/* 输入框 */
.feedback-input {
  width: 100%;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 14px;
  font-family: inherit;
  color: #1f2937;
  background: #f9fafb;
  outline: none;
  box-sizing: border-box;
  margin-bottom: 10px;
}

.feedback-input:focus {
  border-color: #f59e0b;
}

.feedback-input::placeholder {
  color: #9ca3af;
}

/* 对话框按钮 */
.dialog-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 4px;
}

.dialog-btn {
  border: none;
  padding: 8px 24px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, opacity 0.15s;
}

.dialog-btn:active {
  transform: scale(0.96);
}

.cancel-btn {
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  color: #374151;
}

.confirm-btn {
  background: #f59e0b;
  color: #fff;
}

.confirm-btn:active {
  background: #d97706;
}

/* 评分星星 */
.rating-stars {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 14px;
}

.star {
  font-size: 36px;
  color: #d1d5db;
  cursor: pointer;
  transition: color 0.15s, transform 0.15s;
}

.star.fas.fa-star {
  color: #f59e0b;
}

.star:active {
  transform: scale(1.2);
}
</style>
