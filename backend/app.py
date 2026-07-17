# app.py - 金句应用后端服务器 v4.0.0
# 完全重构：模块化、性能优化、安全增强

import os
import sys
import json
import sqlite3
import threading
import time
import socket
import secrets
import uuid
import re
import signal as signal_module
import ssl
import ipaddress
from pathlib import Path
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional, Any, Tuple
from collections import OrderedDict
from queue import Queue, Empty, Full
from functools import wraps
import logging
import logging.handlers
import traceback

from flask import Flask, jsonify, request, send_from_directory, abort, g, make_response
from dotenv import load_dotenv
from cryptography.fernet import Fernet
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from apscheduler.schedulers.background import BackgroundScheduler

# ============ 加载环境变量 ============
load_dotenv()

# ============ 路径配置 ============
BASE_DIR = Path(__file__).parent.parent.absolute()
BACKEND_DIR = BASE_DIR / 'backend'
FRONTEND_DIR = BASE_DIR / 'frontend'
DATA_DIR = BACKEND_DIR / 'data'
LOG_DIR = BACKEND_DIR / 'logs'
KEY_DIR = BACKEND_DIR / 'keys'
PID_FILE = BACKEND_DIR / 'server.pid'

for dir_path in [DATA_DIR, LOG_DIR, KEY_DIR]:
    dir_path.mkdir(exist_ok=True, mode=0o750)

# ============ 日志配置 ============
class LoggerManager:
    """日志管理器"""
    _instance = None
    _initialized = False
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        if LoggerManager._initialized:
            return
        LoggerManager._initialized = True
        
        self.log_dir = LOG_DIR
        self.setup_loggers()
    
    def setup_loggers(self):
        debug = os.environ.get('FLASK_ENV') == 'development'
        log_level = logging.DEBUG if debug else logging.INFO
        
        # 主日志
        self.app_logger = logging.getLogger('app')
        self.app_logger.setLevel(log_level)
        
        app_handler = logging.handlers.TimedRotatingFileHandler(
            self.log_dir / 'app.log',
            when='midnight',
            interval=1,
            backupCount=30,
            encoding='utf-8'
        )
        app_handler.setFormatter(logging.Formatter(
            '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
        ))
        self.app_logger.addHandler(app_handler)
        self.app_logger.addHandler(logging.StreamHandler(sys.stdout))
        
        # 审计日志
        self.audit_logger = logging.getLogger('audit')
        self.audit_logger.setLevel(logging.INFO)
        
        audit_handler = logging.handlers.TimedRotatingFileHandler(
            self.log_dir / 'audit.log',
            when='midnight',
            interval=1,
            backupCount=180,
            encoding='utf-8'
        )
        audit_handler.setFormatter(logging.Formatter(
            '%(asctime)s.%(msecs)03d|%(client_ip)s|%(user_id)s|%(action)s|%(resource)s|%(result)s|%(message)s',
            datefmt='%Y-%m-%d %H:%M:%S'
        ))
        self.audit_logger.addHandler(audit_handler)
        
        # 安全日志
        self.security_logger = logging.getLogger('security')
        self.security_logger.setLevel(logging.INFO)
        
        security_handler = logging.handlers.TimedRotatingFileHandler(
            self.log_dir / 'security.log',
            when='midnight',
            interval=1,
            backupCount=180,
            encoding='utf-8'
        )
        security_handler.setFormatter(logging.Formatter(
            '%(asctime)s.%(msecs)03d|%(client_ip)s|%(user_id)s|%(action)s|%(resource)s|%(result)s|%(message)s',
            datefmt='%Y-%m-%d %H:%M:%S'
        ))
        self.security_logger.addHandler(security_handler)
    
    def get_logger(self, name='app'):
        if name == 'app':
            return self.app_logger
        elif name == 'audit':
            return self.audit_logger
        elif name == 'security':
            return self.security_logger
        return self.app_logger

log_manager = LoggerManager()
logger = log_manager.get_logger('app')
audit_logger = log_manager.get_logger('audit')
security_logger = log_manager.get_logger('security')

def audit_log(action: str, resource: str, result: str, details: str = '',
              client_ip: str = 'system', user_id: str = 'system', security: bool = False):
    """审计日志记录"""
    extra = {'client_ip': client_ip, 'user_id': user_id, 'action': action, 'resource': resource, 'result': result}
    target = security_logger if security else audit_logger
    target.info(details, extra=extra)

# ============ 配置类 ============
class Config:
    """统一配置管理"""
    
    # 服务器
    DEBUG = os.environ.get('FLASK_ENV') == 'development'
    HOST = os.environ.get('HOST', '::')
    PORT = int(os.environ.get('PORT', 1314))
    USE_SSL = os.environ.get('USE_SSL', 'true').lower() == 'true'
    
    # 安全
    SECRET_KEY = None
    ENCRYPTION_KEY = None
    CIPHER_SUITE = None
    
    # AI
    AI_AVAILABLE = False
    AGNES_API_KEY = os.environ.get('API_KEY') or os.environ.get('AGNES_API_KEY')
    AGNES_BASE_URL = "https://apihub.agnes-ai.com/v1"
    AGNES_MODEL_ID = os.environ.get('AI_MODEL', "agnes-v3")
    
    # 限制
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024
    RATE_LIMIT_PER_IP = int(os.environ.get('RATE_LIMIT_PER_IP', 100))
    RATE_LIMIT_PER_USER = int(os.environ.get('RATE_LIMIT_PER_USER', 50))
    REQUEST_TIMEOUT = int(os.environ.get('REQUEST_TIMEOUT', 30))
    MAX_CONNECTIONS = int(os.environ.get('MAX_CONNECTIONS', 100))
    SESSION_TIMEOUT = int(os.environ.get('SESSION_TIMEOUT', 4 * 60 * 60))
    AUDIT_LOG_RETENTION_DAYS = int(os.environ.get('AUDIT_LOG_RETENTION_DAYS', 180))
    
    # 队列
    REFRESH_QUEUE_SIZE = int(os.environ.get('REFRESH_QUEUE_SIZE', 20))
    REFRESH_COOLDOWN = int(os.environ.get('REFRESH_COOLDOWN', 30))
    MAX_PACKAGES = int(os.environ.get('MAX_PACKAGES', 70))
    DAILY_REFRESH_LIMIT = int(os.environ.get('DAILY_REFRESH_LIMIT', 3))
    
    # 敏感词过滤
    SENSITIVE_WORDS = ['中国政治', '社会主义', '共产主义', '中国政府']  # 可配置
    
    @classmethod
    def init_security(cls):
        """初始化安全配置"""
        # Secret Key
        key_file = KEY_DIR / 'secret.key'
        if key_file.exists():
            with open(key_file, 'r') as f:
                cls.SECRET_KEY = f.read().strip()
        else:
            cls.SECRET_KEY = secrets.token_hex(32)
            with open(key_file, 'w') as f:
                f.write(cls.SECRET_KEY)
            key_file.chmod(0o600)
        
        # Encryption Key
        enc_key_file = KEY_DIR / 'encryption.key'
        if enc_key_file.exists():
            with open(enc_key_file, 'rb') as f:
                cls.ENCRYPTION_KEY = f.read()
        else:
            cls.ENCRYPTION_KEY = Fernet.generate_key()
            with open(enc_key_file, 'wb') as f:
                f.write(cls.ENCRYPTION_KEY)
            enc_key_file.chmod(0o600)
        
        try:
            cls.CIPHER_SUITE = Fernet(cls.ENCRYPTION_KEY)
        except Exception as e:
            logger.error(f"加密初始化失败: {str(e)}")
            cls.CIPHER_SUITE = None
    
    @classmethod
    def init_ai(cls):
        """初始化AI"""
        try:
            from openai import OpenAI
            cls.AI_AVAILABLE = True
            logger.info("OpenAI SDK 导入成功")
        except ImportError:
            cls.AI_AVAILABLE = False
            logger.warning("OpenAI SDK 未安装")
        
        if not cls.AGNES_API_KEY or cls.AGNES_API_KEY.strip() == '':
            logger.warning("API_KEY 环境变量未设置，将使用备用数据")
            cls.AGNES_API_KEY = None

Config.init_security()
Config.init_ai()

