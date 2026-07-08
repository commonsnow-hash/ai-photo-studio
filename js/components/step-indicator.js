/**
 * AI Photo Studio - Step Indicator Component
 * 步骤指示器：显示工作流当前进度
 */

class StepIndicator {
  constructor(options = {}) {
    this.container = typeof options.container === 'string'
      ? document.querySelector(options.container)
      : options.container;

    if (!this.container) {
      console.error('StepIndicator: container not found');
      return;
    }

    this.steps = options.steps || [
      { key: 'culling', label: '选片' },
      { key: 'arena', label: '去重' },
      { key: 'retouch', label: '精修' },
      { key: 'color', label: '调色' },
      { key: 'done', label: '完成' }
    ];

    this.currentStep = options.currentStep || this.steps[0].key;
    this.completedSteps = options.completedSteps || [];
    this.onStepClick = options.onStepClick || null;

    this._render();
  }

  _render() {
    this.container.innerHTML = '';
    this.container.className = 'step-indicator';
    this.container.setAttribute('role', 'navigation');
    this.container.setAttribute('aria-label', '工作流步骤导航');
    this.container.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 12px 20px;
      background: var(--bg-elevated);
      border-bottom: 1px solid var(--border-default);
      position: sticky;
      top: 0;
      z-index: 30;
    `;

    this.steps.forEach((step, index) => {
      const stepEl = this._createStep(step, index);
      this.container.appendChild(stepEl);

      if (index < this.steps.length - 1) {
        const connector = document.createElement('div');
        connector.className = 'step-connector';
        const isCompleted = this.completedSteps.includes(step.key);
        connector.style.cssText = `
          width: 40px;
          height: 2px;
          background: ${isCompleted ? 'var(--brand-green, #27ae60)' : 'var(--border-default)'};
          border-radius: 1px;
          transition: background 0.3s ease;
        `;
        this.container.appendChild(connector);
      }
    });
  }

  _createStep(step, index) {
    const isCurrent = step.key === this.currentStep;
    const isCompleted = this.completedSteps.includes(step.key);

    const stepEl = document.createElement('button');
    stepEl.className = `step-item step-${step.key}`;
    stepEl.dataset.key = step.key;
    stepEl.setAttribute('type', 'button');
    stepEl.setAttribute('aria-label', `${step.label}${isCompleted ? '，已完成' : isCurrent ? '，当前步骤' : ''}`);
    if (isCurrent) {
      stepEl.setAttribute('aria-current', 'step');
    }
    stepEl.style.cssText = `
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: ${this.onStepClick ? 'pointer' : 'default'};
      padding: 4px 8px;
      border-radius: var(--radius-sm);
      transition: all 0.2s ease;
      background: transparent;
      border: none;
    `;

    const iconEl = document.createElement('div');
    iconEl.className = 'step-icon';
    iconEl.style.cssText = `
      width: 22px;
      height: 22px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 600;
      transition: all 0.3s ease;
    `;

    if (isCompleted) {
      iconEl.style.background = 'var(--brand-green, #27ae60)';
      iconEl.style.color = '#fff';
      iconEl.textContent = '✓';
    } else if (isCurrent) {
      iconEl.style.background = 'var(--brand-accent)';
      iconEl.style.color = '#fff';
      iconEl.textContent = String(index + 1);
      iconEl.style.boxShadow = '0 0 0 3px rgba(var(--brand-accent-rgb, 230, 126, 34), 0.2)';
    } else {
      iconEl.style.background = 'var(--bg-hover)';
      iconEl.style.color = 'var(--text-tertiary)';
      iconEl.textContent = String(index + 1);
    }

    const labelEl = document.createElement('span');
    labelEl.className = 'step-label';
    labelEl.style.cssText = `
      font-size: var(--text-xs);
      font-weight: ${isCurrent ? '600' : '400'};
      color: ${isCurrent ? 'var(--text-primary)' : isCompleted ? 'var(--brand-green, #27ae60)' : 'var(--text-tertiary)'};
      white-space: nowrap;
      transition: color 0.3s ease;
    `;
    labelEl.textContent = step.label;

    stepEl.appendChild(iconEl);
    stepEl.appendChild(labelEl);

    if (this.onStepClick) {
      stepEl.addEventListener('click', () => {
        this.onStepClick(step.key, index);
      });
    }

    return stepEl;
  }

  setCurrentStep(key) {
    this.currentStep = key;
    this._render();
  }

  markCompleted(key) {
    if (!this.completedSteps.includes(key)) {
      this.completedSteps.push(key);
    }
    this._render();
  }

  setSteps(steps) {
    this.steps = steps;
    this._render();
  }

  reset() {
    this.currentStep = this.steps[0].key;
    this.completedSteps = [];
    this._render();
  }

  destroy() {
    if (this.container) {
      this.container.innerHTML = '';
    }
  }
}

if (typeof window !== 'undefined') {
  window.StepIndicator = StepIndicator;
}
