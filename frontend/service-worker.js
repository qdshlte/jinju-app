// service-worker.js - PWA离线支持
const CACHE_NAME = 'jinju-v4';
const STATIC_CACHE = 'jinju-static-v4';
const DYNAMIC_CACHE = 'jinju-dynamic-v4';

const STATIC_FILES = [
    '/',
    '/index.html',
    '/style.css',
    '/script.js',
    '/manifest.json',
    '/assets/logo.png',
    '/assets/logo-16.png',
    '/assets/logo-32.png',
    '/assets/logo-180.png',
    '/assets/01.png'
];

const API_CACHE = '/api/phrases/daily';

// 安装
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then(cache => cache.addAll(STATIC_FILES))
            .then(() => self.skipWaiting())
    );
});

// 激活
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys.filter(key => key !== STATIC_CACHE && key !== DYNAMIC_CACHE)
                    .map(key => caches.delete(key))
            );
        }).then(() => self.clients.claim())
    );
});

// 请求拦截
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    
    // API请求 - 网络优先
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(
            fetch(event.request)
                .then(response => {
                    if (url.pathname === API_CACHE) {
                        return caches.open(DYNAMIC_CACHE)
                            .then(cache => {
                                cache.put(event.request, response.clone());
                                return response;
                            });
                    }
                    return response;
                })
                .catch(() => {
                    return caches.match(event.request)
                        .then(cached => cached || new Response(
                            JSON.stringify({ success: false, error: '离线模式' }),
                            { headers: { 'Content-Type': 'application/json' } }
                        ));
                })
        );
        return;
    }
    
    // 静态资源 - 缓存优先
    event.respondWith(
        caches.match(event.request)
            .then(cached => {
                if (cached) return cached;
                
                return fetch(event.request)
                    .then(response => {
                        if (response.ok && event.request.method === 'GET') {
                            return caches.open(DYNAMIC_CACHE)
                                .then(cache => {
                                    cache.put(event.request, response.clone());
                                    return response;
                                });
                        }
                        return response;
                    });
            })
            .catch(() => {
                // 如果请求的是HTML，返回离线页面
                if (event.request.headers.get('accept').includes('text/html')) {
                    return caches.match('/index.html');
                }
                return new Response('离线模式', { status: 503 });
            })
    );
});

// 消息处理
self.addEventListener('message', event => {
    if (event.data === 'skipWaiting') {
        self.skipWaiting();
    }
});