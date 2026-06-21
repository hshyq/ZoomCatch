(function() {
  let panel = null;
  let originalZoom = 1;
  let isRunning = false;
  let currentValue = 0.10;
  let intervalId = null;
  let customMaxValue = 3.00; // 用户通过确定按钮设置的最大值，默认 3.00
  let currentMode = 'normal';
  let modeDropdown = null;

  const MODES = {
    normal: {
      name: '普通模式',
      onStart(displayEl) {
        displayEl.classList.remove('blind-active');
      },
      onPause(displayEl) {
        displayEl.classList.remove('blind-active');
      },
      onApply(panel, zoomValue) {
        applyInverseScale(panel, zoomValue);
      },
      onRestore(panel, zoomValue) {
        applyInverseScale(panel, zoomValue);
      }
    },
    blind: {
      name: '散光模式',
      onStart(displayEl, immediate) {
        displayEl.classList.remove('blind-active');
        if (immediate) {
          // 循环中切换过来：直接模糊，无过渡
          displayEl.style.transition = 'none';
          displayEl.classList.add('blind-active');
          requestAnimationFrame(() => {
            displayEl.style.transition = '';
          });
        } else {
          // startLoop / resetLoop：先清晰再 0.5s 模糊
          void displayEl.offsetWidth;
          displayEl.classList.add('blind-active');
        }
      },
      onPause(displayEl) {
        // 立刻变清晰
        displayEl.style.transition = 'none';
        displayEl.classList.remove('blind-active');
        requestAnimationFrame(() => {
          displayEl.style.transition = '';
        });
      },
      onApply(panel, zoomValue) {
        applyInverseScale(panel, zoomValue);
      },
      onRestore(panel, zoomValue) {
        applyInverseScale(panel, zoomValue);
      }
    },
    followZoom: {
      name: '跟随缩放模式',
      onStart(displayEl) {
        displayEl.classList.remove('blind-active');
      },
      onPause(displayEl) {
        displayEl.classList.remove('blind-active');
      },
      onApply(panel, zoomValue) {
        // 不做反向缩放，并清除可能残留的反向缩放
        resetInverseScale(panel);
      },
      onRestore(panel, zoomValue) {
        // 不做反向缩放，并清除可能残留的反向缩放
        resetInverseScale(panel);
      }
    }
  };

  function applyInverseScale(panel, zoomValue) {
    const content = panel.querySelector(".zoom-catch-content");
    if (content) {
      const scale = 1 / zoomValue;
      content.style.transform = `scale(${scale})`;
      content.style.transformOrigin = "top right";
      content.style.left = 'auto';
      content.style.right = '10px';
      content.style.top = '60px';
      content.style.bottom = 'auto';
    }
  }

  function resetInverseScale(panel) {
    const content = panel.querySelector(".zoom-catch-content");
    if (content) {
      content.style.transform = '';
      content.style.transformOrigin = '';
      content.style.left = '';
      content.style.right = '';
      content.style.top = '';
      content.style.bottom = '';
    }
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "showPanel") {
      showPanel();
    }
  });

  function showPanel() {
    if (panel) hidePanel();
    originalZoom = parseFloat(document.body.style.zoom) || 1;
    currentValue = 0.10;
    currentMode = 'normal';
    createPanel();
    startLoop();
  }

  function createPanel() {
    panel = document.createElement("div");
    panel.className = "zoom-catch-panel";

    const overlay = document.createElement("div");
    overlay.className = "zoom-catch-overlay";
    overlay.addEventListener("click", hidePanel);

    const content = document.createElement("div");
    content.className = "zoom-catch-content";

    // ---- header ----
    const header = document.createElement("div");
    header.className = "zoom-catch-header";

    const settingsBtn = document.createElement("button");
    settingsBtn.className = "zoom-catch-settings-btn";
    settingsBtn.textContent = "设置";
    settingsBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleModeDropdown();
    });

    const closeBtn = document.createElement("span");
    closeBtn.className = "zoom-catch-close";
    closeBtn.innerHTML = "×";
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      hidePanel();
    });

    header.appendChild(settingsBtn);
    header.appendChild(closeBtn);

    // ---- mode dropdown ----
    modeDropdown = document.createElement("div");
    modeDropdown.className = "zoom-catch-dropdown";

    Object.entries(MODES).forEach(([id, mode]) => {
      const item = document.createElement("div");
      item.className = "zoom-catch-dropdown-item";
      item.textContent = mode.name + (currentMode === id ? ' ✓' : '');
      item.dataset.modeId = id;
      item.addEventListener("click", (e) => {
        e.stopPropagation();
        switchMode(id);
        hideDropdown();
      });
      modeDropdown.appendChild(item);
    });

    // ---- display ----
    const display = document.createElement("div");
    display.className = "zoom-catch-display";
    display.textContent = "0.10";

    // ---- input row ----
    const inputRow = document.createElement("div");
    inputRow.className = "zoom-catch-input-row";

    const inputLabel = document.createElement("span");
    inputLabel.className = "zoom-catch-input-label";
    inputLabel.textContent = "最大值：";

    const maxInput = document.createElement("input");
    maxInput.type = "number";
    maxInput.className = "zoom-catch-max-input";
    maxInput.min = "0.1";
    maxInput.max = "3";
    maxInput.step = "0.01";
    maxInput.placeholder = "0.1-3";
    maxInput.value = customMaxValue.toFixed(2);

    const confirmBtn = document.createElement("button");
    confirmBtn.className = "zoom-catch-btn confirm-btn";
    confirmBtn.textContent = "确定";

    inputRow.appendChild(inputLabel);
    inputRow.appendChild(maxInput);
    inputRow.appendChild(confirmBtn);

    // ---- buttons ----
    const buttons = document.createElement("div");
    buttons.className = "zoom-catch-buttons";

    const pauseBtn = document.createElement("button");
    pauseBtn.className = "zoom-catch-btn pause-btn";
    pauseBtn.textContent = "暂停";

    const reopenBtn = document.createElement("button");
    reopenBtn.className = "zoom-catch-btn reopen-btn";
    reopenBtn.textContent = "重开";

    const applyBtn = document.createElement("button");
    applyBtn.className = "zoom-catch-btn apply-btn";
    applyBtn.textContent = "应用";
    applyBtn.disabled = true;

    const restoreBtn = document.createElement("button");
    restoreBtn.className = "zoom-catch-btn restore-btn";
    restoreBtn.textContent = "恢复";

    buttons.appendChild(pauseBtn);
    buttons.appendChild(reopenBtn);
    buttons.appendChild(applyBtn);
    buttons.appendChild(restoreBtn);

    // ---- assemble ----
    content.appendChild(header);
    content.appendChild(modeDropdown);
    content.appendChild(display);
    content.appendChild(inputRow);
    content.appendChild(buttons);

    panel.appendChild(overlay);
    panel.appendChild(content);

    document.body.appendChild(panel);

    // ---- close dropdown when clicking content (but not dropdown) ----
    content.addEventListener("click", (e) => {
      if (!e.target.closest(".zoom-catch-dropdown") && e.target !== settingsBtn) {
        hideDropdown();
      }
    });

    // ---- button handlers ----
    pauseBtn.addEventListener("click", () => {
      pauseLoop();
    });

    reopenBtn.addEventListener("click", () => {
      resetLoop();
    });

    applyBtn.addEventListener("click", () => {
      applyZoom();
    });

    restoreBtn.addEventListener("click", () => {
      restoreZoom();
    });

    confirmBtn.addEventListener("click", () => {
      confirmInput(maxInput);
    });

    panel.pauseBtn = pauseBtn;
    panel.reopenBtn = reopenBtn;
    panel.applyBtn = applyBtn;
    panel.restoreBtn = restoreBtn;

    updateButtonStates();
  }

  // ==================== mode ====================

  function switchMode(modeId) {
    if (!MODES[modeId]) return;
    currentMode = modeId;
    if (isRunning) {
      const display = panel ? panel.querySelector(".zoom-catch-display") : null;
      if (display) MODES[currentMode].onStart(display, true);
    }
  }

  function toggleModeDropdown() {
    if (!modeDropdown) return;
    const isOpen = modeDropdown.classList.contains("visible");
    if (isOpen) {
      hideDropdown();
      return;
    }
    // 刷新勾选标记
    modeDropdown.querySelectorAll(".zoom-catch-dropdown-item").forEach(item => {
      item.textContent = MODES[item.dataset.modeId].name + (currentMode === item.dataset.modeId ? ' ✓' : '');
    });
    modeDropdown.classList.add("visible");
  }

  function hideDropdown() {
    if (modeDropdown) {
      modeDropdown.classList.remove("visible");
    }
  }

  // ==================== input ====================

  function confirmInput(maxInput) {
    const raw = parseFloat(maxInput.value);
    if (isNaN(raw) || raw <= 0.1 || raw > 3) {
      maxInput.value = customMaxValue.toFixed(2);
      return;
    }
    const fixed = Math.round(raw * 100) / 100;
    maxInput.value = fixed.toFixed(2);
    customMaxValue = fixed;
  }

  // ==================== button states ====================

  function updateButtonStates() {
    if (!panel) return;
    if (isRunning) {
      panel.pauseBtn.style.display = "";
      panel.reopenBtn.style.display = "none";
      panel.applyBtn.disabled = true;
      panel.restoreBtn.disabled = false;
    } else {
      panel.pauseBtn.style.display = "none";
      panel.reopenBtn.style.display = "";
      panel.applyBtn.disabled = false;
      panel.restoreBtn.disabled = false;
    }
  }

  // ==================== loop ====================

  function startLoop() {
    isRunning = true;
    currentValue = 0.10;
    updateDisplay();
    updateButtonStates();

    const display = panel.querySelector(".zoom-catch-display");
    if (display) MODES[currentMode].onStart(display, false);

    intervalId = setInterval(() => {
      currentValue = Math.round((currentValue + 0.01) * 100) / 100;
      if (currentValue > customMaxValue) {
        currentValue = 0.10;
      }
      updateDisplay();
    }, 10);
  }

  function pauseLoop() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    isRunning = false;

    const display = panel ? panel.querySelector(".zoom-catch-display") : null;
    if (display) MODES[currentMode].onPause(display);

    updateButtonStates();
  }

  function resetLoop() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    currentValue = 0.10;
    updateDisplay();
    startLoop();
  }

  function updateDisplay() {
    if (panel) {
      const display = panel.querySelector(".zoom-catch-display");
      if (display) {
        display.textContent = currentValue.toFixed(2);
      }
    }
  }

  // ==================== zoom ====================

  function applyZoom() {
    document.body.style.zoom = currentValue;
    if (panel) MODES[currentMode].onApply(panel, currentValue);
  }

  function restoreZoom() {
    document.body.style.zoom = originalZoom;
    if (panel) MODES[currentMode].onRestore(panel, originalZoom);
  }

  // ==================== cleanup ====================

  function hidePanel() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (panel) {
      panel.remove();
      panel = null;
    }
    modeDropdown = null;
    isRunning = false;
  }
})();
