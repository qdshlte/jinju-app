-- D1 Database Schema for 金句应用 (Jinju App)

-- ============ 用户系统 ============
CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    created_at TEXT DEFAULT (datetime('now')),
    last_login TEXT,
    refresh_count INTEGER DEFAULT 0,
    last_refresh_date TEXT,
    ip_address TEXT,
    encrypted_email TEXT,
    encrypted_phone TEXT,
    public_key TEXT,
    failed_attempts INTEGER DEFAULT 0,
    locked_until TEXT,
    last_password_change TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
    session_id TEXT PRIMARY KEY,
    user_id TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    expires_at TEXT,
    last_activity TEXT,
    ip_address TEXT,
    user_agent TEXT,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- ============ 收藏 ============
CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    phrase TEXT NOT NULL,
    source TEXT DEFAULT '佚名',
    emotion_coordinates TEXT DEFAULT '',
    reason_for_selection TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE(user_id, phrase, source)
);

CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_created ON favorites(created_at DESC);

-- ============ 每日刷新记录 ============
CREATE TABLE IF NOT EXISTS daily_refresh (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    refresh_date TEXT NOT NULL,
    refresh_count INTEGER DEFAULT 1,
    UNIQUE(user_id, refresh_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_refresh_user_date ON daily_refresh(user_id, refresh_date);

-- ============ 反馈 ============
CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    type TEXT DEFAULT 'feedback',
    content TEXT NOT NULL,
    rating INTEGER,
    contact TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC);

-- ============ 评分 ============
CREATE TABLE IF NOT EXISTS ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    comment TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id)
);

-- ============ 金句缓存包 ============
CREATE TABLE IF NOT EXISTS phrase_packages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phrases_json TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    expires_at TEXT,
    used_count INTEGER DEFAULT 0,
    last_used TEXT
);

CREATE INDEX IF NOT EXISTS idx_packages_created ON phrase_packages(created_at);
CREATE INDEX IF NOT EXISTS idx_packages_expires ON phrase_packages(expires_at);

-- ============ 系统配置 ============
CREATE TABLE IF NOT EXISTS system_config (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============ 审计日志 ============
CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT DEFAULT (datetime('now')),
    client_ip TEXT,
    user_id TEXT,
    action TEXT,
    resource TEXT,
    result TEXT,
    details TEXT,
    response_time REAL
);

CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);

-- ============ 安全事件 ============
CREATE TABLE IF NOT EXISTS security_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT DEFAULT (datetime('now')),
    severity TEXT,
    event_type TEXT,
    client_ip TEXT,
    user_id TEXT,
    description TEXT,
    action_taken TEXT
);

CREATE INDEX IF NOT EXISTS idx_security_timestamp ON security_events(timestamp);

-- ============ 队列任务 ============
CREATE TABLE IF NOT EXISTS queued_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    queue_id TEXT UNIQUE NOT NULL,
    user_id TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT (datetime('now')),
    started_at TEXT,
    completed_at TEXT,
    result TEXT,
    error TEXT
);

CREATE INDEX IF NOT EXISTS idx_queue_status ON queued_tasks(status);
CREATE INDEX IF NOT EXISTS idx_queue_user ON queued_tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_queue_created ON queued_tasks(created_at);
