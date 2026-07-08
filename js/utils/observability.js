// js/utils/observability.js
// 可观测性模块：Console + CustomEvent + LocalStorage 三层埋点
// 设计原则：
//   1. 失败安全（任何环境异常都不能阻塞业务）
//   2. 低开销（默认 < 1ms）
//   3. 可扩展（事件订阅者机制）

(function () {
  'use strict';

  const STORAGE_KEY = 'aip_studio_events';
  const MAX_EVENTS = 100; // 环形缓冲

  const subscribers = new Set();

  function safeWrite(events) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    } catch (e) {
      // 配额溢出时清理旧事件
      try {
        const trimmed = events.slice(-Math.floor(MAX_EVENTS / 2));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch (e2) {
        // 实在写不下就放弃
      }
    }
  }

  function safeRead() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  /**
   * 上报一个事件
   * @param {string} name - 事件名（如 'project.create'）
   * @param {object} data - 事件数据
   * @param {string} level - 级别：'info'|'warning'|'error'
   */
  function report(name, data, level = 'info') {
    const event = {
      name,
      data: data || {},
      level,
      timestamp: Date.now(),
      userAgent: navigator.userAgent ? navigator.userAgent.substring(0, 50) : '',
    };

    // 1. Console 输出（开发可见）
    const consoleFn = console[level] || console.log;
    consoleFn(`[Observability] ${name}`, data);

    // 2. CustomEvent（订阅者机制）
    try {
      window.dispatchEvent(new CustomEvent('observability:event', { detail: event }));
    } catch (e) {
      // 静默失败
    }

    // 3. LocalStorage 持久化（环形缓冲）
    try {
      const events = safeRead();
      events.push(event);
      const trimmed = events.length > MAX_EVENTS ? events.slice(-MAX_EVENTS) : events;
      safeWrite(trimmed);
    } catch (e) {
      // 静默失败
    }

    // 4. 通知订阅者
    subscribers.forEach(fn => {
      try { fn(event); } catch (e) { /* 订阅者错误不影响主流程 */ }
    });

    return event;
  }

  /**
   * 订阅事件
   */
  function subscribe(fn) {
    subscribers.add(fn);
    return () => subscribers.delete(fn);
  }

  /**
   * 读取历史事件
   */
  function getEvents(filterName) {
    const events = safeRead();
    if (!filterName) return events;
    return events.filter(e => e.name === filterName);
  }

  /**
   * 清空事件历史
   */
  function clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      // 静默失败
    }
  }

  /**
   * 业务计时（开始 → 结束自动 report）
   */
  function time(name, data) {
    const startTime = Date.now();
    return {
      end: (extraData) => {
        const duration = Date.now() - startTime;
        report(name + '.complete', {
          ...data,
          ...extraData,
          duration_ms: duration,
        });
      },
      fail: (err) => {
        const duration = Date.now() - startTime;
        report(name + '.failed', {
          ...data,
          error: err && err.message ? err.message : String(err),
          duration_ms: duration,
        }, 'error');
      },
    };
  }

  /**
   * 上报业务错误（封装 try/catch 模板）
   */
  function tryReport(name, fn) {
    const timer = time(name);
    try {
      const result = fn();
      timer.end({ ok: true });
      return result;
    } catch (e) {
      timer.fail(e);
      throw e;
    }
  }

  /**
   * 异步上报业务错误
   */
  async function tryReportAsync(name, fn) {
    const timer = time(name);
    try {
      const result = await fn();
      timer.end({ ok: true });
      return result;
    } catch (e) {
      timer.fail(e);
      throw e;
    }
  }

  const Observability = {
    report,
    subscribe,
    getEvents,
    clear,
    time,
    tryReport,
    tryReportAsync,
  };

  // 挂载到 window
  if (typeof window !== 'undefined') {
    window.Observability = Observability;
  }
})();