# ============ 端口管理（跨平台修复） ============
class PortManager:
    """端口管理类 - 支持跨平台"""
    
    @staticmethod
    def is_port_in_use(port: int, host: str = '::') -> bool:
        """检查端口是否被占用"""
        for family, addr in [(socket.AF_INET6, '::'), (socket.AF_INET, '127.0.0.1')]:
            try:
                sock = socket.socket(family, socket.SOCK_STREAM)
                sock.settimeout(1)
                if family == socket.AF_INET6:
                    sock.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
                result = sock.connect_ex((addr, port))
                sock.close()
                if result == 0:
                    return True
            except Exception:
                continue
        return False
    
    @staticmethod
    def find_process_using_port(port: int) -> Optional[int]:
        """查找占用端口的进程ID（跨平台）"""
        import subprocess
        import platform
        
        system = platform.system()
        
        try:
            if system == 'Windows':
                result = subprocess.run(
                    ['netstat', '-ano', '|', 'findstr', f':{port}'],
                    capture_output=True, text=True, timeout=5, shell=True
                )
                if result.stdout:
                    for line in result.stdout.splitlines():
                        if f':{port}' in line:
                            parts = line.strip().split()
                            if parts and parts[-1].isdigit():
                                return int(parts[-1])
            else:
                # Linux/Mac
                result = subprocess.run(
                    ['lsof', '-i', f':{port}', '-t'],
                    capture_output=True, text=True, timeout=5
                )
                if result.stdout.strip():
                    return int(result.stdout.strip().split('\n')[0])
        except Exception as e:
            logger.debug(f"查找进程失败: {str(e)}")
        return None
    
    @staticmethod
    def kill_process(pid: int, force: bool = False) -> bool:
        """终止进程（跨平台）"""
        import platform
        
        try:
            if platform.system() == 'Windows':
                import subprocess
                subprocess.run(['taskkill', '/PID', str(pid), '/F' if force else ''], 
                             capture_output=True, timeout=5)
            else:
                import signal
                sig = signal.SIGKILL if force else signal.SIGTERM
                os.kill(pid, sig)
                time.sleep(0.5)
            return True
        except ProcessLookupError:
            return True
        except Exception as e:
            logger.error(f"终止进程失败: {str(e)}")
            return False
    
    @staticmethod
    def release_port(port: int, host: str = '::', timeout: int = 10) -> bool:
        """释放端口"""
        if not PortManager.is_port_in_use(port, host):
            return True
        
        logger.warning(f"端口 {port} 被占用，尝试释放...")
        pid = PortManager.find_process_using_port(port)
        
        if pid and PortManager.kill_process(pid):
            for _ in range(timeout):
                if not PortManager.is_port_in_use(port, host):
                    logger.info(f"端口 {port} 已释放")
                    return True
                time.sleep(1)
        
        return False
    
    @staticmethod
    def write_pid_file():
        try:
            with open(PID_FILE, 'w') as f:
                f.write(str(os.getpid()))
            PID_FILE.chmod(0o644)
            return True
        except Exception as e:
            logger.warning(f"写入PID文件失败: {str(e)}")
            return False
    
    @staticmethod
    def remove_pid_file():
        try:
            if PID_FILE.exists():
                PID_FILE.unlink()
        except Exception as e:
            logger.warning(f"删除PID文件失败: {str(e)}")

# ============ 数据库连接池（优化版） ============
class DatabasePool:
    """优化的数据库连接池"""
    
    def __init__(self, db_path: Path, max_connections: int = 10, timeout: int = 30):
        self.db_path = str(db_path)
        self.max_connections = max_connections
        self.timeout = timeout
        self.pool = Queue(maxsize=max_connections)
        self.lock = threading.Lock()
        self.closed = False
        self._active_connections = 0
        self._initialize_pool()
    
    def _initialize_pool(self):
        for _ in range(min(3, self.max_connections)):
            conn = self._create_connection()
            if conn:
                self.pool.put(conn)
    
    def _create_connection(self):
        try:
            conn = sqlite3.connect(
                self.db_path,
                timeout=self.timeout,
                check_same_thread=False,
                isolation_level='IMMEDIATE'
            )
            conn.row_factory = sqlite3.Row
            conn.execute('PRAGMA foreign_keys = ON')
            conn.execute('PRAGMA secure_delete = ON')
            conn.execute('PRAGMA journal_mode = WAL')
            conn.execute('PRAGMA synchronous = NORMAL')
            conn.execute('PRAGMA cache_size = -2000')
            conn.execute('PRAGMA temp_store = MEMORY')
            return conn
        except Exception as e:
            logger.error(f"创建数据库连接失败 ({self.db_path}): {str(e)}")
            return None
    
    def get_connection(self):
        if self.closed:
            raise RuntimeError("连接池已关闭")
        
        try:
            return self.pool.get_nowait()
        except Empty:
            with self.lock:
                if self._active_connections < self.max_connections:
                    conn = self._create_connection()
                    if conn:
                        self._active_connections += 1
                        return conn
                try:
                    return self.pool.get(timeout=5)
                except Empty:
                    return self._create_connection()
    
    def return_connection(self, conn):
        if self.closed or not conn:
            if conn:
                try:
                    conn.close()
                except:
                    pass
            return
        
        try:
            conn.execute("SELECT 1")
            self.pool.put_nowait(conn)
        except (Full, sqlite3.Error):
            try:
                conn.close()
                with self.lock:
                    self._active_connections -= 1
            except:
                pass
    
    def close_all(self):
        self.closed = True
        while not self.pool.empty():
            try:
                conn = self.pool.get_nowait()
                conn.close()
            except:
                pass

# ============ 数据库管理器 ============
class DatabaseManager:
    """统一数据库管理"""
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        if hasattr(self, '_initialized'):
            return
        self._initialized = True
        
        self.pools = {
            'nh': DatabasePool(DATA_DIR / 'nh.db', max_connections=10),
            'hc': DatabasePool(DATA_DIR / 'hc.db', max_connections=5),
            'jinju': DatabasePool(DATA_DIR / 'jinju.db', max_connections=5),
            'queue': DatabasePool(DATA_DIR / 'queue.db', max_connections=10),
        }
        self._init_databases()
    
    def _init_databases(self):
        """初始化所有数据库"""
        self._init_nh_db()
        self._init_hc_db()
        self._init_jinju_db()
        self._init_queue_db()
        logger.info("所有数据库初始化完成")
    
    def _init_nh_db(self):
        conn = self.get_connection('nh')
        try:
            conn.execute('''
            CREATE TABLE IF NOT EXISTS users (
                user_id TEXT PRIMARY KEY,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_login TIMESTAMP,
                refresh_count INTEGER DEFAULT 0,
                last_refresh_date DATE,
                ip_address TEXT,
                encrypted_email TEXT,
                encrypted_phone TEXT,
                public_key TEXT,
                failed_attempts INTEGER DEFAULT 0,
                locked_until TIMESTAMP,
                last_password_change TIMESTAMP
            )
            ''')
            conn.execute('''
            CREATE TABLE IF NOT EXISTS sessions (
                session_id TEXT PRIMARY KEY,
                user_id TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP,
                last_activity TIMESTAMP,
                ip_address TEXT,
                user_agent TEXT,
                FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
            )
            ''')
            conn.execute('''
            CREATE TABLE IF NOT EXISTS favorites (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT,
                phrase TEXT NOT NULL,
                source TEXT,
                emotion_coordinates TEXT,
                reason_for_selection TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
                UNIQUE(user_id, phrase, source)
            )
            ''')
            conn.execute('''
            CREATE TABLE IF NOT EXISTS daily_refresh (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT,
                refresh_date DATE,
                refresh_count INTEGER DEFAULT 1,
                UNIQUE(user_id, refresh_date)
            )
            ''')
            conn.execute('''
            CREATE TABLE IF NOT EXISTS feedback (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT,
                type TEXT,
                content TEXT,
                rating INTEGER,
                contact TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            ''')
            conn.execute('''
            CREATE TABLE IF NOT EXISTS ratings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT,
                rating INTEGER,
                comment TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id)
            )
            ''')
            
            # 索引优化
            conn.execute('CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON favorites(user_id)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_favorites_created ON favorites(created_at DESC)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_daily_refresh_user_date ON daily_refresh(user_id, refresh_date)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC)')
            
            conn.commit()
            audit_log('SYSTEM', 'DATABASE', 'SUCCESS', '用户数据库初始化成功', security=True)
        except Exception as e:
            logger.error(f"初始化nh.db失败: {str(e)}")
            raise
        finally:
            self.return_connection('nh', conn)
    
    def _init_hc_db(self):
        conn = self.get_connection('hc')
        try:
            conn.execute('''
            CREATE TABLE IF NOT EXISTS phrase_packages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                phrases_json TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP,
                used_count INTEGER DEFAULT 0,
                last_used TIMESTAMP
            )
            ''')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_packages_created ON phrase_packages(created_at)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_packages_expires ON phrase_packages(expires_at)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_packages_random ON phrase_packages(id)')
            conn.commit()
        except Exception as e:
            logger.error(f"初始化hc.db失败: {str(e)}")
            raise
        finally:
            self.return_connection('hc', conn)
    
    def _init_jinju_db(self):
        conn = self.get_connection('jinju')
        try:
            conn.execute('''
            CREATE TABLE IF NOT EXISTS system_config (
                key TEXT PRIMARY KEY,
                value TEXT,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            ''')
            conn.execute('''
            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                client_ip TEXT,
                user_id TEXT,
                action TEXT,
                resource TEXT,
                result TEXT,
                details TEXT,
                response_time REAL
            )
            ''')
            conn.execute('''
            CREATE TABLE IF NOT EXISTS security_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                severity TEXT,
                event_type TEXT,
                client_ip TEXT,
                user_id TEXT,
                description TEXT,
                action_taken TEXT
            )
            ''')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_security_timestamp ON security_events(timestamp)')
            conn.commit()
        except Exception as e:
            logger.error(f"初始化jinju.db失败: {str(e)}")
            raise
        finally:
            self.return_connection('jinju', conn)
    
    def _init_queue_db(self):
        conn = self.get_connection('queue')
        try:
            conn.execute('''
            CREATE TABLE IF NOT EXISTS queued_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                queue_id TEXT UNIQUE NOT NULL,
                user_id TEXT NOT NULL,
                status TEXT DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                started_at TIMESTAMP,
                completed_at TIMESTAMP,
                result TEXT,
                error TEXT
            )
            ''')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_queue_status ON queued_tasks(status)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_queue_user ON queued_tasks(user_id)')
            conn.execute('CREATE INDEX IF NOT EXISTS idx_queue_created ON queued_tasks(created_at)')
            conn.commit()
        except Exception as e:
            logger.error(f"初始化queue.db失败: {str(e)}")
            raise
        finally:
            self.return_connection('queue', conn)
    
    def get_connection(self, db_type: str = 'nh'):
        return self.pools.get(db_type, self.pools['nh']).get_connection()
    
    def return_connection(self, db_type: str, conn):
        if db_type in self.pools:
            self.pools[db_type].return_connection(conn)
    
    def close_all(self):
        for pool in self.pools.values():
            pool.close_all()

