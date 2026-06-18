(function() {
  let panel = null;
  let originalZoom = 1;
  let isRunning = false;
  let currentValue = 0.10;
  let intervalId = null;
  let customMaxValue = 3.00; // 用户通过确定按钮设置的最大值，默认 3.00

  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "showPanel") {
      showPanel();
    }
  });

  function showPanel() {
    if (panel) hidePanel();
    originalZoom = parseFloat(document.body.style.zoom) || 1;
    currentValue = 0.10;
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

    const closeBtn = document.createElement("span");
    closeBtn.className = "zoom-catch-close";
    closeBtn.innerHTML = "×";
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      hidePanel();
    });

    const display = document.createElement("div");
    display.className = "zoom-catch-display";
    display.textContent = "0.10";

    // 输入框区域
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

    content.appendChild(closeBtn);
    content.appendChild(display);
    content.appendChild(inputRow);
    content.appendChild(buttons);

    panel.appendChild(overlay);
    panel.appendChild(content);

    document.body.appendChild(panel);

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

  function confirmInput(maxInput) {
    const raw = parseFloat(maxInput.value);
    // 校验：必须是 (0.1, 3]，保留2位小数
    if (isNaN(raw) || raw <= 0.1 || raw > 3) {
      maxInput.value = customMaxValue.toFixed(2);
      return;
    }
    // 补齐2位小数
    const fixed = Math.round(raw * 100) / 100;
    maxInput.value = fixed.toFixed(2);
    customMaxValue = fixed;
  }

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

  function startLoop() {
    isRunning = true;
    currentValue = 0.10;
    updateDisplay();
    updateButtonStates();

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

  function applyZoom() {
    document.body.style.zoom = currentValue;
    if (panel) {
        const content = panel.querySelector(".zoom-catch-content");
        if (content) {
            const scale = 1 / currentValue;
            content.style.transform = `scale(${scale})`;
            content.style.transformOrigin = "top right";
            content.style.left = 'auto';
            content.style.right = '10px';
            content.style.top = '60px';
            content.style.bottom = 'auto';
        }
    }
  }

  function restoreZoom() {
    document.body.style.zoom = originalZoom;
    if (panel) {
        const content = panel.querySelector(".zoom-catch-content");
        if (content) {
            const scale = 1 / originalZoom;
            content.style.transform = `scale(${scale})`;
            content.style.transformOrigin = "top right";
            content.style.left = 'auto';
            content.style.right = '10px';
            content.style.top = '60px';
            content.style.bottom = 'auto';
        }
    }
  }

  function hidePanel() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (panel) {
      panel.remove();
      panel = null;
    }
    isRunning = false;
  }
})();
