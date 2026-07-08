/**
 * AI Photo Studio - Error Handler
 * 统一错误处理
 */

/**
 * 自定义工作流错误类
 */
class WorkflowError extends Error {
  constructor(type, details = {}) {
    const message = details.message || `${type} 错误`;
    super(message);
    this.name = 'WorkflowError';
    this.type = type;
    this.details = details;
    this.timestamp = Date.now();
  }

  toJSON() {
    return {
      name: this.name,
      type: this.type,
      message: this.message,
      details: this.details,
      timestamp: this.timestamp,
      stack: this.stack
    };
  }
}

/**
 * 错误类型枚举
 */
const ErrorTypes = {
  FILE_READ_ERROR: 'FILE_READ_ERROR',       // 文件读取失败
  FILE_TYPE_ERROR: 'FILE_TYPE_ERROR',       // 文件类型不支持
  MEMORY_ERROR: 'MEMORY_ERROR',             // 内存不足
  PROCESSING_ERROR: 'PROCESSING_ERROR',       // 处理失败
  NETWORK_ERROR: 'NETWORK_ERROR',           // 网络错误
  STORAGE_ERROR: 'STORAGE_ERROR',           // 存储错误
  VALIDATION_ERROR: 'VALIDATION_ERROR',     // 验证失败
  TIMEOUT_ERROR: 'TIMEOUT_ERROR',           // 超时错误
  UNKNOWN_ERROR: 'UNKNOWN_ERROR'            // 未知错误
};

/**
 * 错误处理器
 */
const ErrorHandler = {
  /**
   * 处理错误
   * @param {Error} err - 错误对象
   * @param {string} context - 上下文信息
   * @param {object} options - 选项
   */
  handle(err, context = '', options = {}) {
    const {
      showToast = true,
      reportToAnalytics = false,
      logToConsole = true
    } = options;

    // 规范化错误
    const error = err instanceof Error ? err : new Error(String(err));
    const workflowError = err instanceof WorkflowError ? err : new WorkflowError(ErrorTypes.UNKNOWN_ERROR, {
      message: error.message,
      originalError: error.name
    });

    // 输出到控制台
    if (logToConsole) {
      console.error(`[${context}]`, workflowError.toJSON());
    }

    // 报告到分析服务
    if (reportToAnalytics) {
      this.reportToAnalytics(workflowError, context);
    }

    // 显示用户提示
    if (showToast) {
      this.showUserFeedback(workflowError);
    }

    return workflowError;
  },

  /**
   * 显示用户反馈
   * @param {WorkflowError} error - 工作流错误
   */
  showUserFeedback(error) {
    const message = this.getErrorMessage(error);
    const type = this.getErrorType(error);

    // 使用全局 Feedback 系统（如果存在）
    if (window.Feedback) {
      Feedback.toast(message, { type, duration: 3000 });
    } else if (window.UI && window.UI.showToast) {
      window.UI.showToast(message, 'error');
    } else if (window.showToast) {
      window.showToast(message, 'error');
    } else {
      // 降级方案：使用 alert
      console.warn('Toast not available, error:', message);
    }
  },

  /**
   * 获取用户友好的错误消息
   * @param {WorkflowError} error - 工作流错误
   * @returns {string} 错误消息
   */
  getErrorMessage(error) {
    const messages = {
      [ErrorTypes.FILE_READ_ERROR]: '文件读取失败，请检查文件完整性',
      [ErrorTypes.FILE_TYPE_ERROR]: '不支持的文件类型',
      [ErrorTypes.MEMORY_ERROR]: '内存不足，请减少处理图片数量',
      [ErrorTypes.PROCESSING_ERROR]: '图片处理失败，请重试',
      [ErrorTypes.NETWORK_ERROR]: '网络错误，请检查网络连接',
      [ErrorTypes.STORAGE_ERROR]: '存储错误，请清理浏览器缓存',
      [ErrorTypes.VALIDATION_ERROR]: '数据验证失败',
      [ErrorTypes.TIMEOUT_ERROR]: '操作超时，请重试',
      [ErrorTypes.UNKNOWN_ERROR]: '发生未知错误，请重试'
    };

    return messages[error.type] || messages[ErrorTypes.UNKNOWN_ERROR];
  },

  /**
   * 获取错误类型（用于 UI 显示）
   * @param {WorkflowError} error - 工作流错误
   * @returns {string} 错误类型
   */
  getErrorType(error) {
    const typeMap = {
      [ErrorTypes.FILE_READ_ERROR]: 'warning',
      [ErrorTypes.FILE_TYPE_ERROR]: 'warning',
      [ErrorTypes.MEMORY_ERROR]: 'error',
      [ErrorTypes.PROCESSING_ERROR]: 'error',
      [ErrorTypes.NETWORK_ERROR]: 'error',
      [ErrorTypes.STORAGE_ERROR]: 'error',
      [ErrorTypes.VALIDATION_ERROR]: 'warning',
      [ErrorTypes.TIMEOUT_ERROR]: 'warning',
      [ErrorTypes.UNKNOWN_ERROR]: 'error'
    };

    return typeMap[error.type] || 'error';
  },

  /**
   * 报告到分析服务
   * @param {WorkflowError} error - 工作流错误
   * @param {string} context - 上下文信息
   */
  reportToAnalytics(error, context) {
    // 可以接入实际的分析服务
    const analyticsData = {
      errorType: error.type,
      errorMessage: error.message,
      context,
      timestamp: error.timestamp,
      userAgent: navigator.userAgent,
      url: window.location.href
    };

    // 示例：发送到控制台
    console.log('[Analytics]', analyticsData);

    // 示例：发送到服务器
    // fetch('/api/analytics', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(analyticsData)
    // });
  },

  /**
   * 创建错误
   * @param {string} type - 错误类型
   * @param {object} details - 错误详情
   * @returns {WorkflowError}
   */
  create(type, details = {}) {
    return new WorkflowError(type, details);
  },

  /**
   * 包装 Promise 错误
   * @param {Promise} promise - Promise 对象
   * @param {string} context - 上下文信息
   * @returns {Promise} 包装后的 Promise
   */
  wrapPromise(promise, context = '') {
    return promise.catch(err => {
      this.handle(err, context);
      throw err;
    });
  },

  /**
   * 包装异步函数错误
   * @param {Function} fn - 异步函数
   * @param {string} context - 上下文信息
   * @returns {Function} 包装后的函数
   */
  wrapAsync(fn, context = '') {
    return async (...args) => {
      try {
        return await fn(...args);
      } catch (err) {
        this.handle(err, context);
        throw err;
      }
    };
  }
};

// 导出到全局
window.WorkflowError = WorkflowError;
window.ErrorTypes = ErrorTypes;
window.ErrorHandler = ErrorHandler;