db_manager = DatabaseManager()

# ============ 速率限制器（优化版） ============
class RateLimiter:
    """优化的速率限制器 - 使用时间轮"""
    
    def __init__(self, max_size: int = 10000):
        self.cache = {}
        self.lock = threading.Lock()
        self.max_size = max_size
        self._cleanup_counter = 0
    
    def _cleanup(self, now: float):
        """定期清理过期条目"""
        self._cleanup_counter += 1
        if self._cleanup_counter % 100 != 0:
            return
        
        minute_ago = now - 60
        expired = []
        for key, timestamps in list(self.cache.items()):
            valid = [t for t in timestamps if t > minute_ago]
            if valid:
                self.cache[key] = valid
            else:
                expired.append(key)
        for key in expired:
            del self.cache[key]
    
    def check_and_add(self, key: str, limit: int) -> bool:
        with self.lock:
            now = time.time()
            self._cleanup(now)
            
            if key in self.cache:
                # 过滤过期
                minute_ago = now - 60
                self.cache[key] = [t for t in self.cache[key] if t > minute_ago]
                
                if len(self.cache[key]) >= limit:
                    return False
                self.cache[key].append(now)
            else:
                self.cache[key] = [now]
                if len(self.cache) > self.max_size:
                    # 移除最旧的条目
                    oldest = min(self.cache.keys(), key=lambda k: min(self.cache[k]))
                    del self.cache[oldest]
            
            return True
    
    def get_count(self, key: str) -> int:
        with self.lock:
            now = time.time()
            minute_ago = now - 60
            if key in self.cache:
                self.cache[key] = [t for t in self.cache[key] if t > minute_ago]
                return len(self.cache[key])
            return 0

rate_limiter = RateLimiter()

# ============ 工具函数 ============
def get_client_ip() -> str:
    forwarded = request.headers.get('X-Forwarded-For')
    if forwarded:
        client_ip = forwarded.split(',')[0].strip()
        try:
            ipaddress.ip_address(client_ip)
            return client_ip
        except ValueError:
            pass
    
    client_ip = request.remote_addr
    if client_ip and client_ip.startswith('::ffff:'):
        client_ip = client_ip[7:]
    return client_ip or 'unknown'

def get_user_id():
    user_id = request.headers.get('X-User-ID')
    if not user_id:
        user_id = str(uuid.uuid4())
    return user_id

def encrypt_data(data: str) -> str:
    if not data or not Config.CIPHER_SUITE:
        return data
    try:
        return Config.CIPHER_SUITE.encrypt(data.encode()).decode()
    except:
        return data

def decrypt_data(encrypted: str) -> str:
    if not encrypted or not Config.CIPHER_SUITE:
        return encrypted
    try:
        return Config.CIPHER_SUITE.decrypt(encrypted.encode()).decode()
    except:
        return encrypted

def contains_sensitive_words(text: str) -> bool:
    """内容安全过滤"""
    if not text:
        return False
    text_lower = text.lower()
    for word in Config.SENSITIVE_WORDS:
        if word.lower() in text_lower:
            return True
    return False

def validate_ip(ip_string: str) -> bool:
    try:
        ipaddress.ip_address(ip_string)
        return True
    except ValueError:
        return False

def sanitize_input(text: str) -> str:
    """清理输入，防止XSS"""
    if not text:
        return text
    # 移除HTML标签
    return re.sub(r'<[^>]+>', '', text)

# ============ 会话管理（增强安全） ============
class SessionManager:
    """安全的会话管理"""
    
    @staticmethod
    def create_session(user_id: str) -> Tuple[Optional[str], Optional[str]]:
        """创建会话，返回(session_id, cookie_value)"""
        conn = None
        try:
            session_id = secrets.token_urlsafe(32)
            expires_at = datetime.now(timezone.utc) + timedelta(seconds=Config.SESSION_TIMEOUT)
            client_ip = get_client_ip()
            user_agent = request.headers.get('User-Agent', 'unknown')
            
            conn = db_manager.get_connection('nh')
            conn.execute('''
                INSERT INTO sessions (session_id, user_id, expires_at, ip_address, user_agent)
                VALUES (?, ?, ?, ?, ?)
            ''', (session_id, user_id, expires_at.isoformat(), client_ip, user_agent))
            conn.commit()
            
            audit_log('SESSION_CREATE', 'SESSION', 'SUCCESS', f'会话创建', security=True)
            return session_id, session_id
        except Exception as e:
            logger.error(f"会话创建失败: {str(e)}")
            return None, None
        finally:
            if conn:
                db_manager.return_connection('nh', conn)
    
    @staticmethod
    def validate_session(session_id: str, user_id: str) -> bool:
        """验证会话"""
        if not session_id:
            return False
        
        conn = None
        try:
            conn = db_manager.get_connection('nh')
            
            # 清理过期会话
            conn.execute('DELETE FROM sessions WHERE expires_at < CURRENT_TIMESTAMP')
            
            result = conn.execute('''
                SELECT 1 FROM sessions 
                WHERE session_id = ? AND user_id = ? AND expires_at > CURRENT_TIMESTAMP
            ''', (session_id, user_id)).fetchone()
            
            if result:
                # 更新活动时间
                conn.execute('''
                    UPDATE sessions SET last_activity = CURRENT_TIMESTAMP
                    WHERE session_id = ?
                ''', (session_id,))
                conn.commit()
                return True
            
            return False
        except Exception as e:
            logger.error(f"会话验证失败: {str(e)}")
            return False
        finally:
            if conn:
                db_manager.return_connection('nh', conn)
    
    @staticmethod
    def ensure_user(user_id: str) -> bool:
        """确保用户存在"""
        conn = None
        try:
            conn = db_manager.get_connection('nh')
            client_ip = get_client_ip()
            
            result = conn.execute('SELECT 1 FROM users WHERE user_id = ?', (user_id,)).fetchone()
            if not result:
                conn.execute('''
                    INSERT INTO users (user_id, last_login, ip_address)
                    VALUES (?, CURRENT_TIMESTAMP, ?)
                ''', (user_id, client_ip))
                audit_log('USER_CREATE', 'USER', 'SUCCESS', f'新用户创建 IP:{client_ip}')
            else:
                conn.execute('''
                    UPDATE users SET last_login = CURRENT_TIMESTAMP, ip_address = ?
                    WHERE user_id = ?
                ''', (client_ip, user_id))
            
            conn.commit()
            return True
        except Exception as e:
            logger.error(f"用户管理失败: {str(e)}")
            return False
        finally:
            if conn:
                db_manager.return_connection('nh', conn)

# ============ Flask应用 ============
app = Flask(__name__, static_folder=None, static_url_path=None)

