/* ==========================================================================
   Just Log In™ — Main Script
   - Zero frameworks, zero external dependencies, works via file://
   - Single state object (`appState`), `const`/`let` only, null-guarded DOM
   - Each gag lives in its own function for 1-line toggling
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  /* ========================================================================
     1. CENTRAL STATE OBJECT
     ======================================================================== */
  const appState = {
    currentStage: 1,
    startTimeMs: Date.now(),
    patience: 100,
    patienceFrozen: false,
    resettingRun: false,
    calmMode: false,
    konamiPretty: false,
    konamiIndex: 0,
    devMode: false,
    devDisableCursorLag: false,
    devDisableBtnDelay: false,
    ratingPopupShown: false,

    // Stage 1: Username
    username: "",
    lastScrambled: "",
    kbShift: false,

    // Stage 2: Password slot machine
    password: "",
    slotIndex: 0,
    slotSpinning: false,
    unlockedPasswordRule: 1,

    // Stage 3: Runaway submit button
    dodges: 0,

    // Stage 4: Captcha from Hell
    captchaAttempts: 0,
    captchaSelected: [],

    // Stage 5: Reverse age slider
    age: 5,
    sliderDragging: false,
    sliderStartX: 0,
    sliderStartAge: 5,

    // Fallback counters per stage (guarantees solvability)
    stageAttempts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },

    // Laggy cursor trail buffer & active timer handles
    cursorQueue: [],
    cursorPos: { x: -100, y: -100 },
    realCursorPos: { x: -100, y: -100 },
    titleIndex: 0,
    supportIndex: 0,
    timers: {
      ruleContradict: null,
      ruleResolve: null,
      slotSpin: null,
      loader: null,
      konami: null,
      glitchRestore: null,
      confettiRaf: null,
      cursorRaf: null,
      popupSpawn: null,
      popupInit1: null,
      popupInit2: null,
      idlePopup: null,
      ratingPopup: null
    }
  };

  /* ========================================================================
     2. CONSTANTS & DATA TABLES
     ======================================================================== */
  const SLOT_CHARS = [
    "A", "a", "B", "e", "C", "i", "D", "n", "E", "o", "K", "r", "M", "s", "N", "t",
    "P", "u", "R", "S", "T", "X", "Z",
    "0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
    "!", "@", "#", "$", "%", "&", "*", "?"
  ];
  const DODGE_LABELS = ["Submit", "Don't", "Maybe", "Stop it", "Please?", "Ok fine"];
  const KONAMI_SEQUENCE = [
    "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
    "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight",
    "b", "a"
  ];
  const TAB_TITLES = [
    "Just Log In™",
    "WHY ARE YOU STILL HERE",
    "(1) Unread Password",
    "Loading... (Actually No)",
    "Your Caps Lock Is Crying",
    "Please Stop Clicking"
  ];
  const CAPTCHA_TILES = [
    { id: "coffee", emoji: "☕", label: "Lukewarm Coffee" },
    { id: "chart", emoji: "📉", label: "Q4 Morale" },
    { id: "alarm", emoji: "⏰", label: "6:00 AM" },
    { id: "skull", emoji: "💀", label: "Code Review" },
    { id: "sock", emoji: "🧦", label: "Wet Sock" },
    { id: "printer", emoji: "🖨️", label: "PC Load Letter" },
    { id: "rain", emoji: "🌧️", label: "Commute" },
    { id: "trash", emoji: "🗑️", label: "Backlog" },
    { id: "melt", emoji: "🫠", label: "Everything Is Fine" }
  ];
  const CAPTCHA_PROMPTS = [
    "Click all tiles that feel like Monday",
    "Select every image containing mild regret",
    "Click anything to prove you are not a toaster"
  ];
  const SUPPORT_QUIPS = [
    "Have you tried turning your keyboard upside down?",
    "Our security team recommends forgetting your own name.",
    "Pro tip: Screaming at the slider will not change its physics.",
    "Error 418: I am a teapot, and you are stuck here.",
    "Press Alt+C if your eyes file a formal complaint."
  ];

  /* ========================================================================
     3. DOM HELPERS & SHARED UI NAVIGATION
     ======================================================================== */
  function getEl(id) {
    return document.getElementById(id);
  }

  function showMessage(text, isError) {
    const box = getEl("stage-message");
    if (!box) return;
    box.textContent = text;
    box.classList.remove("hidden");
    box.style.borderColor = isError ? "#ff00cc" : "#39ff14";
    box.style.color = isError ? "#ffff00" : "#39ff14";
  }

  function clearMessage() {
    const box = getEl("stage-message");
    if (!box) return;
    box.classList.add("hidden");
    box.textContent = "";
  }

  function updatePatienceUI() {
    const meter = getEl("frustration-meter");
    if (meter) {
      meter.textContent = `Patience Left: ${Math.max(0, Math.round(appState.patience))}%`;
    }
  }

  function clearAllPopups() {
    document
      .querySelectorAll(
        ".fake-ad, .page-wide-backdrop, .page-wide-ppu, .idle-pause-ppu, .rating-ppu, .fake-close-ppu, .terms-scroll-ppu, .cursor-battery-ppu, .spin-wheel-ppu, .ad-popup, .floating-ad, .floating-ppu, .ppu-window, .popup-overlay, #idle-pause-ppu, #rating-ppu, #terms-scroll-ppu, #spin-wheel-ppu"
      )
      .forEach((el) => el.remove());

    const adLayer = getEl("ad-layer") || getEl("popup-layer");
    if (adLayer) adLayer.innerHTML = "";

    const ratingModal = getEl("rating-modal");
    if (ratingModal) ratingModal.classList.add("hidden");

    appState.ratingPopupShown = false;
    if (Array.isArray(appState.activePopups)) appState.activePopups = [];
    if ("isModalOpen" in appState) appState.isModalOpen = false;

    if (appState.timers) {
      ["adPopup", "ratingPopup", "idlePopup", "sideAds"].forEach((key) => {
        if (appState.timers[key]) {
          clearTimeout(appState.timers[key]);
          clearInterval(appState.timers[key]);
          appState.timers[key] = null;
        }
      });
    }
  }

  function triggerZeroPatienceReset() {
    if (appState.resettingRun) return;
    appState.resettingRun = true;
    appState.patience = 0;
    updatePatienceUI();

    const overlay = getEl("patience-gameover-overlay");
    if (overlay) overlay.classList.remove("hidden");

    setTimeout(() => {
      if (overlay) overlay.classList.add("hidden");
      appState.patience = 100;
      appState.startTimeMs = Date.now();
      appState.ratingPopupShown = false;
      appState.resettingRun = false;
      updatePatienceUI();

      clearAllPopups();
      appState.username = "";
      appState.kbShift = false;
      const userEl = getEl("username-input");
      if (userEl) userEl.value = "";

      appState.password = "";
      appState.unlockedPasswordRule = 1;
      appState.dodges = 0;
      clearStage3Decoys();
      clearHumanLabTimer();
      clearStage4Timers();
      stopAgeSliderLoop();

      goToStage(1);
      if (typeof spawnAdPopup === "function") {
        spawnAdPopup();
        spawnAdPopup();
      }
    }, 1800);
  }

  function dropPatience(amount) {
    if (appState.resettingRun) return;
    appState.patience = Math.max(0, appState.patience - amount);
    updatePatienceUI();
    if (appState.patience <= 0) {
      triggerZeroPatienceReset();
    }
  }

  function initPatienceTimer() {
    setInterval(() => {
      if (appState.calmMode || appState.patienceFrozen || appState.resettingRun) return;
      if (appState.currentStage === 6) return;
      // 100% over 600  seconds (10 minutes) = 0.4167% per second (0.1042% per 250ms)
      dropPatience(100 / 600 / 4);
    }, 250);
  }

  // Updates the intentionally misleading progress bar per stage
  function updateProgressBar(stageNum) {
    const indicator = getEl("stage-indicator");
    const percent = getEl("progress-percent");
    const fill = getEl("progress-fill");
    const lyingLabels = {
      1: { text: "STAGE 1 OF 6 (OR 19)", pct: "-12% Complete", width: "16%" },
      2: { text: "STAGE 2 OF 6 (DEPENDS)", pct: "41% Almost", width: "41%" },
      3: { text: "STAGE 3 OF 6 (GOOD LUCK)", pct: "19% Regressing", width: "22%" },
      4: { text: "STAGE 4 OF 6 (ALMOST MAYBE)", pct: "88% Probably", width: "84%" },
      5: { text: "STAGE 5 OF 6 (ONE LAST THING)", pct: "99.4% Legal Check", width: "95%" },
      6: { text: "STAGE 6 OF 6 (SURVIVOR)", pct: "100% Free At Last", width: "100%" }
    };
    const info = lyingLabels[stageNum] || lyingLabels[1];
    if (indicator) indicator.textContent = info.text;
    if (percent) percent.textContent = info.pct;
    if (fill) fill.style.width = info.width;
  }

  // Switches cleanly between Stage 1..6
  function goToStage(stageNum) {
    appState.currentStage = stageNum;
    clearMessage();
    for (let i = 1; i <= 6; i += 1) {
      const panel = getEl(`stage-${i}`);
      if (!panel) continue;
      if (i === stageNum) {
        panel.classList.remove("hidden");
        panel.classList.add("active-stage");
      } else {
        panel.classList.add("hidden");
        panel.classList.remove("active-stage");
      }
    }
    updateProgressBar(stageNum);

    if (stageNum === 2) onEnterStage2();
    if (stageNum === 3) onEnterStage3();
    if (stageNum === 4) onEnterStage4();
    if (stageNum === 5) onEnterStage5();
    if (stageNum === 6) onEnterStage6();

    const cheatWrap = getEl("kb-cheat-drawer-wrap");
    if (cheatWrap) {
      cheatWrap.classList.toggle("hidden", stageNum !== 1);
      if (stageNum !== 1) {
        cheatWrap.classList.remove("open");
        const cheatTab = getEl("kb-cheat-tab");
        const cheatDrawer = getEl("kb-cheat-drawer");
        if (cheatTab) cheatTab.setAttribute("aria-expanded", "false");
        if (cheatDrawer) cheatDrawer.setAttribute("aria-hidden", "true");
      }
    }

    ensureStageSidePopups();
  }

  /* ========================================================================
     4. STAGE 1: USERNAME SCRAMBLER + MOUSE-ONLY SHUFFLED KEYBOARD
     ======================================================================== */
  // Gag: Reverses text and shifts letters by +3 visually while preserving real value
  function scrambleUsername(raw) {
    const shifted = raw.split("").map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) {
        return String.fromCharCode(((code - 65 + 3) % 26) + 65);
      }
      if (code >= 97 && code <= 122) {
        return String.fromCharCode(((code - 97 + 3) % 26) + 97);
      }
      if (code >= 48 && code <= 57) {
        return String.fromCharCode(((code - 48 + 3) % 10) + 48);
      }
      return ch;
    });
    return shifted.reverse().join("");
  }

  function getUsernameRules(username) {
    return [
      {
        text: "Must be at least 6 characters long.",
        pass: username.length >= 6
      },
      {
        text: "Must contain at least 1 uppercase letter (A–Z).",
        pass: /[A-Z]/.test(username)
      },
      {
        text: "Must contain at least 1 number (0–9).",
        pass: /[0-9]/.test(username)
      },
      {
        text: "Must contain at least 1 special character (e.g., !@#$%^&*_-).",
        pass: /[^A-Za-z0-9\s]/.test(username)
      }
    ];
  }

  function renderUsernameRules() {
    const list = getEl("username-rules-list");
    const nextBtn = getEl("stage-1-next-btn");
    const rules = getUsernameRules(appState.username);

    if (list) {
      list.innerHTML = "";
      rules.forEach((rule) => {
        const li = document.createElement("li");
        li.textContent = `${rule.pass ? "✅" : "❌"} ${rule.text}`;
        li.className = rule.pass ? "rule-pass" : "rule-fail";
        list.appendChild(li);
      });
    }

    if (nextBtn) {
      nextBtn.disabled = !rules.every((rule) => rule.pass);
    }
  }

  function syncUsernameDisplay() {
    const input = getEl("username-input");
    if (input) {
      const scrambled = scrambleUsername(appState.username);
      appState.lastScrambled = scrambled;
      input.value = scrambled;
    }
    renderUsernameRules();
  }

  function renderKbCheatDrawer() {
    const grid = getEl("kb-cheat-grid");
    const container = getEl("mouse-kb-keys");
    if (!grid || !container) return;

    grid.innerHTML = "";
    container.querySelectorAll(".kb-key").forEach((btn) => {
      const displayed = btn.textContent || "";
      const base = btn.dataset.baseChar || displayed;
      const isAlpha = /^[a-z]$/i.test(base);
      const output = isAlpha
        ? `${scrambleUsername(base.toLowerCase())} / ${scrambleUsername(base.toUpperCase())}`
        : scrambleUsername(base);

      const item = document.createElement("div");
      item.className = "kb-cheat-item";
      item.textContent = `${displayed} → ${output}`;
      grid.appendChild(item);
    });
  }

  function updateMouseKeyboardLabels() {
    const container = getEl("mouse-kb-keys");
    if (!container) return;
    container.querySelectorAll(".kb-key").forEach((btn) => {
      const base = btn.dataset.baseChar || btn.textContent;
      if (/^[a-z]$/i.test(base)) {
        btn.textContent = appState.kbShift ? base.toUpperCase() : base.toLowerCase();
      }
    });
    renderKbCheatDrawer();
  }

  function buildMouseKeyboard() {
    const container = getEl("mouse-kb-keys");
    if (!container) return;
    const chars = "qwertyuiopasdfghjklzxcvbnm1234567890!@#$%^&*_-".split("");
    // Deterministic chaotic shuffle so it looks terrible every reset
    const shuffled = chars.slice().sort(() => Math.random() - 0.5);
    container.innerHTML = "";
    shuffled.forEach((ch) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kb-key";
      btn.dataset.baseChar = ch;
      const isAlpha = /^[a-z]$/i.test(ch);
      btn.textContent = isAlpha && appState.kbShift ? ch.toUpperCase() : ch;
      btn.addEventListener("click", () => {
        const charToAdd = isAlpha ? (appState.kbShift ? ch.toUpperCase() : ch.toLowerCase()) : ch;
        appState.username += charToAdd;
        syncUsernameDisplay();
      });
      container.appendChild(btn);
    });
    renderKbCheatDrawer();
  }

  function initStage1() {
    const input = getEl("username-input");
    const nextBtn = getEl("stage-1-next-btn");
    const toggleKbBtn = getEl("toggle-mouse-kb-btn");
    const kbBox = getEl("mouse-keyboard");
    const shiftBtn = getEl("kb-shift-btn");
    const backspaceBtn = getEl("kb-backspace-btn");
    const cheatWrap = getEl("kb-cheat-drawer-wrap");
    const cheatTab = getEl("kb-cheat-tab");
    const cheatDrawer = getEl("kb-cheat-drawer");

    if (cheatTab && cheatWrap) {
      cheatTab.addEventListener("click", () => {
        const isOpen = cheatWrap.classList.toggle("open");
        cheatTab.setAttribute("aria-expanded", String(isOpen));
        if (cheatDrawer) cheatDrawer.setAttribute("aria-hidden", String(!isOpen));
      });
    }

    buildMouseKeyboard();
    renderUsernameRules();

    if (input) {
      input.addEventListener("input", (event) => {
        const newVal = input.value;
        const prevLen = appState.lastScrambled.length;

        if (event.inputType === "deleteContentBackward" || newVal.length < prevLen) {
          const removeCount = Math.max(1, prevLen - newVal.length);
          appState.username = appState.username.slice(0, Math.max(0, appState.username.length - removeCount));
        } else if (event.inputType === "insertText" && typeof event.data === "string") {
          appState.username += event.data;
        } else if (newVal.length > prevLen && prevLen === 0) {
          appState.username = newVal;
        } else if (typeof event.data === "string" && event.data.length > 0) {
          appState.username += event.data;
        } else {
          appState.username = newVal;
        }
        syncUsernameDisplay();
      });
    }

    if (toggleKbBtn && kbBox) {
      toggleKbBtn.addEventListener("click", () => {
        kbBox.classList.toggle("hidden");
      });
    }

    if (shiftBtn) {
      shiftBtn.addEventListener("click", () => {
        appState.kbShift = !appState.kbShift;
        shiftBtn.classList.toggle("active", appState.kbShift);
        shiftBtn.setAttribute("aria-pressed", String(appState.kbShift));
        updateMouseKeyboardLabels();
      });
    }

    if (backspaceBtn) {
      backspaceBtn.addEventListener("click", () => {
        appState.username = appState.username.slice(0, -1);
        syncUsernameDisplay();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        const rules = getUsernameRules(appState.username);
        if (rules.every((rule) => rule.pass)) {
          goToStage(2);
          return;
        }
        renderUsernameRules();
        dropPatience(5);
        showMessage("All 4 username requirements must pass before locking in!", true);
      });
    }
  }

  /* ========================================================================
     5. STAGE 2: PASSWORD SLOT MACHINE + PROGRESSIVE RULE CHAIN
     ======================================================================== */
  function renderSlotDisplay() {
    const prevEl = getEl("slot-prev");
    const currEl = getEl("slot-current");
    const nextEl = getEl("slot-next");
    const len = SLOT_CHARS.length;
    const prevIdx = (appState.slotIndex - 1 + len) % len;
    const nextIdx = (appState.slotIndex + 1) % len;
    if (prevEl) prevEl.textContent = SLOT_CHARS[prevIdx];
    if (currEl) currEl.textContent = SLOT_CHARS[appState.slotIndex];
    if (nextEl) nextEl.textContent = SLOT_CHARS[nextIdx];
  }

  function sumDigits(str) {
    const digits = str.match(/[0-9]/g);
    if (!digits) return 0;
    return digits.reduce((acc, d) => acc + Number(d), 0);
  }

  function getPasswordRules(pw) {
    const digitSum = sumDigits(pw);
    return [
      {
        text: "Rule 1: Your password must be at least 6 characters long.",
        pass: pw.length >= 6
      },
      {
        text: "Rule 2: Your password must include at least 1 uppercase letter AND 1 number.",
        pass: /[A-Z]/.test(pw) && /[0-9]/.test(pw)
      },
      {
        text: "Rule 3: Your password must include at least 1 special symbol (! @ # $ % & * ?) to appease the security gods.",
        pass: /[!@#$%&*?]/.test(pw)
      },
      {
        text: "Rule 4: The digits in your password must add up to at least 10 (e.g., 7 + 3 = 10).",
        badge: `Current sum: ${digitSum}/10`,
        pass: digitSum === 10
      },
      {
        text: "Rule 5: Your password must contain the letter M or A (in honor of MNNIT / Avishkar 2026).",
        pass: /[MAma]/.test(pw)
      },
      {
        text: "Rule 6: Your password must not end with a number (ending with a digit is 'too predictable').",
        pass: pw.length > 0 && !/[0-9]$/.test(pw)
      }
    ];
  }

  function renderPasswordRules() {
    const list = getEl("password-rules-list");
    const nextBtn = getEl("stage-2-next-btn");
    const rules = getPasswordRules(appState.password);

    const prevUnlocked = appState.unlockedPasswordRule;
    while (appState.unlockedPasswordRule < rules.length && rules[appState.unlockedPasswordRule - 1].pass) {
      appState.unlockedPasswordRule += 1;
    }

    if (list) {
      list.innerHTML = "";
      rules.slice(0, appState.unlockedPasswordRule).forEach((rule, idx) => {
        const li = document.createElement("li");
        li.className = `${rule.pass ? "rule-pass" : "rule-fail"}${idx >= prevUnlocked ? " rule-reveal" : ""}`;
        li.textContent = `${rule.pass ? "✅" : "❌"} ${rule.text}`;
        if (rule.badge) {
          const badge = document.createElement("span");
          badge.className = "rule-sum-badge";
          badge.textContent = rule.badge;
          li.appendChild(badge);
        }
        list.appendChild(li);
      });
    }

    if (nextBtn) {
      const allSixPass = appState.unlockedPasswordRule === rules.length && rules.every((rule) => rule.pass);
      nextBtn.disabled = !allSixPass;
    }
  }

  function syncPasswordField() {
    const field = getEl("password-readonly");
    if (field) field.value = appState.password;
    renderPasswordRules();
  }

  function onEnterStage2() {
    clearTimeout(appState.timers.ruleContradict);
    clearTimeout(appState.timers.ruleResolve);
    appState.unlockedPasswordRule = 1;
    renderSlotDisplay();
    syncPasswordField();
  }

  // Gag: spinning slot reel for character entry
  function spinSlotReel() {
    if (appState.slotSpinning) return;
    appState.slotSpinning = true;
    let steps = appState.calmMode ? 1 : 9;
    clearInterval(appState.timers.slotSpin);
    appState.timers.slotSpin = setInterval(() => {
      appState.slotIndex = Math.floor(Math.random() * SLOT_CHARS.length);
      renderSlotDisplay();
      steps -= 1;
      if (steps <= 0) {
        clearInterval(appState.timers.slotSpin);
        appState.slotSpinning = false;
      }
    }, 45);
  }

  function nudgeSlotReel(delta) {
    if (appState.slotSpinning) return;
    const len = SLOT_CHARS.length;
    appState.slotIndex = (appState.slotIndex + delta + len) % len;
    renderSlotDisplay();
  }

  function initStage2() {
    const pwField = getEl("password-readonly");
    const backspaceBtn = getEl("password-backspace-btn");
    const clearBtn = getEl("password-clear-btn");
    const nudgePrevBtn = getEl("nudge-prev-btn");
    const spinBtn = getEl("spin-slot-btn");
    const nudgeNextBtn = getEl("nudge-next-btn");
    const addBtn = getEl("add-char-btn");
    const nextBtn = getEl("stage-2-next-btn");

    if (pwField) {
      pwField.addEventListener("keydown", (event) => {
        event.preventDefault();
        showMessage("Nice try. Direct typing was banned in 2026. Spin the slot machine!", true);
      });
    }

    if (backspaceBtn) {
      backspaceBtn.addEventListener("click", () => {
        appState.password = appState.password.slice(0, -1);
        syncPasswordField();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        appState.password = "";
        syncPasswordField();
      });
    }

    if (nudgePrevBtn) {
      nudgePrevBtn.addEventListener("click", () => nudgeSlotReel(-1));
    }

    if (spinBtn) {
      spinBtn.addEventListener("click", spinSlotReel);
    }

    if (nudgeNextBtn) {
      nudgeNextBtn.addEventListener("click", () => nudgeSlotReel(1));
    }

    if (addBtn) {
      addBtn.addEventListener("click", () => {
        appState.password += SLOT_CHARS[appState.slotIndex];
        syncPasswordField();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        const rules = getPasswordRules(appState.password);
        const allSixPass = appState.unlockedPasswordRule === rules.length && rules.every((rule) => rule.pass);
        if (allSixPass) {
          goToStage(3);
          return;
        }
        renderPasswordRules();
        dropPatience(5);
        showMessage("All 6 security rules must pass simultaneously before continuing!", true);
      });
    }
  }

  /* ========================================================================
     6. STAGE 3: RUNAWAY SUBMIT BUTTON (5 DODGES THEN CATCHABLE)
     ======================================================================== */
  const DECOY_LABELS = ["SUBMTI", "CONFIRM", "CONTINUE", "LOG IN NOW", "SUBMIT?"];
  const DECOY_ROASTS = [
    "Wrong one, that's a hologram",
    "Decoy clicked! Patience -2%",
    "Nice aim, wrong button",
    "That button was purely decorative",
    "404: Real Submit not found there"
  ];
  const DODGE_TAUNTS = [
    "Too slow!",
    "Missed me!",
    "Nice laggy cursor bro",
    "Almost had it!",
    "Okay, okay, I'm out of breath..."
  ];

  let stage3ConfirmStep = 0;
  let termsAgreed = false;
  let humanLabIntervalId = null;
  let activeDecoys = [];
  let realMousePos = { x: -9999, y: -9999 };

  document.addEventListener(
    "mousemove",
    (e) => {
      realMousePos.x = e.clientX;
      realMousePos.y = e.clientY;
    },
    { passive: true }
  );

  function rectsOverlap(a, b, buffer = 0) {
    return (
      a.left - buffer < b.right &&
      a.right + buffer > b.left &&
      a.top - buffer < b.bottom &&
      a.bottom + buffer > b.top
    );
  }

  function makeBox(cx, cy, w, h) {
    return {
      left: cx - w / 2,
      right: cx + w / 2,
      top: cy - h / 2,
      bottom: cy + h / 2
    };
  }

  function setStage3Taunt(text, isRoast = false) {
    const tauntEl = getEl("runaway-taunt");
    if (!tauntEl) return;
    tauntEl.textContent = text;
    tauntEl.classList.toggle("roast", isRoast);
  }

  function clearStage3Decoys() {
    const arena = getEl("runaway-arena");
    if (arena) {
      arena.querySelectorAll(".decoy-btn").forEach((el) => el.remove());
    }
    activeDecoys = [];
  }

  function clearHumanLabTimer() {
    if (humanLabIntervalId) {
      clearInterval(humanLabIntervalId);
      humanLabIntervalId = null;
    }
    const timerEl = getEl("human-lab-timer");
    if (timerEl) timerEl.classList.add("hidden");
  }

  function updateTermsUI() {
    const agreeBtn = getEl("terms-agree-btn");
    const declineBtn = getEl("terms-decline-btn");
    if (agreeBtn) {
      agreeBtn.classList.toggle("selected", termsAgreed);
      agreeBtn.setAttribute("aria-pressed", String(termsAgreed));
    }
    if (declineBtn) {
      declineBtn.classList.remove("selected");
      declineBtn.setAttribute("aria-pressed", "false");
    }
  }

  function spawnDecoyButton(x, y, dodgeNumber) {
    const arena = getEl("runaway-arena");
    if (!arena) return;

    const decoy = document.createElement("button");
    decoy.type = "button";
    const shadeIdx = ((dodgeNumber - 1) % 3) + 1;
    decoy.className = `chaos-btn decoy-btn decoy-shade-${shadeIdx} font-impact`;
    decoy.textContent = DECOY_LABELS[(dodgeNumber - 1) % DECOY_LABELS.length];

    // Measure decoy dimensions off-screen inside arena
    decoy.style.visibility = "hidden";
    decoy.style.left = `${Math.round(x)}px`;
    decoy.style.top = `${Math.round(y)}px`;
    arena.appendChild(decoy);

    const decoyW = decoy.offsetWidth || 108;
    const decoyH = decoy.offsetHeight || 42;
    const arenaW = arena.clientWidth;
    const arenaH = arena.clientHeight;
    const minX = decoyW / 2 + 10;
    const maxX = Math.max(minX + 4, arenaW - decoyW / 2 - 10);
    const minY = decoyH / 2 + 10;
    const maxY = Math.max(minY + 4, arenaH - decoyH / 2 - 10);

    const overlapsAnyDecoy = (cx, cy) => {
      const box = makeBox(cx, cy, decoyW, decoyH);
      return activeDecoys.some((d) => rectsOverlap(box, makeBox(d.x, d.y, d.w, d.h), 10));
    };

    let placeX = Math.min(maxX, Math.max(minX, x));
    let placeY = Math.min(maxY, Math.max(minY, y));
    let placed = !overlapsAnyDecoy(placeX, placeY);

    while (!placed) {
      for (let attempt = 0; attempt < 24; attempt += 1) {
        const candX = minX + Math.random() * (maxX - minX);
        const candY = minY + Math.random() * (maxY - minY);
        if (!overlapsAnyDecoy(candX, candY)) {
          placeX = candX;
          placeY = candY;
          placed = true;
          break;
        }
      }
      if (!placed) {
        const oldest = activeDecoys.shift();
        if (oldest && oldest.el) {
          oldest.el.remove();
        } else {
          break;
        }
      }
    }

    decoy.style.left = `${Math.round(placeX)}px`;
    decoy.style.top = `${Math.round(placeY)}px`;
    decoy.style.visibility = "";

    const decoyRecord = { el: decoy, x: placeX, y: placeY, w: decoyW, h: decoyH };
    activeDecoys.push(decoyRecord);

    decoy.addEventListener("click", () => {
      const roast = DECOY_ROASTS[Math.floor(Math.random() * DECOY_ROASTS.length)];
      setStage3Taunt(roast, true);
      dropPatience(2);
      const idx = activeDecoys.indexOf(decoyRecord);
      if (idx !== -1) activeDecoys.splice(idx, 1);
      decoy.remove();
    });
  }

  function updateRunawayUI() {
    const btn = getEl("runaway-submit-btn");
    const counter = getEl("dodge-counter");
    const remaining = Math.max(0, 5 - appState.dodges);
    if (counter) counter.textContent = String(remaining);
    if (!btn) return;

    btn.classList.remove("shrunk", "exhausted", "catchable");

    if (appState.calmMode) {
      btn.classList.add("catchable");
      btn.textContent =
        stage3ConfirmStep === 1
          ? "ARE YOU SURE?"
          : stage3ConfirmStep === 2
            ? "REALLY SURE?"
            : "Submit";
      return;
    }

    if (appState.dodges >= 5) {
      btn.classList.add("catchable", "exhausted");
      if (stage3ConfirmStep === 0) {
        btn.textContent = "*wheeze* okay fine, you win";
      } else if (stage3ConfirmStep === 1) {
        btn.textContent = "ARE YOU SURE?";
      } else {
        btn.textContent = "REALLY SURE?";
      }
      return;
    }

    if (appState.dodges === 3 || appState.dodges === 4) {
      btn.classList.add("shrunk");
    }

    const labelIdx = Math.min(appState.dodges, DODGE_LABELS.length - 1);
    btn.textContent = DODGE_LABELS[labelIdx];
  }

  // Gag: button leaps away inside the arena up to 5 times, leaving decoys behind
  function dodgeSubmitButton() {
    if (appState.calmMode || appState.dodges >= 5) return;
    const arena = getEl("runaway-arena");
    const btn = getEl("runaway-submit-btn");
    if (!arena || !btn) return;

    const arenaW = arena.clientWidth;
    const arenaH = arena.clientHeight;
    const curX = parseFloat(btn.style.left) || arenaW / 2;
    const curY = parseFloat(btn.style.top) || arenaH / 2;

    appState.dodges += 1;
    dropPatience(5);

    spawnDecoyButton(curX, curY, appState.dodges);

    const btnW = btn.offsetWidth || 100;
    const btnH = btn.offsetHeight || 44;
    const minX = btnW / 2 + 16;
    const maxX = Math.max(minX + 10, arenaW - btnW / 2 - 16);
    const minY = btnH / 2 + 14;
    const maxY = Math.max(minY + 10, arenaH - btnH / 2 - 14);

    const arenaRect = arena.getBoundingClientRect();
    const cursorRelX = appState.cursorPos.x - arenaRect.left;
    const cursorRelY = appState.cursorPos.y - arenaRect.top;
    const realRelX = realMousePos.x - arenaRect.left;
    const realRelY = realMousePos.y - arenaRect.top;

    const isValidSpot = (candX, candY) => {
      if (Math.hypot(candX - curX, candY - curY) < 70) return false;
      if (Math.hypot(candX - cursorRelX, candY - cursorRelY) < 75) return false;
      if (realMousePos.x > -9000 && Math.hypot(candX - realRelX, candY - realRelY) < 75) return false;
      const candBox = makeBox(candX, candY, btnW, btnH);
      return !activeDecoys.some((d) => rectsOverlap(candBox, makeBox(d.x, d.y, d.w, d.h), 8));
    };

    let nextX = minX + Math.random() * (maxX - minX);
    let nextY = minY + Math.random() * (maxY - minY);
    let found = false;

    while (!found) {
      for (let attempt = 0; attempt < 30; attempt += 1) {
        const candX = minX + Math.random() * (maxX - minX);
        const candY = minY + Math.random() * (maxY - minY);
        if (isValidSpot(candX, candY)) {
          nextX = candX;
          nextY = candY;
          found = true;
          break;
        }
      }
      if (!found) {
        if (activeDecoys.length > 0) {
          const oldest = activeDecoys.shift();
          if (oldest && oldest.el) oldest.el.remove();
        } else {
          break;
        }
      }
    }

    btn.style.left = `${Math.round(nextX)}px`;
    btn.style.top = `${Math.round(nextY)}px`;

    const tauntIdx = Math.min(appState.dodges - 1, DODGE_TAUNTS.length - 1);
    setStage3Taunt(DODGE_TAUNTS[tauntIdx], false);
    updateRunawayUI();
  }

  function onEnterStage3() {
    appState.dodges = 0;
    stage3ConfirmStep = 0;
    termsAgreed = false;
    clearStage3Decoys();
    clearHumanLabTimer();

    const labCheckbox = getEl("human-lab-checkbox");
    const labMsg = getEl("human-lab-msg");
    const termsMsg = getEl("terms-trap-msg");
    if (labCheckbox) labCheckbox.checked = false;
    if (labMsg) {
      labMsg.textContent = "";
      labMsg.classList.add("hidden");
    }
    if (termsMsg) {
      termsMsg.textContent = "";
      termsMsg.classList.add("hidden");
    }
    updateTermsUI();
    setStage3Taunt("Catch the Submit button if you can!", false);

    const sumUser = getEl("summary-user");
    const sumPass = getEl("summary-pass");
    const btn = getEl("runaway-submit-btn");
    if (sumUser) sumUser.textContent = `${scrambleUsername(appState.username)} (definitely ${appState.username})`;
    if (sumPass) sumPass.textContent = "•".repeat(Math.max(4, appState.password.length));
    if (btn) {
      btn.style.left = "50%";
      btn.style.top = "50%";
    }
    updateRunawayUI();
  }

  function initStage3() {
    const btn = getEl("runaway-submit-btn");
    const labCheckbox = getEl("human-lab-checkbox");
    const labTimerEl = getEl("human-lab-timer");
    const labMsgEl = getEl("human-lab-msg");
    const agreeBtn = getEl("terms-agree-btn");
    const declineBtn = getEl("terms-decline-btn");
    const termsMsgEl = getEl("terms-trap-msg");

    if (labCheckbox) {
      labCheckbox.addEventListener("change", () => {
        clearHumanLabTimer();
        if (!labCheckbox.checked) return;

        if (labMsgEl) {
          labMsgEl.textContent = "";
          labMsgEl.classList.add("hidden");
        }

        let remainingMs = 4000;
        if (labTimerEl) {
          labTimerEl.textContent = "4.0s";
          labTimerEl.classList.remove("hidden");
        }

        humanLabIntervalId = setInterval(() => {
          remainingMs -= 100;
          if (remainingMs <= 0) {
            clearHumanLabTimer();
            labCheckbox.checked = false;
            if (labMsgEl) {
              labMsgEl.textContent = "Checkbox expired due to Teliyarganj traffic delay—re-check it!";
              labMsgEl.classList.remove("hidden");
            }
            return;
          }
          if (labTimerEl) {
            labTimerEl.textContent = `${(remainingMs / 1000).toFixed(1)}s`;
          }
        }, 100);
      });
    }

    if (agreeBtn) {
      agreeBtn.addEventListener("click", () => {
        termsAgreed = !termsAgreed;
        updateTermsUI();
        if (termsMsgEl) {
          termsMsgEl.textContent = "";
          termsMsgEl.classList.add("hidden");
        }
      });
    }

    if (declineBtn) {
      declineBtn.addEventListener("click", () => {
        termsAgreed = true;
        updateTermsUI();
        if (termsMsgEl) {
          termsMsgEl.textContent = "Decline button broken—auto-opted into Terms of Suffering";
          termsMsgEl.classList.remove("hidden");
        }
      });
    }

    if (!btn) return;

    btn.addEventListener("mouseenter", () => {
      if (appState.calmMode || appState.konamiPretty) {
        dodgeSubmitButton();
      }
    });

    btn.addEventListener("click", () => {
      if (appState.dodges < 5 && !appState.calmMode) {
        dodgeSubmitButton();
        return;
      }

      if (stage3ConfirmStep === 0) {
        stage3ConfirmStep = 1;
        updateRunawayUI();
        return;
      }

      if (stage3ConfirmStep === 1) {
        stage3ConfirmStep = 2;
        updateRunawayUI();
        return;
      }

      if (!labCheckbox || !labCheckbox.checked) {
        setStage3Taunt("Check the MNNIT lab human box before submitting!", true);
        return;
      }

      if (!termsAgreed) {
        setStage3Taunt("You must agree to the Mandatory Terms of Login!", true);
        return;
      }

      clearStage3Decoys();
      clearHumanLabTimer();
      goToStage(4);
    });
  }

  /* ========================================================================
     7. STAGE 4: 3-ROUND CAPTCHA GAUNTLET
     ======================================================================== */
  let captchaRound = 1;
  let captchaRoundTiles = [];
  let captchaRoundStart = 0;
  let captchaLastSabotage = 0;
  let captchaSabotageIntervalId = null;
  let captchaCrisisIntervalId = null;
  let captchaCrisisTimeoutId = null;

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function updateBotSuspicion(pct) {
    const pctEl = getEl("bot-suspicion-pct");
    const fillEl = getEl("bot-suspicion-fill");
    const clamped = Math.max(0, Math.min(100, pct));
    if (pctEl) pctEl.textContent = `${clamped}%`;
    if (fillEl) {
      fillEl.style.width = `${clamped}%`;
      fillEl.classList.toggle("high", clamped >= 75);
    }
  }

  function setCaptchaStatus(text) {
    const statusEl = getEl("captcha-status");
    if (statusEl) statusEl.textContent = text;
  }

  function clearStage4Timers() {
    if (captchaSabotageIntervalId) {
      clearInterval(captchaSabotageIntervalId);
      captchaSabotageIntervalId = null;
    }
    if (captchaCrisisIntervalId) {
      clearInterval(captchaCrisisIntervalId);
      captchaCrisisIntervalId = null;
    }
    if (captchaCrisisTimeoutId) {
      clearTimeout(captchaCrisisTimeoutId);
      captchaCrisisTimeoutId = null;
    }
  }

  function buildRoundTiles(roundNum) {
    if (roundNum === 1) {
      return shuffleArray([
        { id: "r1-m1", emoji: "🍜", label: "Yamuna Maggi", target: true },
        { id: "r1-m2", emoji: "🍜", label: "Yamuna Maggi", target: true },
        { id: "r1-m3", emoji: "🍜", label: "Yamuna Maggi", target: true },
        { id: "r1-m4", emoji: "🍜", label: "Yamuna Maggi", target: true },
        { id: "r1-d1", emoji: "🥦", label: "Lauki", target: false },
        { id: "r1-d2", emoji: "📉", label: "74.9% Attendance", target: false },
        { id: "r1-d3", emoji: "🐛", label: "NullPointerException", target: false },
        { id: "r1-d4", emoji: "🛺", label: "E-Rickshaw", target: false },
        { id: "r1-d5", emoji: "🥦", label: "Lauki", target: false }
      ]);
    }
    if (roundNum === 2) {
      const secretIdx = Math.floor(Math.random() * 9);
      return Array.from({ length: 9 }, (_, idx) => ({
        id: `r2-${idx}`,
        emoji: "🙂",
        label: "I love CSS",
        target: idx === secretIdx,
        isCrisis: idx === secretIdx
      }));
    }
    return shuffleArray([
      { id: "r3-t1", emoji: "💥", label: "Compiler Error", target: true },
      { id: "r3-t2", emoji: "🕵️", label: "Git Blame", target: true },
      { id: "r3-t3", emoji: "📉", label: "74.9% Attendance", target: true },
      { id: "r3-l1", emoji: "🍛", label: "Mess Menu: Paneer", target: false },
      { id: "r3-l2", emoji: "🛺", label: "5-Min Teliyarganj ETA", target: false },
      { id: "r3-l3", emoji: "📜", label: "I Read The Terms", target: false },
      { id: "r3-l4", emoji: "🏃", label: "On My Way", target: false },
      { id: "r3-l5", emoji: "🎓", label: "Easy Viva", target: false },
      { id: "r3-l6", emoji: "🚀", label: "Bug-Free Deploy", target: false }
    ]);
  }

  function swapTwoUnselectedTiles(grid) {
    const buttons = Array.from(grid.querySelectorAll(".captcha-tile"));
    const unselected = buttons.filter((b) => !b.classList.contains("selected"));
    if (unselected.length < 2) return;

    const idxA = Math.floor(Math.random() * unselected.length);
    let idxB = Math.floor(Math.random() * unselected.length);
    while (idxB === idxA) {
      idxB = Math.floor(Math.random() * unselected.length);
    }

    const tileA = unselected[idxA];
    const tileB = unselected[idxB];
    tileA.classList.add("swapping");
    tileB.classList.add("swapping");

    const placeholder = document.createElement("span");
    grid.insertBefore(placeholder, tileA);
    grid.insertBefore(tileA, tileB);
    grid.insertBefore(tileB, placeholder);
    placeholder.remove();

    setTimeout(() => {
      tileA.classList.remove("swapping");
      tileB.classList.remove("swapping");
    }, 260);
  }

  function startCrisisTileAnimation(grid) {
    if (captchaCrisisIntervalId) clearInterval(captchaCrisisIntervalId);
    if (captchaCrisisTimeoutId) clearTimeout(captchaCrisisTimeoutId);

    const triggerCrisis = () => {
      const crisisBtn = grid.querySelector('[data-crisis="true"]');
      if (!crisisBtn) return;
      const emojiEl = crisisBtn.querySelector(".tile-emoji");
      const labelEl = crisisBtn.querySelector(".tile-label");

      crisisBtn.classList.add("crisis-twitch");
      if (emojiEl) emojiEl.textContent = "🫠";
      if (labelEl) labelEl.textContent = "help";

      captchaCrisisTimeoutId = setTimeout(() => {
        crisisBtn.classList.remove("crisis-twitch");
        if (emojiEl) emojiEl.textContent = "🙂";
        if (labelEl) labelEl.textContent = "I love CSS";
      }, 600);
    };

    triggerCrisis();
    captchaCrisisIntervalId = setInterval(triggerCrisis, 1800);
  }

  function renderCaptchaGrid() {
    const grid = getEl("captcha-grid");
    const promptEl = getEl("captcha-prompt");
    const badgeEl = getEl("captcha-round-badge");
    if (!grid) return;

    if (badgeEl) badgeEl.textContent = `Round ${captchaRound} of 3`;

    if (captchaRound === 1 && promptEl) {
      promptEl.textContent = "Select all squares containing Yamuna Maggi (🍜)";
    } else if (captchaRound === 2 && promptEl) {
      promptEl.textContent = "Select the 1 square experiencing a minor existential crisis.";
    } else if (promptEl) {
      promptEl.textContent = "Select all squares that would never lie to you";
    }

    if (captchaCrisisIntervalId) {
      clearInterval(captchaCrisisIntervalId);
      captchaCrisisIntervalId = null;
    }

    grid.innerHTML = "";
    captchaRoundTiles.forEach((tile) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "captcha-tile";
      btn.dataset.tileId = tile.id;
      if (tile.isCrisis) btn.dataset.crisis = "true";
      if (appState.captchaSelected.includes(tile.id)) {
        btn.classList.add("selected");
      }
      btn.innerHTML = `<span class="tile-emoji">${tile.emoji}</span><span class="tile-label">${tile.label}</span>`;

      btn.addEventListener("click", () => {
        const wasSelected = appState.captchaSelected.includes(tile.id);
        if (wasSelected) {
          appState.captchaSelected = appState.captchaSelected.filter((id) => id !== tile.id);
          btn.classList.remove("selected");
        } else {
          appState.captchaSelected.push(tile.id);
          btn.classList.add("selected");
          if (captchaRound === 1) {
            swapTwoUnselectedTiles(grid);
          }
        }
      });

      grid.appendChild(btn);
    });

    if (captchaRound === 2) {
      startCrisisTileAnimation(grid);
    }
  }

  function startStage4SabotageLoop() {
    if (captchaSabotageIntervalId) clearInterval(captchaSabotageIntervalId);
    captchaSabotageIntervalId = setInterval(() => {
      if (appState.currentStage !== 4) return;
      if (appState.calmMode || appState.konamiPretty) return;

      const now = Date.now();
      if (now - captchaRoundStart > 10000 && now - captchaLastSabotage > 10000 && appState.captchaSelected.length > 0) {
        captchaLastSabotage = now;
        updateBotSuspicion(92);
        setCaptchaStatus(
          "Suspiciously slow—are you a sluggish Python script? Unchecking 1 tile to test your reflexes!"
        );

        const randIdx = Math.floor(Math.random() * appState.captchaSelected.length);
        const removedId = appState.captchaSelected.splice(randIdx, 1)[0];
        const tileBtn = document.querySelector(`#captcha-grid .captcha-tile[data-tile-id="${removedId}"]`);
        if (tileBtn) tileBtn.classList.remove("selected");
      }
    }, 1000);
  }

  function onEnterStage4() {
    clearStage4Timers();
    captchaRound = 1;
    appState.captchaSelected = [];
    captchaRoundTiles = buildRoundTiles(1);
    captchaRoundStart = Date.now();
    captchaLastSabotage = 0;
    updateBotSuspicion(12);
    setCaptchaStatus("Prove you are not a sluggish Python script.");
    renderCaptchaGrid();
    startStage4SabotageLoop();
  }

  function initStage4() {
    const verifyBtn = getEl("captcha-verify-btn");
    const refreshBtn = getEl("captcha-refresh-btn");
    const audioBtn = getEl("captcha-audio-btn");
    const infoBtn = getEl("captcha-info-btn");
    const box = getEl("captcha-box");

    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => {
        setCaptchaStatus("Refreshing only makes it worse.");
      });
    }
    if (audioBtn) {
      audioBtn.addEventListener("click", () => {
        setCaptchaStatus("Audio disabled: your speakers aren't ready for this.");
      });
    }
    if (infoBtn) {
      infoBtn.addEventListener("click", () => {
        setCaptchaStatus("Why are you suffering? Because you clicked 'Log In'.");
      });
    }

    if (!verifyBtn) return;

    verifyBtn.addEventListener("click", () => {
      const targetIds = captchaRoundTiles.filter((t) => t.target).map((t) => t.id);
      const selectedSet = new Set(appState.captchaSelected);
      const isCorrect =
        selectedSet.size === targetIds.length && targetIds.every((id) => selectedSet.has(id));

      if (!isCorrect) {
        dropPatience(10);
        appState.captchaSelected = [];
        updateBotSuspicion(78);
        setCaptchaStatus("Nice try, robot. Try actually looking at the squares.");
        if (box) {
          box.classList.remove("shake");
          void box.offsetWidth;
          box.classList.add("shake");
          setTimeout(() => box.classList.remove("shake"), 450);
        }
        renderCaptchaGrid();
        return;
      }

      if (captchaRound < 3) {
        captchaRound += 1;
        appState.captchaSelected = [];
        captchaRoundTiles = buildRoundTiles(captchaRound);
        captchaRoundStart = Date.now();
        updateBotSuspicion(captchaRound === 2 ? 34 : 58);
        setCaptchaStatus(`Round ${captchaRound - 1} cleared. Don't get cocky.`);
        renderCaptchaGrid();
        return;
      }

      clearStage4Timers();
      showMessage("Fine. Technically you could be a very persistent raccoon, but we'll allow it.", false);
      goToStage(5);
    });
  }

  /* ========================================================================
     8. STAGE 5: AGE VERIFICATION SLIDER
     ======================================================================== */
  let ageSliderPos = 50;
  let ageSliderVel = 0;
  let ageSliderTilt = 0;
  let ageSliderDragging = false;
  let ageSliderGrabSide = 1; // 1 = right side, -1 = left side
  let ageSliderRafId = null;
  let ageSliderLastTime = 0;

  function stopAgeSliderLoop() {
    if (ageSliderRafId) {
      cancelAnimationFrame(ageSliderRafId);
      ageSliderRafId = null;
    }
  }

  function renderAgeSlider() {
    const valEl = getEl("age-value-display");
    const tiltEl = getEl("age-tilt-display");
    const box = getEl("age-slider-box");
    const thumb = getEl("age-slider-thumb");

    const roundedAge = Math.round(ageSliderPos);
    const displayTilt = appState.calmMode ? 0 : Math.round(ageSliderTilt);

    if (valEl) valEl.textContent = String(roundedAge);
    if (tiltEl) tiltEl.textContent = `${displayTilt > 0 ? "+" : ""}${displayTilt}°`;
    if (box) {
      box.style.transform = `rotate(${appState.calmMode ? 0 : ageSliderTilt}deg)`;
      box.setAttribute("aria-valuenow", String(roundedAge));
    }
    if (thumb) {
      thumb.style.left = `${ageSliderPos}%`;
    }
  }

  function startAgeSliderLoop() {
    stopAgeSliderLoop();
    ageSliderLastTime = performance.now();

    const step = (now) => {
      if (appState.currentStage !== 5) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - ageSliderLastTime) / 1000));
      ageSliderLastTime = now;

      if (!appState.calmMode) {
        const angleRad = (ageSliderTilt * Math.PI) / 180;
        const sinVal = Math.sin(angleRad);
        const accel = Math.sign(sinVal) * Math.pow(Math.abs(sinVal), 0.75) * 780;
        ageSliderVel += accel * dt;
        const damping = Math.abs(ageSliderTilt) < 1.5 ? 0.72 : 0.985;
        ageSliderVel *= Math.pow(damping, dt * 60);
        ageSliderPos += ageSliderVel * dt;

        if (ageSliderPos <= 0) {
          ageSliderPos = 0;
          ageSliderVel = 0;
        } else if (ageSliderPos >= 100) {
          ageSliderPos = 100;
          ageSliderVel = 0;
        }
      } else {
        ageSliderTilt = 0;
        ageSliderVel = 0;
      }

      renderAgeSlider();
      ageSliderRafId = requestAnimationFrame(step);
    };

    ageSliderRafId = requestAnimationFrame(step);
  }

  function onEnterStage5() {
    ageSliderPos = 50;
    ageSliderVel = 0;
    ageSliderTilt = 0;
    ageSliderDragging = false;
    const roastEl = getEl("age-roast-msg");
    if (roastEl) roastEl.textContent = "";
    renderAgeSlider();
    startAgeSliderLoop();
  }

  function initStage5() {
    const box = getEl("age-slider-box");
    const nextBtn = getEl("stage-5-next-btn");
    const roastEl = getEl("age-roast-msg");

    const updateFromPointer = (clientX, clientY) => {
      if (!box) return;
      const rect = box.getBoundingClientRect();
      if (rect.width <= 0) return;

      if (appState.calmMode) {
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        ageSliderPos = Math.round(ratio * 100);
        ageSliderVel = 0;
        ageSliderTilt = 0;
        renderAgeSlider();
        return;
      }

      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = clientX - centerX;
      const dy = clientY - centerY;
      const rawDeg = (Math.atan2(dy, Math.max(24, Math.abs(dx))) * 180) / Math.PI;
      const signedDeg = ageSliderGrabSide * rawDeg;
      ageSliderTilt = Math.max(-35, Math.min(35, signedDeg));
      renderAgeSlider();
    };

    if (box) {
      box.addEventListener("mousedown", (event) => {
        const rect = box.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        ageSliderGrabSide = event.clientX >= centerX ? 1 : -1;
        ageSliderDragging = true;
        updateFromPointer(event.clientX, event.clientY);
      });

      window.addEventListener("mousemove", (event) => {
        if (!ageSliderDragging || appState.currentStage !== 5) return;
        updateFromPointer(event.clientX, event.clientY);
      });

      window.addEventListener("mouseup", () => {
        ageSliderDragging = false;
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        const age = Math.round(ageSliderPos);

        if (age < 17) {
          dropPatience(6);
          const underRoasts = [
            `What are you even doing on here at age ${age}? Go finish your homework.`,
            `Age ${age}? Come back when you're old enough to fail an engineering viva.`,
            `Access denied: minimum age for suffering is 17.`
          ];
          if (roastEl) {
            roastEl.textContent = underRoasts[Math.floor(Math.random() * underRoasts.length)];
          }
          if (box) {
            box.classList.remove("shake");
            void box.offsetWidth;
            box.classList.add("shake");
            setTimeout(() => box.classList.remove("shake"), 450);
          }
          return;
        }

        if (age > 27) {
          dropPatience(6);
          const overRoasts = [
            `What are you even doing on here at age ${age}? Shouldn't you be complaining about back pain?`,
            `Age ${age}? Are you lost, Professor, or did you forget your reading glasses?`,
            `Nice try, unc. Try tilting it back a couple decades.`
          ];
          if (roastEl) {
            roastEl.textContent = overRoasts[Math.floor(Math.random() * overRoasts.length)];
          }
          if (box) {
            box.classList.remove("shake");
            void box.offsetWidth;
            box.classList.add("shake");
            setTimeout(() => box.classList.remove("shake"), 450);
          }
          return;
        }

        stopAgeSliderLoop();
        showMessage(`Age ${age} verified. Welcome to the struggle.`, false);
        goToStage(6);
      });
    }
  }

  /* ========================================================================
     9. STAGE 6: BACKWARDS LOADER + CONFETTI BURST + WELCOME + LOG OUT
     ======================================================================== */
  // Pure Canvas confetti burst (no external libraries)
  function launchConfettiBurst() {
    const canvas = getEl("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#ff00cc", "#39ff14", "#ffff00", "#00ffff", "#ff5500", "#ffffff"];
    const pieces = Array.from({ length: 110 }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 160,
      y: canvas.height * 0.4,
      vx: (Math.random() - 0.5) * 13,
      vy: Math.random() * -12 - 3,
      size: Math.random() * 9 + 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25
    }));

    let frame = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.34;
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      });
      frame += 1;
      if (frame < 160) {
        appState.timers.confettiRaf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    cancelAnimationFrame(appState.timers.confettiRaf);
    appState.timers.confettiRaf = requestAnimationFrame(tick);
  }

  function revealWelcomePanel() {
    const loaderPanel = getEl("reverse-loader-panel");
    const welcomePanel = getEl("welcome-panel");
    const nameEl = getEl("welcome-username");
    const timeEl = getEl("time-spent-stat");

    if (loaderPanel) loaderPanel.classList.add("hidden");
    if (welcomePanel) welcomePanel.classList.remove("hidden");
    if (nameEl) nameEl.textContent = appState.username || "Brave Soul";
    if (timeEl) {
      const secs = Math.max(1, Math.round((Date.now() - appState.startTimeMs) / 1000));
      timeEl.textContent = `${secs}s`;
    }
    launchConfettiBurst();
  }

  // Gag: loading bar counts backwards before snapping to 100%
  function onEnterStage6() {
    const loaderPanel = getEl("reverse-loader-panel");
    const welcomePanel = getEl("welcome-panel");
    const barFill = getEl("loader-bar-fill");
    const pctText = getEl("loader-percent");
    const statusText = getEl("loader-status-text");

    if (loaderPanel) loaderPanel.classList.remove("hidden");
    if (welcomePanel) welcomePanel.classList.add("hidden");

    let progress = 99;
    clearInterval(appState.timers.loader);

    if (appState.calmMode) {
      revealWelcomePanel();
      return;
    }

    appState.timers.loader = setInterval(() => {
      progress -= 9;
      if (barFill) barFill.style.width = `${Math.max(0, progress)}%`;
      if (pctText) pctText.textContent = `${progress}%`;

      if (statusText) {
        if (progress > 60) statusText.textContent = "Un-downloading your session tokens...";
        else if (progress > 20) statusText.textContent = "Wait... why is it going backwards?";
        else if (progress > 0) statusText.textContent = "Forgetting everything you just typed...";
        else statusText.textContent = "SYKE! Overflowed to 100%!";
      }

      if (progress <= -9) {
        clearInterval(appState.timers.loader);
        if (barFill) barFill.style.width = "100%";
        if (pctText) pctText.textContent = "100%";
        setTimeout(revealWelcomePanel, 300);
      }
    }, 180);
  }

  function initStage6() {
    const logoutBtn = getEl("logout-btn");
    if (!logoutBtn) return;
    logoutBtn.addEventListener("click", resetAll);
  }

  /* ========================================================================
     10. EXTRAS & SAFE CHAOS GAGS (1 function per gag)
     ======================================================================== */

  // Gag: Custom laggy emoji cursor trailing real pointer by ~320ms
  function initLaggyCursor() {
    const cursorEl = getEl("laggy-cursor");
    if (!cursorEl) return;

    let wasInsideRunawayBtn = false;

    window.addEventListener("mousemove", (event) => {
      appState.realCursorPos.x = event.clientX;
      appState.realCursorPos.y = event.clientY;
      appState.cursorQueue.push({ x: event.clientX, y: event.clientY, t: performance.now() });
    });

    // Route real pointer clicks through the delayed emoji's fingertip coordinates in chaos mode
    document.addEventListener(
      "click",
      (event) => {
        if (appState.calmMode || appState.konamiPretty) return;
        if (!event.isTrusted || event.detail === 0) return;

        event.preventDefault();
        event.stopImmediatePropagation();

        const prevVisibility = cursorEl.style.visibility;
        cursorEl.style.visibility = "hidden";
        const target = document.elementFromPoint(appState.cursorPos.x, appState.cursorPos.y);
        cursorEl.style.visibility = prevVisibility;

        if (target) {
          if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") {
            target.focus();
          }
          target.dispatchEvent(
            new MouseEvent("click", {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: appState.cursorPos.x,
              clientY: appState.cursorPos.y
            })
          );
        }
      },
      true
    );

    function updateCursor() {
      const hoveringDev =
        appState.devMode &&
        realMousePos.x > -9000 &&
        document.elementFromPoint(realMousePos.x, realMousePos.y)?.closest("#dev-tools-panel");

      if (appState.devDisableCursorLag || hoveringDev) {
        cursorEl.style.display = "none";
      } else {
        cursorEl.style.display = "";
      }

      if (!appState.calmMode && !appState.konamiPretty && !appState.devDisableCursorLag && appState.cursorQueue.length > 0) {
        const targetTime = performance.now() - 320;
        while (appState.cursorQueue.length > 1 && appState.cursorQueue[1].t <= targetTime) {
          appState.cursorQueue.shift();
        }
        const pt = appState.cursorQueue[0];
        if (pt && pt.t <= targetTime + 30) {
          appState.cursorPos.x = pt.x;
          appState.cursorPos.y = pt.y;
        }
        cursorEl.style.left = `${appState.cursorPos.x}px`;
        cursorEl.style.top = `${appState.cursorPos.y}px`;

        if (appState.currentStage === 3 && appState.dodges < 5) {
          const runawayBtn = getEl("runaway-submit-btn");
          if (runawayBtn) {
            const rect = runawayBtn.getBoundingClientRect();
            const isInside =
              appState.cursorPos.x >= rect.left &&
              appState.cursorPos.x <= rect.right &&
              appState.cursorPos.y >= rect.top &&
              appState.cursorPos.y <= rect.bottom;
            if (isInside && !wasInsideRunawayBtn) {
              dodgeSubmitButton();
            }
            wasInsideRunawayBtn = isInside;
          }
        } else {
          wasInsideRunawayBtn = false;
        }
      }
      appState.timers.cursorRaf = requestAnimationFrame(updateCursor);
    }
    appState.timers.cursorRaf = requestAnimationFrame(updateCursor);
  }

  // Gag: Uniform 480 ms spinning-loader delay on every button & clickable control in chaos mode
  function initButtonSpinnerDelay() {
    document.addEventListener(
      "click",
      (event) => {
        if (appState.calmMode || appState.konamiPretty || appState.devDisableBtnDelay) return;

        const targetEl = event.target instanceof Element ? event.target : null;
        if (!targetEl) return;

        // Dev panel & text inputs stay instant
        if (targetEl.closest("#dev-tools-panel, input, textarea, select")) return;

        const control = targetEl.closest("button, [role='button'], .fake-context-menu li");
        if (!control) return;

        if (control.dataset.spinReady === "true") {
          delete control.dataset.spinReady;
          return;
        }

        // Exempt lightweight UI drawer tab from dead-zone & spinner delay
        if (control.id === "kb-cheat-tab") {
          return;
        }

        // Stage 3 runaway button dodges immediately before its 5th dodge
        if (control.id === "runaway-submit-btn" && appState.dodges < 5) {
          return;
        }

        // Pop-up close buttons dodge immediately on click until their dodge quota is exhausted
        if (control.classList.contains("ad-close-btn")) {
          if (control.classList.contains("disabled-close")) {
            return;
          }
          const dodges = Number(control.dataset.dodges || 0);
          const maxDodges = Number(control.dataset.maxDodges || 0);
          if (dodges < maxDodges) {
            return;
          }
        }

        if (control.dataset.preSpinning === "true" || control.dataset.spinning === "true") {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }

        event.preventDefault();
        event.stopImmediatePropagation();

        control.dataset.preSpinning = "true";
        const preDelay = 380 + Math.floor(Math.random() * 41);

        setTimeout(() => {
          delete control.dataset.preSpinning;

          if (appState.calmMode || appState.konamiPretty) {
            control.dispatchEvent(
              new MouseEvent("click", {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: event.clientX,
                clientY: event.clientY
              })
            );
            return;
          }

          const rect = control.getBoundingClientRect();
          const prevWidth = control.style.width;
          const prevHeight = control.style.height;
          const prevMinWidth = control.style.minWidth;
          const prevMinHeight = control.style.minHeight;
          const originalHTML = control.innerHTML;

          control.style.width = `${rect.width}px`;
          control.style.height = `${rect.height}px`;
          control.style.minWidth = `${rect.width}px`;
          control.style.minHeight = `${rect.height}px`;
          control.dataset.spinning = "true";
          control.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span>';

          setTimeout(() => {
            control.innerHTML = originalHTML;
            control.style.width = prevWidth;
            control.style.height = prevHeight;
            control.style.minWidth = prevMinWidth;
            control.style.minHeight = prevMinHeight;
            delete control.dataset.spinning;

            if (!appState.calmMode && !appState.konamiPretty) {
              control.dataset.spinReady = "true";
            }
            control.dispatchEvent(
              new MouseEvent("click", {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: event.clientX,
                clientY: event.clientY
              })
            );
          }, 450);
        }, preDelay);
      },
      true
    );
  }

  // Gag: Tab title cycles constantly with passive-aggressive phrases
  function initTabTitleChaos() {
    setInterval(() => {
      if (appState.calmMode || appState.konamiPretty) {
        document.title = "Just Log In™ (Calm)";
        return;
      }
      appState.titleIndex = (appState.titleIndex + 1) % TAB_TITLES.length;
      document.title = TAB_TITLES[appState.titleIndex];
    }, 1400);
  }

  // Gag: Sound-free visual glitches (swap stickers or briefly mirror title)
  function initRandomGlitches() {
    setInterval(() => {
      if (appState.calmMode || appState.konamiPretty) return;

      const stickerRow = getEl("sticker-row");
      const titleEl = getEl("app-title");
      const roll = Math.random();

      if (roll < 0.5 && stickerRow && stickerRow.children.length >= 2) {
        const first = stickerRow.children[0];
        const last = stickerRow.children[stickerRow.children.length - 1];
        stickerRow.insertBefore(last, first);
      } else if (titleEl) {
        titleEl.classList.add("glitch-mirrored");
        clearTimeout(appState.timers.glitchRestore);
        appState.timers.glitchRestore = setTimeout(() => {
          titleEl.classList.remove("glitch-mirrored");
        }, 850);
      }
    }, 4500);
  }

  // Gag: Custom fake right-click menu with joke options (never blocks in Calm Mode)
  function initFakeContextMenu() {
    const menu = getEl("fake-context-menu");
    if (!menu) return;

    document.addEventListener("contextmenu", (event) => {
      if (appState.calmMode) return;
      event.preventDefault();
      const maxX = Math.max(10, window.innerWidth - 245);
      const maxY = Math.max(10, window.innerHeight - 190);
      menu.style.left = `${Math.min(event.clientX, maxX)}px`;
      menu.style.top = `${Math.min(event.clientY, maxY)}px`;
      menu.classList.remove("hidden");
    });

    document.addEventListener("click", (event) => {
      if (!menu.contains(event.target)) {
        menu.classList.add("hidden");
      }
    });

    menu.addEventListener("click", (event) => {
      const item = event.target.closest("li");
      if (!item) return;
      const action = item.getAttribute("data-action");
      menu.classList.add("hidden");

      if (action === "copy") {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("Nice try").catch(() => { });
        }
        showMessage('Copied "Nice try" to your clipboard (mentally).', false);
      } else if (action === "inspect") {
        showMessage("Inspect Element is locked behind Enterprise Platinum™.", true);
      } else if (action === "worse") {
        document.body.classList.toggle("extra-worse");
        showMessage("Toggled extra visual suffering.", true);
      } else if (action === "calm") {
        toggleCalmMode();
      } else if (action === "logout") {
        showMessage("You aren't even logged in yet, slow down!", true);
      }
    });
  }

  // Gag: Konami code gives 3s Sane UI peek then toggles persistent Dev / Showcase Tools
  function triggerSaneUiPeek(onFinish) {
    const banner = getEl("mode-banner");
    appState.konamiPretty = true;
    document.body.classList.add("konami-pretty");
    if (banner) {
      banner.textContent = "✨ Konami Code! Enjoy 3 seconds of competent UI ✨";
      banner.classList.remove("hidden");
    }
    clearTimeout(appState.timers.konami);
    appState.timers.konami = setTimeout(() => {
      appState.konamiPretty = false;
      document.body.classList.remove("konami-pretty");
      if (banner && !appState.calmMode) banner.classList.add("hidden");
      if (typeof onFinish === "function") onFinish();
    }, 3000);
  }

  function setDevMode(enabled) {
    appState.devMode = enabled;
    const panel = getEl("dev-tools-panel");
    if (panel) panel.classList.toggle("hidden", !enabled);
    if (!enabled) {
      appState.patienceFrozen = false;
      appState.devDisableCursorLag = false;
      appState.devDisableBtnDelay = false;
    }
  }

  function initKonamiEasterEgg() {
    document.addEventListener("keydown", (event) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const expected = KONAMI_SEQUENCE[appState.konamiIndex];

      if (key === expected) {
        appState.konamiIndex += 1;
        if (appState.konamiIndex === KONAMI_SEQUENCE.length) {
          appState.konamiIndex = 0;
          if (appState.devMode) {
            setDevMode(false);
          } else {
            triggerSaneUiPeek(() => {
              setDevMode(true);
            });
          }
        }
      } else {
        appState.konamiIndex = key === KONAMI_SEQUENCE[0] ? 1 : 0;
      }
    });
  }

  function initDevPanel() {
    const panel = getEl("dev-tools-panel");
    const header = getEl("dev-tools-header");
    const body = getEl("dev-tools-body");
    const collapseBtn = getEl("dev-collapse-btn");
    if (!panel) return;

    // Draggable header
    if (header) {
      let dragging = false;
      let offsetX = 0;
      let offsetY = 0;
      header.addEventListener("mousedown", (e) => {
        if (e.target === collapseBtn) return;
        dragging = true;
        const rect = panel.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
      });
      window.addEventListener("mousemove", (e) => {
        if (!dragging) return;
        panel.style.left = `${Math.max(0, e.clientX - offsetX)}px`;
        panel.style.top = `${Math.max(0, e.clientY - offsetY)}px`;
        panel.style.right = "auto";
        panel.style.bottom = "auto";
      });
      window.addEventListener("mouseup", () => {
        dragging = false;
      });
    }

    if (collapseBtn && body) {
      collapseBtn.addEventListener("click", () => {
        body.classList.toggle("collapsed");
        collapseBtn.textContent = body.classList.contains("collapsed") ? "+" : "_";
      });
    }

    const prevBtn = getEl("dev-prev-stage");
    const nextBtn = getEl("dev-next-stage");
    if (prevBtn) prevBtn.addEventListener("click", () => goToStage(Math.max(1, appState.currentStage - 1)));
    if (nextBtn) nextBtn.addEventListener("click", () => goToStage(Math.min(6, appState.currentStage + 1)));

    document.querySelectorAll("[data-dev-stage]").forEach((pill) => {
      pill.addEventListener("click", () => {
        const target = Number(pill.getAttribute("data-dev-stage"));
        if (target >= 1 && target <= 6) goToStage(target);
      });
    });

    const solveBtn = getEl("dev-solve-stage");
    if (solveBtn) {
      solveBtn.addEventListener("click", () => {
        const s = appState.currentStage;
        if (s === 1) {
          appState.username = "ChaosTester42";
          const inp = getEl("username-input");
          if (inp) inp.value = "ChaosTester42";
          goToStage(2);
        } else if (s === 2) {
          appState.password = "Abc@9!";
          appState.unlockedPasswordRule = 6;
          goToStage(3);
        } else if (s === 3) {
          appState.dodges = 5;
          clearStage3Decoys();
          clearHumanLabTimer();
          goToStage(4);
        } else if (s === 4) {
          clearStage4Timers();
          goToStage(5);
        } else if (s === 5) {
          ageSliderPos = 21;
          ageSliderTilt = 0;
          stopAgeSliderLoop();
          goToStage(6);
        }
      });
    }

    const freezeBtn = getEl("dev-freeze-patience");
    if (freezeBtn) {
      freezeBtn.addEventListener("click", () => {
        appState.patienceFrozen = !appState.patienceFrozen;
        freezeBtn.classList.toggle("active", appState.patienceFrozen);
        freezeBtn.textContent = appState.patienceFrozen ? "▶ Unfreeze Patience" : "⏸ Freeze Patience";
      });
    }

    const addPatienceBtn = getEl("dev-add-patience");
    if (addPatienceBtn) {
      addPatienceBtn.addEventListener("click", () => {
        appState.patience = Math.min(100, appState.patience + 25);
        updatePatienceUI();
      });
    }

    const fullPatienceBtn = getEl("dev-full-patience");
    if (fullPatienceBtn) {
      fullPatienceBtn.addEventListener("click", () => {
        appState.patience = 100;
        updatePatienceUI();
      });
    }

    const zeroPatienceBtn = getEl("dev-zero-patience");
    if (zeroPatienceBtn) {
      zeroPatienceBtn.addEventListener("click", () => {
        dropPatience(appState.patience + 1);
      });
    }

    const spawnAdBtn = getEl("dev-spawn-ad");
    if (spawnAdBtn) {
      spawnAdBtn.addEventListener("click", () => {
        if (typeof spawnAdPopup === "function") spawnAdPopup();
      });
    }

    const ratingBtn = getEl("dev-trigger-rating");
    if (ratingBtn) {
      ratingBtn.addEventListener("click", () => {
        const modal = getEl("rating-modal");
        if (modal) modal.classList.remove("hidden");
      });
    }

    const clearPopupsBtn = getEl("dev-clear-popups");
    if (clearPopupsBtn) {
      clearPopupsBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        clearAllPopups();
      });
    }

    const toggleCursorBtn = getEl("dev-toggle-cursor");
    if (toggleCursorBtn) {
      toggleCursorBtn.addEventListener("click", () => {
        appState.devDisableCursorLag = !appState.devDisableCursorLag;
        toggleCursorBtn.classList.toggle("active", appState.devDisableCursorLag);
        toggleCursorBtn.textContent = appState.devDisableCursorLag ? "Laggy Cursor: OFF" : "Laggy Cursor: ON";
      });
    }

    const toggleDelaysBtn = getEl("dev-toggle-delays");
    if (toggleDelaysBtn) {
      toggleDelaysBtn.addEventListener("click", () => {
        appState.devDisableBtnDelay = !appState.devDisableBtnDelay;
        toggleDelaysBtn.classList.toggle("active", appState.devDisableBtnDelay);
        toggleDelaysBtn.textContent = appState.devDisableBtnDelay ? "Button Delays: OFF" : "Button Delays: ON";
      });
    }

    const sanePeekBtn = getEl("dev-sane-peek");
    if (sanePeekBtn) {
      sanePeekBtn.addEventListener("click", () => triggerSaneUiPeek());
    }
  }

  // Safety requirement: Secret Calm Mode toggle (Alt+C or Ctrl+Shift+X)
  function toggleCalmMode() {
    appState.calmMode = !appState.calmMode;
    document.body.classList.toggle("calm-mode", appState.calmMode);
    const banner = getEl("mode-banner");
    if (banner) {
      if (appState.calmMode) {
        banner.textContent = "🧘 Calm Mode Active (Alt+C to resume chaos)";
        banner.classList.remove("hidden");
      } else if (!appState.konamiPretty) {
        banner.classList.add("hidden");
      }
    }
    if (appState.currentStage === 3) updateRunawayUI();
  }

  function initCalmModeShortcut() {
    document.addEventListener("keydown", (event) => {
      const isAltC = event.altKey && event.key.toLowerCase() === "c";
      const isCtrlShiftX = event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "x";
      if (isAltC || isCtrlShiftX) {
        event.preventDefault();
        toggleCalmMode();
      }
    });
  }

  const POPUP_TEMPLATES = [
    {
      id: "mnnit-proxy",
      title: "MNNIT_PROXY_ATTENDANCE.EXE",
      headline: "⚠️ 74.9% Attendance Detected!",
      body: "Click here to beg your prof before debarment. Lab marks sold separately.",
      btnText: "BEG FOR 0.1% ATTENDANCE",
      quip: "Prof replied: 'See me after End-Sem.' Patience dropped by 1%.",
      fontClass: "font-comic",
      hasProgress: true,
      patienceCost: 1
    },
    {
      id: "mp-hall-ac",
      title: "MP_HALL_AC_STATUS.DLL",
      headline: "🥶 MP Hall AC: 14°C in December",
      body: "Warning: Arctic wind chill detected inside MP Hall. Bring a hoodie and hot chai.",
      btnText: "REQUEST HEATER",
      quip: "Request denied. AC lowered to 12°C out of spite.",
      fontClass: "font-times",
      patienceCost: 1
    },
    {
      id: "ganga-gate-momos",
      title: "GANGA_GATE_MOMOS.BAT",
      headline: "🥟 Hot Momos & Maggi Outside Ganga Gate!",
      body: "Verify you are not a hosteller sneaking out after curfew to claim extra chutney.",
      btnText: "VERIFY & ORDER",
      quip: "Guard spotted your laggy cursor. Back to hostel!",
      fontClass: "font-papyrus",
      patienceCost: 1
    },
    {
      id: "sac-wifi",
      title: "SAC_WIFI_AUTHENTICATOR",
      headline: "📶 MNNIT Wi-Fi Expired (47th Time Today)",
      body: "Your captive portal session timed out mid-click. Please re-authenticate your soul.",
      btnText: "RE-LOGIN TO WI-FI",
      quip: "Connected! Speed: 0.004 Mbps.",
      fontClass: "font-pixel",
      hasProgress: true,
      patienceCost: 1
    },
    {
      id: "cafeteria-bill",
      title: "CAFETERIA_BILL_SPLITTER",
      headline: "💸 Senior Detected Nearby!",
      body: "Automatically transferring Dew + Samosa snack bill to your UPI ID...",
      btnText: "CANCEL TRANSFER",
      quip: "Cancel button actually tipped ₹50 extra. Respect your seniors!",
      fontClass: "font-comic",
      patienceCost: 1
    },
    {
      id: "avishkar-vip",
      title: "AVISHKAR_2026_VIP_PASS.EXE",
      headline: "🎟️ Skip All 6 Login Stages Instantly!",
      body: "Offer valid only at Avishkar 2026, MNNIT. (Terms: doesn't actually work).",
      btnText: "ACTIVATE VIP PASS",
      quip: "VIP Pass redeemed for 0 stages skipped. Good luck!",
      fontClass: "font-impact",
      patienceCost: 1
    },
    {
      id: "uxpected-judges",
      title: "UXPECTED_DISASTER_JUDGES.SYS",
      headline: "👀 Judges Are Watching Your Cursor Lag",
      body: "Evaluators are currently judging your 320ms 🫵 aim. Act natural.",
      btnText: "ACT NATURAL",
      quip: "You panicked and missed the button anyway.",
      fontClass: "font-pixel",
      patienceCost: 1
    },
    {
      id: "dark-patterns-pro",
      title: "DARK_PATTERNS_MONTHLY",
      headline: "🔥 Subscribe to UXpected Disaster Pro™",
      body: "Unlock 200% more misaligned buttons, hostile checkboxes, and fake loading bars!",
      btnText: "SUBSCRIBE (₹0/SEC)",
      quip: "Subscribed! Your next click will feel slightly worse.",
      fontClass: "font-comic",
      patienceCost: 1
    },
    {
      id: "extra-patience",
      title: "FREE_PATIENCE_64GB.EXE",
      headline: "⚡ Download 64GB Extra Patience!",
      body: "Your frustration meter looks thirsty. Click to hydrate your willpower.",
      btnText: "DOWNLOAD PATIENCE",
      quip: "Nice try. We downloaded 0KB of patience and 1% regret.",
      fontClass: "font-impact",
      hasProgress: true,
      patienceCost: 1
    },
    {
      id: "css-singles",
      title: "CSS_SINGLES.DLL",
      headline: "💘 Single <div>s in Your Area",
      body: "Unstyled elements want to overlap with YOU tonight!",
      btnText: "MEET <DIV>S",
      quip: "Every z-index in a 5-mile radius just increased by 9000.",
      fontClass: "font-papyrus",
      patienceCost: 1
    },
    {
      id: "cursor-oil",
      title: "ANTI_LAG_CURSOR_OIL.COM",
      headline: "🛢️ Buy Anti-Lag Cursor Oil (₹9,999)",
      body: "Lubricate your 🫵 emoji to reduce input delay from 320ms to 319ms!",
      btnText: "BUY NOW",
      quip: "Payment failed: insufficient patience.",
      fontClass: "font-times",
      patienceCost: 1
    },
    {
      id: "emotional-cookies",
      title: "COOKIES_V2_EMOTIONAL.JS",
      headline: "🍪 Cookie Consent v2.0",
      body: "Accept all 4 billion emotional cookies, third-party regrets, and campus rumors.",
      btnText: "ACCEPT 4B COOKIES",
      quip: "4,000,000,000 cookies stored in your feelings.",
      fontClass: "font-comic",
      patienceCost: 1
    },
    {
      id: "mandatory-terms",
      title: "MANDATORY_TERMS_V99.PDF",
      headline: "📜 Mandatory Terms & Conditions You Didn't Read",
      body: "Scroll through 0.001% of our legal agreement before continuing:",
      btnText: "I SURRENDER MY SOUL",
      quip: "Soul notarized! Now close this tiny × button to continue.",
      fontClass: "font-times",
      isPageWide: true,
      isTermsModal: true,
      patienceCost: 1
    },
    {
      id: "millionth-fail",
      title: "1000000TH_FAILED_LOGIN.EXE",
      headline: "🎉 CONGRATULATIONS! 1,000,000th Failed Login!",
      body: "You are our luckiest frustrated user at Avishkar 2026! Claim your invisible trophy.",
      btnText: "CLAIM INVISIBLE TROPHY",
      quip: "Trophy claimed! (Check your imagination, it's right there.)",
      fontClass: "font-impact",
      isPageWide: true,
      hasProgress: true,
      patienceCost: 1
    },
    {
      id: "fake-close-trap",
      title: "SYSTEM_ALERT.EXE",
      headline: "🛑 Urgent Window Notice!",
      body: "Click the big button below to dismiss this alert immediately:",
      btnText: "[ CLOSE AD ]",
      quip: "Nice try. That's the decoy.",
      fontClass: "font-comic",
      extraClass: "fake-close-ppu",
      isFakeCloseTrap: true,
      patienceCost: 1
    },
    {
      id: "terms-scroll-trap",
      title: "TERMS_OF_SUFFERING.PDF",
      headline: "📜 Terms of Suffering",
      body: "Scroll all the way to the bottom of this 48px legal box to enable I Agree:",
      btnText: "I Agree",
      quip: "Terms of Suffering accepted!",
      fontClass: "font-times",
      isPageWide: true,
      extraClass: "terms-scroll-ppu",
      isTermsModal: true,
      isStrictTerms: true,
      patienceCost: 0
    },
    {
      id: "cursor-battery-trap",
      title: "CRITICAL_CURSOR_BSOD.SYS",
      headline: "CRITICAL CURSOR WARNING",
      body: "Your mouse cursor is running low on battery (3% remaining). Plug in your charger to restore normal pointer speed.",
      btnText: "Boost Battery (+1%)",
      quip: "Charging failed: incompatible aura",
      fontClass: "font-pixel",
      extraClass: "cursor-battery-ppu",
      isBatteryModal: true,
      patienceCost: 1
    },
    {
      id: "spin-wheel-trap",
      title: "NEWSLETTER_SPIN_WHEEL.EXE",
      headline: "🎰 Newsletter Spin-the-Wheel!",
      body: "Spin for a chance at Instant Login, 10% Off Suffering, or a Free Typo!",
      btnText: "SPIN TO WIN!",
      quip: "Congratulations! You won an Extra Pop-Up Ad!",
      fontClass: "font-impact",
      isPageWide: true,
      extraClass: "spin-wheel-ppu",
      isSpinWheel: true,
      patienceCost: 1
    }
  ];

  const IDLE_PAUSE_TEMPLATE = {
    id: "idle-pause",
    title: "NETFLIX_CHECK.SYS",
    headline: "Are you still watching?",
    body: "Are you still trying to log in, or did you give up?",
    btnText: "Yes, I hate myself (Continue)",
    quip: "Welcome back to your suffering.",
    fontClass: "font-comic",
    isPageWide: true,
    extraClass: "idle-pause-ppu",
    isIdleContinue: true,
    patienceCost: 0
  };

  const RATING_MODAL_TEMPLATE = {
    id: "rating-extortion",
    title: "MANDATORY_FEEDBACK_SURVEY.HTA",
    headline: "⭐ Rate Your Experience with Just Log In™",
    body: "Your opinion is very important to us (provided it is 5 stars).",
    btnText: "Submit Rating",
    quip: "5 stars recorded!",
    fontClass: "font-comic",
    isPageWide: true,
    extraClass: "rating-ppu",
    isRatingModal: true,
    isMandatoryClose: true,
    patienceCost: 0
  };

  const RATING_NUDGES = [
    "You sure about this? Look how hard the CSS worked.",
    "Bold choice. Wanna try again before we notify the Dean?",
    "Error 406: Rating too low. Please recalibrate your standards.",
    "We noticed you missed the 5th star. Let's fix that together.",
    "Are you really going to give a hackathon project less than 5 stars?"
  ];

  const RATING_THANKYOUS = [
    "Took you long enough. 5 stars recorded!",
    "That wasn't so hard now, was it?",
    "Finally, someone with refined taste.",
    "We knew you'd come around eventually. Thank you for your completely uncoerced 5-star review!"
  ];

  let popupQueue = [];

  function shuffleArray(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function nextPopupTemplate(allowPageWide) {
    if (popupQueue.length === 0) {
      popupQueue = shuffleArray(POPUP_TEMPLATES);
    }
    if (!allowPageWide) {
      const idx = popupQueue.findIndex((item) => !item.isPageWide);
      if (idx !== -1) {
        return popupQueue.splice(idx, 1)[0];
      }
      const standardOnly = POPUP_TEMPLATES.filter((item) => !item.isPageWide);
      return standardOnly[Math.floor(Math.random() * standardOnly.length)];
    }
    return popupQueue.shift();
  }

  function pickClearDodgePosition(containerEl, btnEl, padX, padY, minBufferPx = 70) {
    const containerRect = containerEl.getBoundingClientRect();
    const btnW = btnEl.offsetWidth || 24;
    const btnH = btnEl.offsetHeight || 24;
    const minL = padX;
    const maxL = Math.max(padX, containerEl.clientWidth - btnW - padX);
    const minT = padY;
    const maxT = Math.max(padY, containerEl.clientHeight - btnH - padY);

    const pointsToAvoid = [appState.cursorPos, appState.realCursorPos].filter(
      (pt) => pt && pt.x >= 0 && pt.y >= 0
    );

    const isClear = (candL, candT) => {
      if (pointsToAvoid.length === 0) return true;
      const left = containerRect.left + candL;
      const right = left + btnW;
      const top = containerRect.top + candT;
      const bottom = top + btnH;

      return pointsToAvoid.every((pt) => {
        const dx = pt.x < left ? left - pt.x : pt.x > right ? pt.x - right : 0;
        const dy = pt.y < top ? top - pt.y : pt.y > bottom ? pt.y - bottom : 0;
        return Math.max(dx, dy) >= minBufferPx;
      });
    };

    for (let attempt = 0; attempt < 25; attempt += 1) {
      const candL = minL + Math.random() * (maxL - minL);
      const candT = minT + Math.random() * (maxT - minT);
      if (isClear(candL, candT)) {
        return { left: Math.round(candL), top: Math.round(candT) };
      }
    }

    // Deterministic fallback: snap to the corner farthest from current cursor coordinates
    const corners = [
      { left: minL, top: minT },
      { left: maxL, top: minT },
      { left: minL, top: maxT },
      { left: maxL, top: maxT }
    ];
    let bestCorner = corners[0];
    let bestScore = -1;
    corners.forEach((corner) => {
      const cx = containerRect.left + corner.left + btnW / 2;
      const cy = containerRect.top + corner.top + btnH / 2;
      const minDist =
        pointsToAvoid.length === 0
          ? 0
          : Math.min(...pointsToAvoid.map((pt) => Math.hypot(cx - pt.x, cy - pt.y)));
      if (minDist > bestScore) {
        bestScore = minDist;
        bestCorner = corner;
      }
    });

    return { left: Math.round(bestCorner.left), top: Math.round(bestCorner.top) };
  }

  function buildPopupElement(template, onCloseCallback) {
    const adEl = document.createElement("aside");
    const extraClasses = [
      template.isPageWide ? "page-wide-ppu" : "",
      template.extraClass || ""
    ]
      .filter(Boolean)
      .join(" ");
    adEl.className = `fake-ad${extraClasses ? ` ${extraClasses}` : ""}`;
    adEl.setAttribute("aria-label", "Fake Advertisement");

    const isFakeClose = template.extraClass === "fake-close-ppu";

    const titlebar = document.createElement("div");
    titlebar.className = `ad-titlebar font-pixel${!isFakeClose && Math.random() < 0.35 ? " close-left" : ""}`;

    const titleSpan = document.createElement("span");
    titleSpan.className = "ad-titlebar-text";
    titleSpan.textContent = template.title;

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = `ad-close-btn${template.isMandatoryClose ? " disabled-close" : ""}`;
    closeBtn.setAttribute("aria-label", template.isMandatoryClose ? "Feedback is mandatory" : "Close ad");
    if (template.isMandatoryClose) {
      closeBtn.title = "Feedback is mandatory";
    }
    closeBtn.textContent = "×";

    const maxDodges = Math.floor(Math.random() * 4);
    let dodgeCount = 0;
    closeBtn.dataset.dodges = "0";
    closeBtn.dataset.maxDodges = String(maxDodges);

    titlebar.appendChild(titleSpan);
    if (!isFakeClose) {
      titlebar.appendChild(closeBtn);
    }

    const bodyEl = document.createElement("div");
    bodyEl.className = `ad-body ${template.fontClass}`;

    const strongEl = document.createElement("strong");
    strongEl.textContent = template.headline;

    const pEl = document.createElement("p");
    pEl.textContent = template.body;

    bodyEl.appendChild(strongEl);
    bodyEl.appendChild(pEl);

    let selectedStars = 0;
    let ratingStatusEl = null;
    let ratingNudgeEl = null;
    let ratingArenaEl = null;
    let ratingThankYouEl = null;
    let lastNudgeIdx = -1;

    if (template.isRatingModal) {
      const starsRow = document.createElement("div");
      starsRow.className = "rating-stars-row";

      ratingStatusEl = document.createElement("div");
      ratingStatusEl.className = "rating-status";
      ratingStatusEl.textContent = "Selected: 0/5 ★ — Choose wisely.";

      ratingNudgeEl = document.createElement("div");
      ratingNudgeEl.className = "rating-nudge";
      ratingNudgeEl.textContent = "Pro tip: Only 5 stars unlocks the exit.";

      const starButtons = [];
      for (let s = 1; s <= 5; s += 1) {
        const starBtn = document.createElement("button");
        starBtn.type = "button";
        starBtn.className = "rating-star-btn";
        starBtn.textContent = `${s} ★`;
        starBtn.addEventListener("click", () => {
          selectedStars = s;
          starButtons.forEach((btn, idx) => {
            btn.classList.toggle("selected", idx < s);
          });
          if (s < 5) {
            ratingStatusEl.textContent = `Selected: ${s}/5 ★ — Really? After everything we built for you?`;
          } else {
            ratingStatusEl.textContent = "Selected: 5/5 ★ — Now that's what we call objectivity.";
          }
        });
        starButtons.push(starBtn);
        starsRow.appendChild(starBtn);
      }

      bodyEl.appendChild(starsRow);
      bodyEl.appendChild(ratingStatusEl);
      bodyEl.appendChild(ratingNudgeEl);
    }

    let termsBox = null;
    if (template.isTermsModal) {
      termsBox = document.createElement("div");
      termsBox.className = "terms-scroll-box";
      termsBox.innerHTML =
        "<p><strong>Section 1.1:</strong> By breathing near this login screen, you agree that your 🫵 cursor lags by 320ms and every button takes 480ms to contemplate its existence.</p>" +
        "<p><strong>Section 2.4:</strong> MNNIT MP Hall AC temperatures (14°C in December) are legally classified as 'character building' and non-refundable.</p>" +
        "<p><strong>Section 3.7:</strong> All 74.9% attendance appeals must be submitted in triplicate to a server that only accepts requests on February 30th.</p>" +
        "<p><strong>Section 4.9:</strong> Clicking 'Close' does not guarantee closure; the × button may dodge 0 to 3 times depending on planetary alignment at Avishkar 2026.</p>" +
        "<p><strong>Section 5.0:</strong> Congrats, you actually scrolled to the bottom of a 48px box. You may now click I Agree.</p>";
      bodyEl.appendChild(termsBox);
    }

    let batteryFlash = null;
    if (template.isBatteryModal) {
      const batBar = document.createElement("div");
      batBar.className = "battery-bar";
      const batFill = document.createElement("div");
      batFill.className = "battery-fill";
      batBar.appendChild(batFill);
      bodyEl.appendChild(batBar);

      batteryFlash = document.createElement("div");
      batteryFlash.className = "battery-flash";
      bodyEl.appendChild(batteryFlash);
    }

    let wheelDisc = null;
    let wheelSpins = 0;
    let wheelSpinning = false;
    if (template.isSpinWheel) {
      const wheelWrap = document.createElement("div");
      wheelWrap.className = "spin-wheel-wrap";

      const pointer = document.createElement("div");
      pointer.className = "spin-wheel-pointer";
      pointer.textContent = "▼";

      wheelDisc = document.createElement("div");
      wheelDisc.className = "spin-wheel-disc";

      const labels = [
        { cls: "wheel-label-1", text: "Instant Login" },
        { cls: "wheel-label-2", text: "10% Off Suffering" },
        { cls: "wheel-label-3", text: "Free Typo" },
        { cls: "wheel-label-4", text: "Extra Pop-Up Ad" }
      ];
      labels.forEach((item) => {
        const lbl = document.createElement("span");
        lbl.className = `wheel-label ${item.cls}`;
        lbl.textContent = item.text;
        wheelDisc.appendChild(lbl);
      });

      wheelWrap.appendChild(pointer);
      wheelWrap.appendChild(wheelDisc);
      bodyEl.appendChild(wheelWrap);
    }

    const actionBtn = document.createElement("button");
    actionBtn.type = "button";
    actionBtn.className = `ad-action-btn${template.isRatingModal ? " rating-submit-btn" : ""}`;
    actionBtn.textContent = template.btnText;

    if (template.isStrictTerms && termsBox) {
      actionBtn.disabled = true;
      termsBox.addEventListener("scroll", () => {
        if (termsBox.scrollTop + termsBox.clientHeight >= termsBox.scrollHeight - 4) {
          actionBtn.disabled = false;
        }
      });
    }

    let progressFill = null;
    if (template.hasProgress) {
      const progWrap = document.createElement("div");
      progWrap.className = "ad-fake-progress";
      progressFill = document.createElement("div");
      progressFill.className = "ad-fake-progress-fill";
      progWrap.appendChild(progressFill);
      bodyEl.appendChild(progWrap);
    }

    let rootNode = adEl;
    if (template.isPageWide) {
      const backdrop = document.createElement("div");
      backdrop.className = "page-wide-backdrop";
      backdrop.appendChild(adEl);
      rootNode = backdrop;
    }

    actionBtn.addEventListener("click", () => {
      if (template.isRatingModal) {
        if (selectedStars < 5) {
          let nextIdx = Math.floor(Math.random() * RATING_NUDGES.length);
          if (nextIdx === lastNudgeIdx && RATING_NUDGES.length > 1) {
            nextIdx = (nextIdx + 1) % RATING_NUDGES.length;
          }
          lastNudgeIdx = nextIdx;
          if (ratingNudgeEl) {
            ratingNudgeEl.textContent = RATING_NUDGES[nextIdx];
          }
          if (ratingArenaEl) {
            actionBtn.style.transform = "none";
            const pos = pickClearDodgePosition(ratingArenaEl, actionBtn, 6, 6, 70);
            actionBtn.style.left = `${pos.left}px`;
            actionBtn.style.top = `${pos.top}px`;
          }
          return;
        }

        // 5-star submission: disable everything, show frozen thank-you for 2.5-3.5s, then dismiss
        adEl.querySelectorAll("button").forEach((btn) => {
          btn.disabled = true;
        });
        const msg = RATING_THANKYOUS[Math.floor(Math.random() * RATING_THANKYOUS.length)];
        if (ratingThankYouEl) {
          ratingThankYouEl.textContent = msg;
          ratingThankYouEl.classList.remove("hidden");
        }
        const freezeMs = 2500 + Math.random() * 1000;
        setTimeout(() => {
          rootNode.remove();
          if (onCloseCallback) onCloseCallback();
        }, freezeMs);
        return;
      }

      if (template.isStrictTerms || template.isIdleContinue) {
        if (actionBtn.disabled) return;
        rootNode.remove();
        if (onCloseCallback) onCloseCallback();
        showMessage(template.quip, false);
        return;
      }

      if (template.isFakeCloseTrap) {
        if (template.patienceCost) dropPatience(template.patienceCost);
        spawnPopupAd(true, true);
        showMessage(template.quip, true);
        return;
      }

      if (template.isBatteryModal && batteryFlash) {
        if (template.patienceCost) dropPatience(template.patienceCost);
        batteryFlash.textContent = "Charging failed: incompatible aura";
        showMessage(template.quip, true);
        setTimeout(() => {
          batteryFlash.textContent = "";
        }, 2500);
        return;
      }

      if (template.isSpinWheel && wheelDisc) {
        if (wheelSpinning) return;
        wheelSpinning = true;
        actionBtn.disabled = true;
        wheelSpins += 1;
        // Wedge 4 ("Extra Pop-Up Ad") spans 270deg..360deg; +45deg aligns its center (315deg) to 0deg pointer
        const targetDeg = wheelSpins * 1800 + 45;
        wheelDisc.style.transform = `rotate(${targetDeg}deg)`;
        setTimeout(() => {
          wheelSpinning = false;
          actionBtn.disabled = false;
          if (template.patienceCost) dropPatience(template.patienceCost);
          spawnPopupAd(true, true);
          showMessage(template.quip, true);
        }, 2200);
        return;
      }

      if (progressFill) {
        progressFill.style.width = "99%";
      }
      if (template.patienceCost) {
        dropPatience(template.patienceCost);
      }
      showMessage(template.quip, true);
    });

    if (template.isRatingModal) {
      ratingArenaEl = document.createElement("div");
      ratingArenaEl.className = "rating-submit-arena";
      ratingArenaEl.appendChild(actionBtn);
      bodyEl.appendChild(ratingArenaEl);

      ratingThankYouEl = document.createElement("div");
      ratingThankYouEl.className = "rating-thankyou-banner hidden";
      bodyEl.appendChild(ratingThankYouEl);
    } else {
      bodyEl.appendChild(actionBtn);
    }
    adEl.appendChild(titlebar);
    adEl.appendChild(bodyEl);
    if (isFakeClose) {
      adEl.appendChild(closeBtn);
    }

    // Click-only dodging on the close button (NO hover dodging)
    closeBtn.addEventListener("click", () => {
      if (template.isMandatoryClose) {
        showMessage("Feedback is mandatory. Please submit 5 stars.", true);
        return;
      }
      if (dodgeCount < maxDodges) {
        dodgeCount += 1;
        closeBtn.dataset.dodges = String(dodgeCount);
        closeBtn.classList.add("dodging");

        const pos = pickClearDodgePosition(adEl, closeBtn, 8, 6, 70);
        closeBtn.style.left = `${pos.left}px`;
        closeBtn.style.top = `${pos.top}px`;
        return;
      }

      rootNode.remove();
      if (onCloseCallback) onCloseCallback();
    });

    return { rootNode, adEl };
  }

  let lastIdlePopupAt = 0;

  function pickNonOverlappingPopupPosition(adEl, layer, adW, adH, preferredSide) {
    const existingRects = Array.from(
      layer.querySelectorAll(".fake-ad:not(.page-wide-ppu):not(.idle-pause-ppu)")
    )
      .filter((el) => el !== adEl)
      .map((el) => el.getBoundingClientRect());

    const maxX = Math.max(10, window.innerWidth - adW - 10);
    const maxY = Math.max(44, window.innerHeight - adH - 10);
    const buffer = 12;

    const isFree = (x, y) => {
      const left = x - buffer;
      const right = x + adW + buffer;
      const top = y - buffer;
      const bottom = y + adH + buffer;
      return existingRects.every(
        (r) => right <= r.left || left >= r.right || bottom <= r.top || top >= r.bottom
      );
    };

    const loginCard = document.querySelector(".login-card");
    const cardRect = loginCard ? loginCard.getBoundingClientRect() : null;

    const sampleSide = (side, attempts) => {
      for (let i = 0; i < attempts; i += 1) {
        let minX = 10;
        let rangeMaxX = maxX;
        if (side === "left" && cardRect) {
          rangeMaxX = Math.max(10, cardRect.left - adW - 14);
        } else if (side === "right" && cardRect) {
          minX = Math.min(maxX, cardRect.right + 14);
        }
        const x = Math.round(minX + Math.random() * Math.max(1, rangeMaxX - minX));
        const y = Math.round(48 + Math.random() * Math.max(1, maxY - 48));
        if (isFree(x, y)) return { x, y };
      }
      return null;
    };

    if (preferredSide) {
      const primary = sampleSide(preferredSide, 25);
      if (primary) return primary;
      const otherSide = preferredSide === "left" ? "right" : "left";
      const secondary = sampleSide(otherSide, 20);
      if (secondary) return secondary;
    }

    // Open-space random search (top/bottom/anywhere in viewport)
    for (let i = 0; i < 35; i += 1) {
      const x = Math.round(10 + Math.random() * Math.max(1, maxX - 10));
      const y = Math.round(44 + Math.random() * Math.max(1, maxY - 44));
      if (isFree(x, y)) return { x, y };
    }

    // Deterministic grid scan fallback; pick first free or least-overlapping spot
    let bestSpot = { x: 10, y: 44 };
    let bestOverlapArea = Infinity;
    const cols = 8;
    const rows = 6;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = Math.round(10 + ((maxX - 10) * c) / Math.max(1, cols - 1));
        const y = Math.round(44 + ((maxY - 44) * r) / Math.max(1, rows - 1));
        if (isFree(x, y)) return { x, y };

        let overlapArea = 0;
        existingRects.forEach((rect) => {
          const ox = Math.max(0, Math.min(x + adW + buffer, rect.right) - Math.max(x - buffer, rect.left));
          const oy = Math.max(0, Math.min(y + adH + buffer, rect.bottom) - Math.max(y - buffer, rect.top));
          overlapArea += ox * oy;
        });
        if (overlapArea < bestOverlapArea) {
          bestOverlapArea = overlapArea;
          bestSpot = { x, y };
        }
      }
    }

    return bestSpot;
  }

  function spawnPopupAd(forceStandard, bypassBlockingOverlay, preferredSide) {
    if (appState.calmMode || appState.konamiPretty) return;

    const layer = getEl("popup-ad-layer");
    if (!layer) return;

    // Do not spawn periodic pop-ups while a page-wide modal or idle-pause overlay is open
    const hasBlockingOverlay = Boolean(
      layer.querySelector(".page-wide-ppu, .idle-pause-ppu, .page-wide-backdrop")
    );
    if (hasBlockingOverlay && !bypassBlockingOverlay) return;

    // Cap total active floating pop-ups at 8 max so carried-over + 2 new stage ads fit
    const floatingCount = layer.querySelectorAll(".fake-ad:not(.page-wide-ppu):not(.idle-pause-ppu)").length;
    if (floatingCount >= 8) return;

    const allowPageWide = !forceStandard && !hasBlockingOverlay && Math.random() < 0.25;
    const template = nextPopupTemplate(allowPageWide);
    const { rootNode, adEl } = buildPopupElement(template);

    layer.appendChild(rootNode);

    if (!template.isPageWide) {
      const adWidth = preferredSide ? Math.round(255 + Math.random() * 45) : Math.round(260 + Math.random() * 80);
      adEl.style.width = `${adWidth}px`;

      const adW = adEl.offsetWidth || adWidth;
      const adH = adEl.offsetHeight || 180;
      const pos = pickNonOverlappingPopupPosition(adEl, layer, adW, adH, preferredSide);
      const tilt = (Math.random() * 6 - 3).toFixed(1);

      adEl.style.left = `${pos.x}px`;
      adEl.style.top = `${pos.y}px`;
      adEl.style.transform = `rotate(${tilt}deg)`;
    }
  }

  function ensureStageSidePopups() {
    if (appState.calmMode || appState.konamiPretty) return;
    const layer = getEl("popup-ad-layer");
    if (!layer) return;

    spawnPopupAd(true, false, "left");
    spawnPopupAd(true, false, "right");
  }

  function scheduleNextPopup() {
    clearTimeout(appState.timers.popupSpawn);
    const delayMs = 40000 + Math.random() * 15000;
    appState.timers.popupSpawn = setTimeout(() => {
      if (!appState.calmMode && !appState.konamiPretty) {
        spawnPopupAd(false);
      }
      scheduleNextPopup();
    }, delayMs);
  }

  function scheduleInitialPopups() {
    clearTimeout(appState.timers.popupInit1);
    clearTimeout(appState.timers.popupInit2);
  }

  function resetIdlePopupTimer() {
    clearTimeout(appState.timers.idlePopup);
    appState.timers.idlePopup = setTimeout(() => {
      if (appState.calmMode || appState.konamiPretty) {
        resetIdlePopupTimer();
        return;
      }
      const layer = getEl("popup-ad-layer");
      if (!layer) return;

      const hasBlockingOverlay = Boolean(
        layer.querySelector(".page-wide-ppu, .idle-pause-ppu, .page-wide-backdrop")
      );
      if (hasBlockingOverlay || Date.now() - lastIdlePopupAt < 25000) {
        resetIdlePopupTimer();
        return;
      }

      lastIdlePopupAt = Date.now();
      const { rootNode } = buildPopupElement(IDLE_PAUSE_TEMPLATE, () => {
        lastIdlePopupAt = Date.now();
        resetIdlePopupTimer();
      });
      layer.appendChild(rootNode);
    }, 5000);
  }

  function scheduleRatingPopup(customDelayMs) {
    clearTimeout(appState.timers.ratingPopup);
    if (appState.ratingPopupShown) return;
    const delayMs = typeof customDelayMs === "number" ? customDelayMs : 15000 + Math.random() * 20000;
    appState.timers.ratingPopup = setTimeout(() => {
      if (appState.ratingPopupShown) return;
      const layer = getEl("popup-ad-layer");
      const hasBlockingOverlay = Boolean(
        layer && layer.querySelector(".page-wide-ppu, .idle-pause-ppu, .page-wide-backdrop")
      );
      if (appState.calmMode || appState.konamiPretty || !layer || hasBlockingOverlay) {
        scheduleRatingPopup(4000);
        return;
      }
      appState.ratingPopupShown = true;
      const { rootNode } = buildPopupElement(RATING_MODAL_TEMPLATE);
      layer.appendChild(rootNode);
    }, delayMs);
  }

  // Gag: Randomized fake ad popups & hostile cookie banner
  function initFakeAdsAndCookies() {
    popupQueue = shuffleArray(POPUP_TEMPLATES);
    scheduleInitialPopups();
    scheduleNextPopup();
    scheduleRatingPopup();
    resetIdlePopupTimer();

    ["mousemove", "keydown", "click"].forEach((evtName) => {
      document.addEventListener(evtName, resetIdlePopupTimer, { passive: true });
    });

    const acceptBtn = getEl("cookie-accept-btn");
    const rejectBtn = getEl("cookie-reject-btn");
    const banner = getEl("cookie-banner");

    if (acceptBtn && banner) {
      acceptBtn.addEventListener("click", () => {
        banner.classList.add("hidden");
        showMessage("Cookies accepted! Thank you for donating your digital aura.", false);
      });
    }

    if (rejectBtn && banner) {
      rejectBtn.addEventListener("click", () => {
        banner.classList.remove("shake-once");
        void banner.offsetWidth;
        banner.classList.add("shake-once");
        showMessage("That giant REJECT button is purely decorative. Look closely for 'accept'.", true);
      });
    }
  }

  // Gag: Sarcastic Live Support Bot
  function initSupportBot() {
    const toggleBtn = getEl("support-toggle-btn");
    const bodyEl = getEl("support-body");
    const askBtn = getEl("support-ask-btn");
    const msgEl = getEl("support-msg");

    if (toggleBtn && bodyEl) {
      toggleBtn.addEventListener("click", () => {
        bodyEl.classList.toggle("hidden");
      });
    }

    if (askBtn && msgEl) {
      askBtn.addEventListener("click", () => {
        appState.supportIndex = (appState.supportIndex + 1) % SUPPORT_QUIPS.length;
        msgEl.textContent = SUPPORT_QUIPS[appState.supportIndex];
      });
    }
  }

  /* ========================================================================
     11. FULL RESET FUNCTION (REQUIRED BY GUARDRAILS)
     ======================================================================== */
  function resetAll() {
    clearTimeout(appState.timers.ruleContradict);
    clearTimeout(appState.timers.ruleResolve);
    clearTimeout(appState.timers.konami);
    clearTimeout(appState.timers.glitchRestore);
    clearTimeout(appState.timers.popupSpawn);
    clearTimeout(appState.timers.popupInit1);
    clearTimeout(appState.timers.popupInit2);
    clearTimeout(appState.timers.idlePopup);
    clearTimeout(appState.timers.ratingPopup);
    clearInterval(appState.timers.slotSpin);
    clearInterval(appState.timers.loader);
    cancelAnimationFrame(appState.timers.confettiRaf);

    const canvas = getEl("confetti-canvas");
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    appState.currentStage = 1;
    appState.startTimeMs = Date.now();
    appState.patience = 100;
    appState.username = "";
    appState.lastScrambled = "";
    appState.kbShift = false;
    appState.password = "";
    appState.slotIndex = 0;
    appState.slotSpinning = false;
    appState.unlockedPasswordRule = 1;
    appState.dodges = 0;
    appState.captchaAttempts = 0;
    appState.captchaSelected = [];
    appState.age = 5;
    appState.sliderDragging = false;
    appState.stageAttempts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    document.body.classList.remove("extra-worse");
    const meter = getEl("frustration-meter");
    if (meter) meter.textContent = "Patience Left: 100%";

    const userField = getEl("username-input");
    if (userField) userField.value = "";
    const pwField = getEl("password-readonly");
    if (pwField) pwField.value = "";

    const kbBox = getEl("mouse-keyboard");
    if (kbBox) kbBox.classList.add("hidden");
    const shiftBtn = getEl("kb-shift-btn");
    if (shiftBtn) {
      shiftBtn.classList.remove("active");
      shiftBtn.setAttribute("aria-pressed", "false");
    }
    buildMouseKeyboard();
    syncUsernameDisplay();
    syncPasswordField();

    const popupLayer = getEl("popup-ad-layer");
    if (popupLayer) popupLayer.innerHTML = "";
    lastIdlePopupAt = 0;
    appState.ratingPopupShown = false;
    popupQueue = shuffleArray(POPUP_TEMPLATES);
    scheduleInitialPopups();
    scheduleNextPopup();
    scheduleRatingPopup();
    resetIdlePopupTimer();

    const cookieBanner = getEl("cookie-banner");
    if (cookieBanner) cookieBanner.classList.remove("hidden");

    goToStage(1);
  }

  /* ========================================================================
     12. BOOTSTRAP APPLICATION
     ======================================================================== */
  initStage1();
  initStage2();
  initStage3();
  initStage4();
  initStage5();
  initStage6();

  initLaggyCursor();
  initButtonSpinnerDelay();
  initTabTitleChaos();
  initRandomGlitches();
  initFakeContextMenu();
  initKonamiEasterEgg();
  initDevPanel();
  initPatienceTimer();
  initCalmModeShortcut();
  initFakeAdsAndCookies();
  initSupportBot();

  goToStage(1);
});