app.config.update(
    SECRET_KEY=Config.SECRET_KEY,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SECURE=Config.USE_SSL,
    SESSION_COOKIE_SAMESITE='Lax',
    PERMANENT_SESSION_LIFETIME=timedelta(seconds=Config.SESSION_TIMEOUT),
    JSON_AS_ASCII=False,
    JSON_SORT_KEYS=False,
    MAX_CONTENT_LENGTH=Config.MAX_CONTENT_LENGTH,
    PREFERRED_URL_SCHEME='https' if Config.USE_SSL else 'http'
)

# ============ 中间件 ============
@app.before_request
def before_request():
    g.start_time = time.time()
    g.user_id = get_user_id()
    g.client_ip = get_client_ip()
    g.request_id = str(uuid.uuid4())
    g.session_id = request.cookies.get('session_id')
    
    # 内容安全过滤
    if request.method in ['POST', 'PUT', 'PATCH']:
        if request.is_json:
            data = request.get_json(silent=True) or {}
            for key, value in data.items():
                if isinstance(value, str):
                    data[key] = sanitize_input(value)

@app.after_request
def after_request(response):
    if hasattr(g, 'start_time'):
        response_time = time.time() - g.start_time
        
        try:
            conn = db_manager.get_connection('jinju')
            conn.execute('''
                INSERT INTO audit_logs (client_ip, user_id, action, resource, result, response_time, details)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', (
                g.client_ip, g.user_id, request.method, request.path,
                'SUCCESS' if response.status_code < 400 else 'FAILED',
                response_time, f'Status: {response.status_code}'
            ))
            conn.commit()
            db_manager.return_connection('jinju', conn)
        except Exception as e:
            logger.error(f"记录审计日志失败: {str(e)}")
    
    return response

@app.before_request
def check_rate_limit():
    # 白名单路径
    if request.path in ['/health', '/']:
        return
    
    client_ip = get_client_ip()
    
    if not rate_limiter.check_and_add(f"ip:{client_ip}", Config.RATE_LIMIT_PER_IP):
        logger.warning(f"IP {client_ip} 请求超限")
        audit_log('RATE_LIMIT', 'IP', 'BLOCKED', f'IP {client_ip} 请求超限', security=True)
        abort(429)
    
    if not rate_limiter.check_and_add(f"user:{g.user_id}", Config.RATE_LIMIT_PER_USER):
        logger.warning(f"用户 {g.user_id} 请求超限")
        audit_log('RATE_LIMIT', 'USER', 'BLOCKED', f'用户 {g.user_id} 请求超限', security=True)
        abort(429)

@app.before_request
def validate_session_middleware():
    public_paths = ['/', '/index.html', '/style.css', '/script.js', '/health', 
                    '/assets/', '/api/status', '/api/phrases/daily', '/manifest.json',
                    '/service-worker.js']
    
    if any(request.path.startswith(p) for p in public_paths):
        return
    
    if request.path.startswith('/api/'):
        if not g.session_id:
            # 创建新会话
            session_id, cookie = SessionManager.create_session(g.user_id)
            if session_id:
                g.session_id = session_id
                g.new_session = True
            else:
                abort(401, "无法创建会话")
        else:
            if not SessionManager.validate_session(g.session_id, g.user_id):
                # 会话过期，创建新会话
                session_id, cookie = SessionManager.create_session(g.user_id)
                if session_id:
                    g.session_id = session_id
                    g.new_session = True
                else:
                    abort(401, "会话已过期")

@app.after_request
def set_session_cookie(response):
    if hasattr(g, 'new_session') and g.new_session and g.session_id:
        response.set_cookie(
            'session_id', g.session_id,
            httponly=True,
            secure=Config.USE_SSL,
            samesite='Lax',
            max_age=Config.SESSION_TIMEOUT,
            path='/'
        )
    return response

@app.after_request
def add_security_headers(response):
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['X-XSS-Protection'] = '1; mode=block'
    response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains; preload'
    response.headers['Content-Security-Policy'] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; "
        "font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; "
        "img-src 'self' data:;"
        "connect-src 'self'"
    )
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    response.headers['Permissions-Policy'] = 'geolocation=(), microphone=(), camera=()'
    
    return response

@app.after_request
def add_cors_headers(response):
    origin = request.headers.get('Origin', '')
    allowed_origins = [
        f'http://localhost:{Config.PORT}',
        f'https://localhost:{Config.PORT}',
        f'http://127.0.0.1:{Config.PORT}',
        f'https://127.0.0.1:{Config.PORT}'
    ]
    
    if origin in allowed_origins or origin.startswith('http://[::]'):
        response.headers['Access-Control-Allow-Origin'] = origin
        response.headers['Access-Control-Allow-Headers'] = 'Content-Type, X-User-ID, X-Session-ID, Authorization'
        response.headers['Access-Control-Allow-Methods'] = 'GET, POST, DELETE, PUT, OPTIONS'
        response.headers['Access-Control-Allow-Credentials'] = 'true'
        response.headers['Access-Control-Max-Age'] = '3600'
    
    return response

# ============ 静态文件服务 ============
def safe_path(path: str) -> bool:
    try:
        requested = (FRONTEND_DIR / path).resolve()
        return str(requested).startswith(str(FRONTEND_DIR))
    except Exception:
        return False

@app.route('/')
@app.route('/index.html')
def serve_index():
    try:
        return send_from_directory(FRONTEND_DIR, 'index.html')
    except Exception:
        return jsonify({"error": "Frontend files not found"}), 404

@app.route('/manifest.json')
def serve_manifest():
    try:
        return send_from_directory(FRONTEND_DIR, 'manifest.json', mimetype='application/manifest+json')
    except Exception:
        return jsonify({"error": "manifest.json not found"}), 404

@app.route('/style.css')
def serve_css():
    try:
        return send_from_directory(FRONTEND_DIR, 'style.css')
    except Exception:
        return jsonify({"error": "CSS file not found"}), 404

@app.route('/script.js')
def serve_js():
    try:
        return send_from_directory(FRONTEND_DIR, 'script.js')
    except Exception:
        return jsonify({"error": "JavaScript file not found"}), 404

@app.route('/assets/<path:filename>')
def serve_assets(filename):
    if not safe_path(f'assets/{filename}'):
        audit_log('FILE', 'ASSET', 'BLOCKED', f'不安全路径: {filename}', security=True)
        return jsonify({"error": "Invalid path"}), 403
    
    try:
        return send_from_directory(FRONTEND_DIR / 'assets', filename)
    except Exception:
        return jsonify({"error": "Asset not found"}), 404

# ============ AI 金句生成 ============
def extract_json(content: str) -> Optional[Dict]:
    """增强的JSON提取"""
    if not content:
        return None
    
    # 尝试直接解析
    try:
        data = json.loads(content)
        if "resonant_phrases" in data:
            return data
    except:
        pass
    
    # 提取代码块
    json_pattern = r'```(?:json)?\s*([\s\S]*?)```'
    for match in re.findall(json_pattern, content):
        try:
            data = json.loads(match.strip())
            if "resonant_phrases" in data:
                return data
        except:
            continue
    
    # 提取JSON对象
    for match in re.finditer(r'\{[^{}]*"resonant_phrases"[^{}]*\}', content):
        try:
            data = json.loads(match.group())
            if "resonant_phrases" in data:
                return data
        except:
            continue
    
    return None

def format_phrases(data: Dict) -> List[Dict]:
    """格式化金句数据"""
    phrases = data.get("resonant_phrases", [])
    if not isinstance(phrases, list):
        return []
    
    formatted = []
    for p in phrases[:10]:
        if not isinstance(p, dict):
            continue
        
        phrase = p.get("phrase", "").strip()
        if not phrase or contains_sensitive_words(phrase):
            continue
        
        formatted.append({
            "phrase": phrase,
            "source": p.get("source", "佚名"),
            "emotion_coordinates": p.get("emotion_coordinates", ""),
            "reason_for_selection": p.get("reason_for_selection", "")[:100]  # 限制长度
        })
    
    return formatted

def call_agnes_ai() -> Optional[Dict]:
    """调用Agnes AI"""
    if not Config.AI_AVAILABLE or not Config.AGNES_API_KEY:
        return None
    
    from openai import OpenAI
    
    for attempt in range(3):
        try:
            client = OpenAI(
                base_url=Config.AGNES_BASE_URL,
                api_key=Config.AGNES_API_KEY,
                timeout=Config.REQUEST_TIMEOUT
            )
            
            response = client.chat.completions.create(
                model=Config.AGNES_MODEL_ID,
                messages=[
                    {"role": "system", "content": """
你是一个金句生成器。请生成10条中文金句，以JSON格式返回。

要求：
1. 每条金句包含4个字段：phrase（金句内容）、source（出处，需注明作者或作品名）、emotion_coordinates（情感标签，用"-"连接2-3个）、reason_for_selection（推荐理由，15-30字，需点明金句的精神内核与推荐价值）
2. 金句需具备深度与启发性，主题应均衡覆盖人生哲理、情感治愈、励志成长、自我认知等领域，避免主题扎堆
3. 情感标签必须从以下词库中选取：治愈、希望、释然、遗憾、惘然、追忆、豁达、超脱、坚韧、惊喜、宽广、包容、理想、向往、自信、吸引、坚持、初心、宁静、淡泊、感动、温暖、力量、归属、不屈
4. 每条金句的出处、情感标签、推荐理由需逻辑自洽，三者共同服务于金句的核心意境
5. 10条金句之间避免主题重复或情感雷同，整体需呈现情感多样性
6. 金句优先选取有广泛共鸣、经得起反复品读的经典表达，兼顾中外来源
7. 必须返回严格合法的JSON格式，不包含任何解释、说明或额外文本

返回格式示例：
{
  "resonant_phrases": [
    {
      "phrase": "万物皆有裂痕，那是光照进来的地方。",
      "source": "莱昂纳德·科恩",
      "emotion_coordinates": "治愈-希望-释然",
      "reason_for_selection": "以裂痕与光的精妙隐喻，传递出接纳不完美才是完整的开始这一治愈力量。"
    }
  ]
}                   """},
                    {"role": "user", "content": "生成10条金句"}
                ],
                temperature=0.7,
                max_tokens=2048
            )
            
            if response.choices and response.choices[0].message.content:
                content = response.choices[0].message.content
                json_data = extract_json(content)
                if json_data:
                    phrases = format_phrases(json_data)
                    if phrases:
                        logger.info(f"成功从Agnes AI获取 {len(phrases)} 条金句")
                        return {
                            "success": True,
                            "data": {
                                "resonant_phrases": phrases,
                                "total_count": len(phrases),
                                "timestamp": datetime.now(timezone.utc).isoformat(),
                                "source": "agnes_ai"
                            }
                        }
            
            if attempt < 2:
                time.sleep(1.5 ** attempt)
                
        except Exception as e:
            logger.warning(f"Agnes AI调用异常（尝试{attempt+1}）: {str(e)}")
            if attempt < 2:
                time.sleep(1.5 ** attempt)
    
    return None

def get_fallback_data() -> Dict:
    """备用数据"""
    fallback = [
        {"phrase": "万物皆有裂痕，那是光照进来的地方。", "source": "莱昂纳德·科恩", 
         "emotion_coordinates": "治愈-希望-释然", "reason_for_selection": "以精妙隐喻传递治愈力。"},
        {"phrase": "此情可待成追忆，只是当时已惘然。", "source": "李商隐", 
         "emotion_coordinates": "遗憾-惘然-追忆", "reason_for_selection": "捕捉人类共通的情感心境。"},
        {"phrase": "人生如逆旅，我亦是行人。", "source": "苏轼", 
         "emotion_coordinates": "豁达-超脱", "reason_for_selection": "表达人生如旅途的豁达心境。"},
        {"phrase": "黑夜给了我黑色的眼睛，我却用它寻找光明。", "source": "顾城", 
         "emotion_coordinates": "希望-坚韧", "reason_for_selection": "在黑暗中寻找光明的勇气。"},
        {"phrase": "山重水复疑无路，柳暗花明又一村。", "source": "陆游", 
         "emotion_coordinates": "希望-惊喜", "reason_for_selection": "困境中总有转机的启示。"},
        {"phrase": "世界上只有一种真正的英雄主义，那就是认清生活的真相后依然热爱生活。", "source": "罗曼·罗兰", 
         "emotion_coordinates": "勇气-热爱", "reason_for_selection": "在认清真相后依然保持热爱。"},
        {"phrase": "愿你出走半生，归来仍是少年。", "source": "苏轼", 
         "emotion_coordinates": "初心-美好", "reason_for_selection": "历经沧桑仍保持纯真之心。"},
        {"phrase": "生活不止眼前的苟且，还有诗和远方的田野。", "source": "高晓松", 
         "emotion_coordinates": "希望-梦想", "reason_for_selection": "鼓励人们追求诗意与远方。"},
        {"phrase": "我们都是时间的孩子，在岁月的长河里，慢慢学会长大。", "source": "余华", 
         "emotion_coordinates": "成长-温暖", "reason_for_selection": "在时间中感悟生命的成长。"},
        {"phrase": "愿你三冬暖，愿你春不寒，愿你天黑有灯，下雨有伞。", "source": "佚名", 
         "emotion_coordinates": "温暖-祝福", "reason_for_selection": "传递最温暖的祝愿。"}
    ]
    
    return {
        "success": True,
        "data": {
            "resonant_phrases": fallback,
            "total_count": len(fallback),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "source": "fallback"
        }
    }

def fetch_phrases() -> Dict:
    """获取金句（统一入口）"""
    result = call_agnes_ai()
    if result:
        audit_log('AI', 'AGNES_AI', 'SUCCESS', f'获取{len(result["data"]["resonant_phrases"])}条金句')
        return result
    
    # 尝试Ollama（如果启用）
    if os.environ.get('USE_OLLAMA', 'false').lower() == 'true':
        try:
            from ollama import generate_phrases_from_ollama
            ollama_result = generate_phrases_from_ollama()
            if ollama_result and ollama_result.get("success"):
                audit_log('AI', 'OLLAMA', 'SUCCESS', f'获取{len(ollama_result["data"]["resonant_phrases"])}条金句')
                return ollama_result
        except Exception as e:
            logger.warning(f"Ollama调用失败: {str(e)}")
    
    logger.warning("所有AI方案不可用，使用备用数据")
    audit_log('AI', 'FALLBACK', 'INFO', '使用备用数据')
    return get_fallback_data()

# ============ 缓存管理 ============
class PhraseCache:
    """金句缓存管理"""
    
    @staticmethod
    def get_random_package() -> Optional[Dict]:
        """获取随机缓存包"""
        conn = None
        try:
            conn = db_manager.get_connection('hc')
            
            # 使用更高效的随机查询
            row = conn.execute('''
                SELECT phrases_json FROM phrase_packages 
                WHERE expires_at > CURRENT_TIMESTAMP
                ORDER BY RANDOM()
                LIMIT 1
            ''').fetchone()
            
            if row:
                conn.execute('''
                    UPDATE phrase_packages 
                    SET used_count = used_count + 1, last_used = CURRENT_TIMESTAMP
                    WHERE id = (
                        SELECT id FROM phrase_packages 
                        WHERE expires_at > CURRENT_TIMESTAMP
                        ORDER BY RANDOM()
                        LIMIT 1
                    )
                ''')
                conn.commit()
                return json.loads(row[0])
            
            return None
        except Exception as e:
            logger.error(f"获取随机金句包失败: {str(e)}")
            return None
        finally:
            if conn:
                db_manager.return_connection('hc', conn)
    
    @staticmethod
    def add_package(phrases_data: Dict) -> bool:
        """添加缓存包"""
        conn = None
        try:
            conn = db_manager.get_connection('hc')
            
            # 检查数量
            count = conn.execute('SELECT COUNT(*) FROM phrase_packages').fetchone()[0]
            if count >= Config.MAX_PACKAGES:
                conn.execute('''
                    DELETE FROM phrase_packages 
                    WHERE id = (SELECT id FROM phrase_packages ORDER BY created_at ASC LIMIT 1)
                ''')
                logger.info(f"缓存包数量已达上限({Config.MAX_PACKAGES})，删除最旧包")
            
            expires_at = datetime.now(timezone.utc) + timedelta(days=7)
            conn.execute('''
                INSERT INTO phrase_packages (phrases_json, expires_at)
                VALUES (?, ?)
            ''', (json.dumps(phrases_data, ensure_ascii=False), expires_at.isoformat()))
            conn.commit()
            return True
        except Exception as e:
            logger.error(f"添加金句包失败: {str(e)}")
            return False
        finally:
            if conn:
                db_manager.return_connection('hc', conn)
    
    @staticmethod
    def get_count() -> int:
        conn = None
        try:
            conn = db_manager.get_connection('hc')
            count = conn.execute('SELECT COUNT(*) FROM phrase_packages WHERE expires_at > CURRENT_TIMESTAMP').fetchone()[0]
            return count
        except:
            return 0
        finally:
            if conn:
                db_manager.return_connection('hc', conn)
    
    @staticmethod
    def cleanup_expired():
        conn = None
        try:
            conn = db_manager.get_connection('hc')
            result = conn.execute('DELETE FROM phrase_packages WHERE expires_at <= CURRENT_TIMESTAMP')
            deleted = result.rowcount
            conn.commit()
            if deleted > 0:
                logger.info(f"清理了 {deleted} 个过期的金句包")
        except Exception as e:
            logger.error(f"清理过期包失败: {str(e)}")
        finally:
            if conn:
                db_manager.return_connection('hc', conn)

# ============ 队列系统（优化版） ============
refresh_queue = Queue(maxsize=Config.REFRESH_QUEUE_SIZE)
queue_status = {}
queue_lock = threading.RLock()
queue_processor_running = False
queue_processor_thread = None

def save_queue_task(queue_id: str, user_id: str):
    conn = None
    try:
        conn = db_manager.get_connection('queue')
        conn.execute('''
            INSERT INTO queued_tasks (queue_id, user_id, status)
            VALUES (?, ?, 'pending')
        ''', (queue_id, user_id))
        conn.commit()
    except Exception as e:
        logger.error(f"保存队列任务失败: {str(e)}")
    finally:
        if conn:
            db_manager.return_connection('queue', conn)

def update_queue_task(queue_id: str, status: str, result: str = None, error: str = None):
    conn = None
    try:
        conn = db_manager.get_connection('queue')
        if status == 'processing':
            conn.execute('''
                UPDATE queued_tasks SET status = ?, started_at = CURRENT_TIMESTAMP
                WHERE queue_id = ?
            ''', (status, queue_id))
        elif status in ['completed', 'failed']:
            conn.execute('''
                UPDATE queued_tasks 
                SET status = ?, completed_at = CURRENT_TIMESTAMP, result = ?, error = ?
                WHERE queue_id = ?
            ''', (status, result, error, queue_id))
        else:
            conn.execute('UPDATE queued_tasks SET status = ? WHERE queue_id = ?', (status, queue_id))
        conn.commit()
    except Exception as e:
        logger.error(f"更新队列任务状态失败: {str(e)}")
    finally:
        if conn:
            db_manager.return_connection('queue', conn)

def recover_pending_tasks():
    """恢复未完成的任务"""
    conn = None
    try:
        conn = db_manager.get_connection('queue')
        tasks = conn.execute('''
            SELECT queue_id, user_id FROM queued_tasks 
            WHERE status IN ('pending', 'processing')
            ORDER BY created_at ASC
        ''').fetchall()
        
        for task in tasks:
            try:
                refresh_queue.put_nowait({
                    'user_id': task['user_id'],
                    'queue_id': task['queue_id'],
                    'timestamp': datetime.now(timezone.utc)
                })
                logger.info(f"恢复任务: {task['queue_id']}")
            except Full:
                logger.warning(f"队列已满，无法恢复任务: {task['queue_id']}")
                break
    except Exception as e:
        logger.error(f"恢复任务失败: {str(e)}")
    finally:
        if conn:
            db_manager.return_connection('queue', conn)

def process_queue():
    """队列处理线程"""
    global queue_processor_running
    
    while queue_processor_running:
        try:
            task = refresh_queue.get(timeout=5)
            user_id = task['user_id']
            queue_id = task['queue_id']
            
            logger.info(f"处理队列任务: 用户 {user_id}")
            audit_log('QUEUE_PROCESS', 'REFRESH', 'START', f'开始处理用户 {user_id} 的刷新请求')
            
            update_queue_task(queue_id, 'processing')
            
            with queue_lock:
                if queue_id in queue_status:
                    queue_status[queue_id]['status'] = 'processing'
                    queue_status[queue_id]['started_at'] = datetime.now(timezone.utc)
            
            result = fetch_phrases()
            
            if result['success']:
                PhraseCache.add_package(result['data'])
                
                with queue_lock:
                    if queue_id in queue_status:
                        queue_status[queue_id]['status'] = 'completed'
                        queue_status[queue_id]['result'] = result
                        queue_status[queue_id]['completed_at'] = datetime.now(timezone.utc)
                
                update_queue_task(queue_id, 'completed', result=json.dumps(result))
                audit_log('QUEUE_COMPLETE', 'REFRESH', 'SUCCESS', f'用户 {user_id} 刷新完成')
            else:
                error_msg = result.get('error', '未知错误')
                update_queue_task(queue_id, 'failed', error=error_msg)
                audit_log('QUEUE_FAILED', 'REFRESH', 'FAILED', f'用户 {user_id} 刷新失败: {error_msg}')
            
            time.sleep(Config.REFRESH_COOLDOWN)
            
        except Empty:
            continue
        except Exception as e:
            logger.error(f"处理队列任务失败: {str(e)}")
            time.sleep(5)

def start_queue_processor():
    global queue_processor_thread, queue_processor_running
    
    if queue_processor_thread and queue_processor_thread.is_alive():
        return
    
    recover_pending_tasks()
    queue_processor_running = True
    queue_processor_thread = threading.Thread(target=process_queue, daemon=True)
    queue_processor_thread.start()
    logger.info("队列处理器已启动")

def stop_queue_processor():
    global queue_processor_running
    
    if not queue_processor_running:
        return
    
    queue_processor_running = False
    if queue_processor_thread and queue_processor_thread.is_alive():
        queue_processor_thread.join(timeout=10)
    logger.info("队列处理器已停止")

# ============ 定时任务 ============
scheduler = BackgroundScheduler()

def daily_reset_task():
    """每日重置任务"""
    try:
        logger.info("执行每日重置任务...")
        audit_log('SYSTEM', 'DAILY_RESET', 'START', '开始每日重置任务')
        
        PhraseCache.cleanup_expired()
        
        # 清理过期会话
        conn = db_manager.get_connection('nh')
        result = conn.execute('DELETE FROM sessions WHERE expires_at < CURRENT_TIMESTAMP')
        deleted_sessions = result.rowcount
        conn.commit()
        db_manager.return_connection('nh', conn)
        if deleted_sessions > 0:
            logger.info(f"清理了 {deleted_sessions} 个过期会话")
        
        # 清理旧的刷新记录（保留7天）
        conn = db_manager.get_connection('nh')
        cutoff_date = (datetime.now() - timedelta(days=7)).date().isoformat()
        result = conn.execute('DELETE FROM daily_refresh WHERE refresh_date < ?', (cutoff_date,))
        deleted_refresh = result.rowcount
        conn.commit()
        db_manager.return_connection('nh', conn)
        if deleted_refresh > 0:
            logger.info(f"清理了 {deleted_refresh} 条过期刷新记录")
        
        # 清理审计日志
        cutoff = (datetime.now(timezone.utc) - timedelta(days=Config.AUDIT_LOG_RETENTION_DAYS)).isoformat()
        conn = db_manager.get_connection('jinju')
        result = conn.execute('DELETE FROM audit_logs WHERE timestamp < ?', (cutoff,))
        deleted_logs = result.rowcount
        conn.commit()
        db_manager.return_connection('jinju', conn)
        if deleted_logs > 0:
            logger.info(f"清理了 {deleted_logs} 条过期审计日志")
        
        # 清理安全事件
        conn = db_manager.get_connection('jinju')
        result = conn.execute('DELETE FROM security_events WHERE timestamp < ?', (cutoff,))
        deleted_security = result.rowcount
        conn.commit()
        db_manager.return_connection('jinju', conn)
        if deleted_security > 0:
            logger.info(f"清理了 {deleted_security} 条过期安全事件")
        
        # 清理已完成的队列任务（保留7天）
        conn = db_manager.get_connection('queue')
        result = conn.execute('''
            DELETE FROM queued_tasks
            WHERE status IN ('completed', 'failed')
            AND completed_at < datetime('now', '-7 days')
        ''')
        deleted_tasks = result.rowcount
        conn.commit()
        db_manager.return_connection('queue', conn)
        if deleted_tasks > 0:
            logger.info(f"清理了 {deleted_tasks} 条过期队列任务")
        
        # 如果缓存不足，主动获取
        count = PhraseCache.get_count()
        if count < 5:
            logger.info(f"缓存包数量({count})不足，主动获取新包")
            result = fetch_phrases()
            if result['success']:
                PhraseCache.add_package(result['data'])
        
        # 更新系统配置
        conn = db_manager.get_connection('jinju')
        conn.execute('''
            INSERT OR REPLACE INTO system_config (key, value, updated_at)
            VALUES ('last_daily_reset', ?, CURRENT_TIMESTAMP)
        ''', (datetime.now(timezone.utc).isoformat(),))
        conn.commit()
        db_manager.return_connection('jinju', conn)
        
        logger.info("每日重置任务完成")
        audit_log('SYSTEM', 'DAILY_RESET', 'SUCCESS', '每日重置任务完成')
        
    except Exception as e:
        logger.error(f"每日重置任务失败: {str(e)}")
        audit_log('SYSTEM', 'DAILY_RESET', 'FAILED', f'每日重置失败: {str(e)}', security=True)

def setup_scheduler():
    """设置定时任务"""
    scheduler.add_job(daily_reset_task, 'cron', hour=0, minute=0, id='daily_reset', replace_existing=True)
    scheduler.add_job(PhraseCache.cleanup_expired, 'interval', hours=6, id='cache_cleanup', replace_existing=True)
    scheduler.start()
    logger.info("定时任务已启动")

def shutdown_scheduler():
    try:
        scheduler.shutdown(wait=True)
        logger.info("定时任务已关闭")
    except Exception as e:
        logger.error(f"关闭定时任务失败: {str(e)}")

# ============ 收藏管理 ============
def add_favorite(user_id: str, phrase_data: Dict) -> bool:
    conn = None
    try:
        conn = db_manager.get_connection('nh')
        conn.execute('''
            INSERT OR IGNORE INTO favorites 
            (user_id, phrase, source, emotion_coordinates, reason_for_selection)
            VALUES (?, ?, ?, ?, ?)
        ''', (
            user_id,
            phrase_data.get('phrase', ''),
            phrase_data.get('source', ''),
            phrase_data.get('emotion_coordinates', ''),
            phrase_data.get('reason_for_selection', '')[:100]
        ))
        affected = conn.rowcount
        conn.commit()
        if affected > 0:
            audit_log('FAVORITE', 'ADD', 'SUCCESS', f'用户 {user_id} 添加收藏')
        return True
    except Exception as e:
        logger.error(f"添加收藏失败: {str(e)}")
        return False
    finally:
        if conn:
            db_manager.return_connection('nh', conn)

def remove_favorite(user_id: str, favorite_id: int) -> bool:
    conn = None
    try:
        conn = db_manager.get_connection('nh')
        conn.execute('DELETE FROM favorites WHERE id = ? AND user_id = ?', (favorite_id, user_id))
        affected = conn.rowcount
        conn.commit()
        if affected > 0:
            audit_log('FAVORITE', 'REMOVE', 'SUCCESS', f'用户 {user_id} 移除收藏 {favorite_id}')
        return affected > 0
    except Exception as e:
        logger.error(f"移除收藏失败: {str(e)}")
        return False
    finally:
        if conn:
            db_manager.return_connection('nh', conn)

def get_favorites(user_id: str) -> List[Dict]:
    conn = None
    try:
        conn = db_manager.get_connection('nh')
        rows = conn.execute('''
            SELECT id, phrase, source, emotion_coordinates, reason_for_selection, created_at
            FROM favorites WHERE user_id = ? ORDER BY created_at DESC
        ''', (user_id,)).fetchall()
        
        return [dict(row) for row in rows]
    except Exception as e:
        logger.error(f"获取收藏列表失败: {str(e)}")
        return []
    finally:
        if conn:
            db_manager.return_connection('nh', conn)

# ============ API路由 ============
@app.route('/api/phrases/daily', methods=['GET'])
def get_daily_phrases():
    try:
        user_id = get_user_id()
        SessionManager.ensure_user(user_id)
        
        cached = PhraseCache.get_random_package()
        if cached:
            logger.info(f"用户 {user_id} 从缓存获取金句")
            return jsonify({"success": True, "data": cached, "source": "cache"})
        
        result = fetch_phrases()
        if result['success']:
            PhraseCache.add_package(result['data'])
        
        return jsonify({**result, "source": "direct"})
    except Exception as e:
        logger.error(f"获取每日金句失败: {str(e)}")
        return jsonify(get_fallback_data())

@app.route('/api/phrases/refresh', methods=['POST'])
def refresh_phrases():
    try:
        user_id = get_user_id()
        SessionManager.ensure_user(user_id)
        
        # 检查刷新限制
        conn = db_manager.get_connection('nh')
        today = datetime.now().date().isoformat()
        row = conn.execute('''
            SELECT refresh_count FROM daily_refresh 
            WHERE user_id = ? AND refresh_date = ?
        ''', (user_id, today)).fetchone()
        db_manager.return_connection('nh', conn)
        
        current_count = row[0] if row else 0
        if current_count >= Config.DAILY_REFRESH_LIMIT:
            return jsonify({
                "success": False,
                "error": "今日刷新次数已达上限",
                "current_count": current_count,
                "limit": Config.DAILY_REFRESH_LIMIT
            }), 429
        
        # 检查缓存
        if PhraseCache.get_count() >= Config.MAX_PACKAGES:
            cached = PhraseCache.get_random_package()
            if cached:
                conn = db_manager.get_connection('nh')
                conn.execute('''
                    INSERT INTO daily_refresh (user_id, refresh_date, refresh_count)
                    VALUES (?, ?, 1)
                    ON CONFLICT(user_id, refresh_date) DO UPDATE SET refresh_count = refresh_count + 1
                ''', (user_id, today))
                conn.commit()
                db_manager.return_connection('nh', conn)
                return jsonify({
                    "success": True,
                    "data": cached,
                    "source": "cache_random",
                    "message": "从缓存获取随机金句"
                })
        
        # 加入队列
        queue_id = f"{user_id}_{datetime.now(timezone.utc).timestamp()}_{secrets.token_hex(4)}"
        
        try:
            refresh_queue.put_nowait({'user_id': user_id, 'queue_id': queue_id, 'timestamp': datetime.now(timezone.utc)})
            queue_position = refresh_queue.qsize()
            
            with queue_lock:
                queue_status[queue_id] = {
                    'user_id': user_id,
                    'status': 'pending',
                    'position': queue_position,
                    'added_at': datetime.now(timezone.utc)
                }
            
            save_queue_task(queue_id, user_id)
            
            return jsonify({
                "success": True,
                "message": "刷新请求已加入队列",
                "queue_position": queue_position,
                "queue_id": queue_id,
                "estimated_wait_seconds": queue_position * Config.REFRESH_COOLDOWN
            })
            
        except Full:
            return jsonify({
                "success": False,
                "error": "刷新队列已满，请稍后再试"
            }), 503
            
    except Exception as e:
        logger.error(f"刷新金句失败: {str(e)}")
        return jsonify({"success": False, "error": "刷新失败，请稍后重试"}), 500

@app.route('/api/refresh/status/<queue_id>', methods=['GET'])
def get_refresh_status(queue_id):
    try:
        with queue_lock:
            if queue_id in queue_status:
                status = queue_status[queue_id]
                response = {
                    "queue_id": queue_id,
                    "status": status.get('status', 'unknown'),
                    "position": status.get('position', 0)
                }
                if status.get('status') == 'completed':
                    response["result"] = status.get('result')
                return jsonify({"success": True, "status": response})
        
        conn = db_manager.get_connection('queue')
        row = conn.execute('''
            SELECT status, created_at, started_at, completed_at, error, result
            FROM queued_tasks WHERE queue_id = ?
        ''', (queue_id,)).fetchone()
        db_manager.return_connection('queue', conn)
        
        if row:
            response = {
                "queue_id": queue_id,
                "status": row['status'],
                "created_at": row['created_at'],
                "started_at": row['started_at'],
                "completed_at": row['completed_at'],
                "error": row['error']
            }
            if row['status'] == 'completed' and row['result']:
                try:
                    response["result"] = json.loads(row['result'])
                except:
                    pass
            return jsonify({"success": True, "status": response})
        else:
            return jsonify({"success": False, "error": "队列ID不存在"}), 404
    except Exception as e:
        logger.error(f"获取刷新状态失败: {str(e)}")
        return jsonify({"success": False, "error": "获取状态失败"}), 500

@app.route('/api/favorites', methods=['GET'])
def get_favorites_endpoint():
    try:
        user_id = get_user_id()
        favorites = get_favorites(user_id)
        return jsonify({
            "success": True,
            "data": {"favorites": favorites, "total_count": len(favorites)}
        })
    except Exception as e:
        logger.error(f"获取收藏列表失败: {str(e)}")
        return jsonify({"success": False, "error": "获取收藏列表失败"}), 500

@app.route('/api/favorites', methods=['POST'])
def add_favorite_endpoint():
    try:
        user_id = get_user_id()
        data = request.get_json()
        if not data:
            return jsonify({"success": False, "error": "无效数据"}), 400
        
        success = add_favorite(user_id, data)
        return jsonify({"success": success})
    except Exception as e:
        logger.error(f"添加收藏失败: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/favorites/<int:favorite_id>', methods=['DELETE'])
def remove_favorite_endpoint(favorite_id):
    try:
        user_id = get_user_id()
        success = remove_favorite(user_id, favorite_id)
        return jsonify({"success": success})
    except Exception as e:
        logger.error(f"移除收藏失败: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/feedback', methods=['POST'])
def submit_feedback():
    try:
        user_id = get_user_id()
        data = request.get_json()
        
        if not data or not data.get('content'):
            return jsonify({"success": False, "error": "反馈内容不能为空"}), 400
        
        content = sanitize_input(data.get('content', ''))
        if contains_sensitive_words(content):
            return jsonify({"success": False, "error": "反馈内容包含敏感词"}), 400
        
        conn = db_manager.get_connection('nh')
        conn.execute('''
            INSERT INTO feedback (user_id, type, content, rating, contact)
            VALUES (?, ?, ?, ?, ?)
        ''', (user_id, data.get('type', 'feedback'), content, data.get('rating'), data.get('contact', '')))
        conn.commit()
        db_manager.return_connection('nh', conn)
        
        # 保存到文本文件
        feedback_file = DATA_DIR / 'yj.txt'
        with open(feedback_file, 'a', encoding='utf-8') as f:
            f.write(f"[{datetime.now(timezone.utc).isoformat()}] {user_id}\n{content}\n{'-'*50}\n")
        
        audit_log('FEEDBACK', 'SUBMIT', 'SUCCESS', f'用户 {user_id} 提交反馈')
        return jsonify({"success": True})
    except Exception as e:
        logger.error(f"提交反馈失败: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/rating', methods=['POST'])
def submit_rating():
    try:
        user_id = get_user_id()
        data = request.get_json()
        
        rating = data.get('rating')
        if not rating or not isinstance(rating, int) or rating < 1 or rating > 5:
            return jsonify({"success": False, "error": "评分无效"}), 400
        
        conn = db_manager.get_connection('nh')
        conn.execute('''
            INSERT OR REPLACE INTO ratings (user_id, rating, comment)
            VALUES (?, ?, ?)
        ''', (user_id, rating, data.get('comment', '')[:200]))
        conn.commit()
        db_manager.return_connection('nh', conn)
        
        audit_log('RATING', 'SUBMIT', 'SUCCESS', f'用户 {user_id} 评分 {rating}星')
        return jsonify({"success": True})
    except Exception as e:
        logger.error(f"提交评分失败: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/status', methods=['GET'])
def get_status():
    return jsonify({
        "status": "running",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "version": "4.0.0",
        "cache": {"package_count": PhraseCache.get_count(), "max_packages": Config.MAX_PACKAGES},
        "queue": {"size": refresh_queue.qsize(), "max_size": Config.REFRESH_QUEUE_SIZE},
        "rate_limit": {
            "ip_current": rate_limiter.get_count(f"ip:{get_client_ip()}"),
            "user_current": rate_limiter.get_count(f"user:{get_user_id()}")
        }
    })

@app.route('/health')
def health_check():
    status = {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}
    
    try:
        conn = db_manager.get_connection('nh')
        conn.execute("SELECT 1")
        db_manager.return_connection('nh', conn)
        status["database"] = "ok"
    except Exception:
        status["database"] = "error"
        status["status"] = "degraded"
    
    return jsonify(status), 200 if status["status"] == "healthy" else 503

# ============ 错误处理器 ============
@app.errorhandler(404)
def not_found(error):
    return jsonify({"success": False, "error": "接口不存在"}), 404

@app.errorhandler(429)
def rate_limit_exceeded(error):
    return jsonify({"success": False, "error": "请求过于频繁"}), 429

@app.errorhandler(500)
def internal_error(error):
    logger.error(f"服务器内部错误: {str(error)}")
    return jsonify({"success": False, "error": "服务器内部错误"}), 500

# ============ SSL配置 ============
def get_ssl_context():
    if not Config.USE_SSL:
        return None
    
    cert_file = KEY_DIR / 'cert.pem'
    key_file = KEY_DIR / 'key.pem'
    
    if not cert_file.exists() or not key_file.exists():
        logger.warning("SSL证书不存在，生成自签名证书（仅用于测试）")
        private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        
        subject = issuer = x509.Name([
            x509.NameAttribute(NameOID.COUNTRY_NAME, "CN"),
            x509.NameAttribute(NameOID.STATE_OR_PROVINCE_NAME, "Beijing"),
            x509.NameAttribute(NameOID.LOCALITY_NAME, "Beijing"),
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Jinju App"),
            x509.NameAttribute(NameOID.COMMON_NAME, "localhost"),
        ])
        
        cert = (x509.CertificateBuilder()
                .subject_name(subject)
                .issuer_name(issuer)
                .public_key(private_key.public_key())
                .serial_number(x509.random_serial_number())
                .not_valid_before(datetime.now(timezone.utc))
                .not_valid_after(datetime.now(timezone.utc) + timedelta(days=365))
                .add_extension(x509.SubjectAlternativeName([
                    x509.DNSName("localhost"),
                    x509.IPAddress(ipaddress.ip_address(Config.HOST)),
                ]), critical=False)
                .sign(private_key, hashes.SHA256()))
        
        with open(key_file, 'wb') as f:
            f.write(private_key.private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.PKCS8,
                encryption_algorithm=serialization.NoEncryption()
            ))
        with open(cert_file, 'wb') as f:
            f.write(cert.public_bytes(serialization.Encoding.PEM))
        
        key_file.chmod(0o600)
        cert_file.chmod(0o644)
    
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert_file, key_file)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    return context

# ============ 预加载 ============
def preload_cache():
    """预加载金句到缓存"""
    def _preload():
        time.sleep(2)
        count = PhraseCache.get_count()
        if count < 5:
            logger.info(f"缓存包数量({count})较少，开始预加载...")
            needed = 5 - count
            for i in range(needed):
                result = fetch_phrases()
                if result.get('success'):
                    PhraseCache.add_package(result['data'])
                    logger.info(f"预加载成功，当前缓存: {PhraseCache.get_count()}")
                else:
                    logger.warning(f"预加载失败")
                if i < needed - 1:
                    time.sleep(2)
            logger.info("预加载完成")
    
    threading.Thread(target=_preload, daemon=True).start()

# ============ 优雅关闭 ============
server_instance = None
shutdown_event = threading.Event()

def graceful_shutdown(signum=None, frame=None):
    if shutdown_event.is_set():
        return
    shutdown_event.set()
    
    logger.info("收到关闭信号，开始优雅关闭...")
    audit_log('SYSTEM', 'SHUTDOWN', 'START', '开始优雅关闭', security=True)
    
    stop_queue_processor()
    shutdown_scheduler()
    db_manager.close_all()
    PortManager.remove_pid_file()
    
    if server_instance:
        try:
            server_instance.shutdown()
            time.sleep(1)
        except Exception as e:
            logger.error(f"关闭服务器异常: {str(e)}")
    
    logger.info("所有清理完成，退出进程")
    os._exit(0)

signal_module.signal(signal_module.SIGINT, graceful_shutdown)
signal_module.signal(signal_module.SIGTERM, graceful_shutdown)

# ============ 启动 ============
def main():
    try:
        if PortManager.is_port_in_use(Config.PORT, Config.HOST):
            old_pid = PortManager.find_process_using_port(Config.PORT)
            if old_pid:
                logger.info(f"发现占用进程 PID: {old_pid}")
                if not PortManager.kill_process(old_pid):
                    logger.error(f"无法终止进程 {old_pid}")
                    return False
            if PortManager.is_port_in_use(Config.PORT, Config.HOST):
                if not PortManager.release_port(Config.PORT, Config.HOST):
                    logger.error(f"无法释放端口 {Config.PORT}")
                    return False
        
        PortManager.write_pid_file()
        start_queue_processor()
        setup_scheduler()
        preload_cache()
        
        return True
    except Exception as e:
        logger.error(f"启动失败: {str(e)}")
        return False

if __name__ == "__main__":
    if not main():
        sys.exit(1)
    
    ssl_context = get_ssl_context()
    
    print("=" * 70)
    print(f"金句应用后端服务器 v4.0.0")
    print(f"监听地址: [{Config.HOST}]:{Config.PORT}")
    print(f"SSL启用: {'是' if Config.USE_SSL else '否'}")
    print(f"调试模式: {'启用' if Config.DEBUG else '禁用'}")
    print(f"队列大小: {Config.REFRESH_QUEUE_SIZE}")
    print(f"AI 提供商: Agnes AI")
    print("=" * 70)
    print(f"本地访问: http://127.0.0.1:{Config.PORT}")
    if ssl_context:
        print(f"安全访问: https://127.0.0.1:{Config.PORT}")
    print("按 Ctrl+C 优雅关闭服务器")
    
    try:
        from werkzeug.serving import WSGIRequestHandler, make_server
        
        server_instance = make_server(
            Config.HOST, Config.PORT, app,
            threaded=True,
            ssl_context=ssl_context,
            request_handler=WSGIRequestHandler
        )
        
        if hasattr(server_instance.socket, 'setsockopt'):
            try:
                server_instance.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
            except:
                pass
        
        server_instance.serve_forever()
    except KeyboardInterrupt:
        graceful_shutdown()
    except Exception as e:
        logger.error(f"服务器启动失败: {str(e)}")
        graceful_shutdown()