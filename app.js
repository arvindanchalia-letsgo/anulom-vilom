(function () {
  "use strict";

  var settingsKey = "anulom-vilom-settings";
  var usersKey = "anulom-vilom-users";
  var activeUserKey = "anulom-vilom-active-user";
  var phaseTemplates = [
    { type: "inhale", nostril: "left", title: "Inhale", instruction: "Inhale through left nostril" },
    { type: "hold", nostril: "hold", title: "Hold", instruction: "Hold gently" },
    { type: "exhale", nostril: "right", title: "Exhale", instruction: "Exhale through right nostril" },
    { type: "inhale", nostril: "right", title: "Inhale", instruction: "Inhale through right nostril" },
    { type: "hold", nostril: "hold", title: "Hold", instruction: "Hold gently" },
    { type: "exhale", nostril: "left", title: "Exhale", instruction: "Exhale through left nostril" }
  ];

  var elements = {
    views: Array.prototype.slice.call(document.querySelectorAll(".app-view")),
    navButtons: Array.prototype.slice.call(document.querySelectorAll("[data-view-target]")),
    accountRequiredButtons: Array.prototype.slice.call(document.querySelectorAll(".requires-account")),
    accountChip: document.getElementById("accountChip"),
    activeUserName: document.getElementById("activeUserName"),
    signOutButton: document.getElementById("signOutButton"),
    accountForm: document.getElementById("accountForm"),
    accountName: document.getElementById("accountName"),
    accountEmail: document.getElementById("accountEmail"),
    dailyGoal: document.getElementById("dailyGoal"),
    signInButton: document.getElementById("signInButton"),
    accountMessage: document.getElementById("accountMessage"),
    practiceNotice: document.getElementById("practiceNotice"),
    landingTodayMinutes: document.getElementById("landingTodayMinutes"),
    landingStreak: document.getElementById("landingStreak"),
    totalPractice: document.getElementById("totalPractice"),
    totalSessions: document.getElementById("totalSessions"),
    totalCycles: document.getElementById("totalCycles"),
    currentStreak: document.getElementById("currentStreak"),
    dailyGoalLabel: document.getElementById("dailyGoalLabel"),
    weeklyChart: document.getElementById("weeklyChart"),
    sessionList: document.getElementById("sessionList"),
    lastPracticeDate: document.getElementById("lastPracticeDate"),
    elapsedTime: document.getElementById("elapsedTime"),
    remainingTime: document.getElementById("remainingTime"),
    cycleCount: document.getElementById("cycleCount"),
    phaseName: document.getElementById("phaseName"),
    phaseCountdown: document.getElementById("phaseCountdown"),
    nostrilInstruction: document.getElementById("nostrilInstruction"),
    sessionProgressFill: document.getElementById("sessionProgressFill"),
    breathStage: document.getElementById("breathStage"),
    breathOrb: document.getElementById("breathOrb"),
    startPauseButton: document.getElementById("startPauseButton"),
    startPauseLabel: document.getElementById("startPauseLabel"),
    resetButton: document.getElementById("resetButton"),
    cycleDuration: document.getElementById("cycleDuration"),
    cyclePattern: document.getElementById("cyclePattern"),
    form: document.getElementById("settingsForm"),
    inhaleDuration: document.getElementById("inhaleDuration"),
    holdDuration: document.getElementById("holdDuration"),
    exhaleDuration: document.getElementById("exhaleDuration"),
    sessionLength: document.getElementById("sessionLength"),
    soundEnabled: document.getElementById("soundEnabled"),
    voiceEnabled: document.getElementById("voiceEnabled"),
    hapticsEnabled: document.getElementById("hapticsEnabled")
  };

  var state = {
    isRunning: false,
    startedAt: 0,
    accumulatedMs: 0,
    lastFrame: 0,
    currentPhaseIndex: -1,
    completedCycles: 0,
    audioContext: null,
    activeUserId: localStorage.getItem(activeUserKey) || "",
    currentView: "landingView"
  };

  function clampNumber(value, min, max, fallback) {
    var parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    return Math.min(max, Math.max(min, Math.round(parsed)));
  }

  function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function makeUserId(email) {
    return normalizeEmail(email).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function loadUsers() {
    try {
      var users = JSON.parse(localStorage.getItem(usersKey) || "[]");
      return Array.isArray(users) ? users : [];
    } catch (error) {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(usersKey, JSON.stringify(users));
  }

  function getActiveUser() {
    var users = loadUsers();
    return users.find(function (user) {
      return user.id === state.activeUserId;
    }) || null;
  }

  function updateActiveUser(updatedUser) {
    var users = loadUsers();
    var nextUsers = users.map(function (user) {
      return user.id === updatedUser.id ? updatedUser : user;
    });
    saveUsers(nextUsers);
  }

  function formatMinutes(seconds) {
    var minutes = Math.round(seconds / 60);
    return minutes + " min";
  }

  function formatDateKey(date) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  }

  function getDayLabel(date) {
    return date.toLocaleDateString(undefined, { weekday: "short" });
  }

  function getSessionsByDay(sessions) {
    return sessions.reduce(function (days, session) {
      days[session.dateKey] = (days[session.dateKey] || 0) + session.seconds;
      return days;
    }, {});
  }

  function calculateStreak(sessions) {
    var days = getSessionsByDay(sessions);
    var cursor = new Date();
    var streak = 0;

    while (days[formatDateKey(cursor)]) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    return streak;
  }

  function calculateStats(user) {
    var sessions = user ? user.sessions || [] : [];
    var totalSeconds = sessions.reduce(function (sum, session) {
      return sum + session.seconds;
    }, 0);
    var totalCycles = sessions.reduce(function (sum, session) {
      return sum + session.cycles;
    }, 0);
    var todayKey = formatDateKey(new Date());
    var todaySeconds = sessions.reduce(function (sum, session) {
      return session.dateKey === todayKey ? sum + session.seconds : sum;
    }, 0);

    return {
      totalSeconds: totalSeconds,
      totalCycles: totalCycles,
      todaySeconds: todaySeconds,
      sessions: sessions,
      streak: calculateStreak(sessions)
    };
  }

  function loadSettings() {
    var defaults = {
      inhaleDuration: 4,
      holdDuration: 2,
      exhaleDuration: 6,
      sessionLength: 10,
      soundEnabled: true,
      voiceEnabled: false,
      hapticsEnabled: true
    };

    try {
      var saved = JSON.parse(localStorage.getItem(settingsKey) || "{}");
      return Object.assign(defaults, saved);
    } catch (error) {
      return defaults;
    }
  }

  function readSettings() {
    return {
      inhaleDuration: clampNumber(elements.inhaleDuration.value, 1, 60, 4),
      holdDuration: clampNumber(elements.holdDuration.value, 0, 60, 2),
      exhaleDuration: clampNumber(elements.exhaleDuration.value, 1, 60, 6),
      sessionLength: clampNumber(elements.sessionLength.value, 1, 120, 10),
      soundEnabled: elements.soundEnabled.checked,
      voiceEnabled: elements.voiceEnabled.checked,
      hapticsEnabled: elements.hapticsEnabled.checked
    };
  }

  function applySettings(settings) {
    elements.inhaleDuration.value = settings.inhaleDuration;
    elements.holdDuration.value = settings.holdDuration;
    elements.exhaleDuration.value = settings.exhaleDuration;
    elements.sessionLength.value = settings.sessionLength;
    elements.soundEnabled.checked = settings.soundEnabled;
    elements.voiceEnabled.checked = settings.voiceEnabled;
    elements.hapticsEnabled.checked = settings.hapticsEnabled;
  }

  function saveSettings() {
    localStorage.setItem(settingsKey, JSON.stringify(readSettings()));
  }

  function buildPhases(settings) {
    return phaseTemplates
      .map(function (phase) {
        var duration = settings[phase.type + "Duration"];
        return Object.assign({}, phase, { duration: duration });
      })
      .filter(function (phase) {
        return phase.duration > 0;
      });
  }

  function getCycleDuration(settings) {
    return settings.inhaleDuration * 2 + settings.exhaleDuration * 2 + settings.holdDuration * 2;
  }

  function formatTime(totalSeconds) {
    var safeSeconds = Math.max(0, Math.ceil(totalSeconds));
    var minutes = Math.floor(safeSeconds / 60);
    var seconds = safeSeconds % 60;
    return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  }

  function locatePhase(elapsedSeconds, phases) {
    var cycleDuration = phases.reduce(function (sum, phase) {
      return sum + phase.duration;
    }, 0);
    var cyclePosition = elapsedSeconds % cycleDuration;
    var cursor = 0;

    for (var index = 0; index < phases.length; index += 1) {
      var phase = phases[index];
      if (cyclePosition < cursor + phase.duration) {
        return {
          index: index,
          phase: phase,
          elapsedInPhase: cyclePosition - cursor,
          cycleDuration: cycleDuration
        };
      }
      cursor += phase.duration;
    }

    return {
      index: phases.length - 1,
      phase: phases[phases.length - 1],
      elapsedInPhase: phases[phases.length - 1].duration,
      cycleDuration: cycleDuration
    };
  }

  function ensureAudioContext() {
    if (!state.audioContext) {
      var AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      if (AudioContextConstructor) {
        state.audioContext = new AudioContextConstructor();
      }
    }

    if (state.audioContext && state.audioContext.state === "suspended") {
      state.audioContext.resume();
    }
  }

  function playTone(phaseType) {
    var settings = readSettings();
    if (!settings.soundEnabled) {
      return;
    }

    ensureAudioContext();
    if (!state.audioContext) {
      return;
    }

    var frequency = phaseType === "inhale" ? 520 : phaseType === "hold" ? 660 : 390;
    var now = state.audioContext.currentTime;
    var oscillator = state.audioContext.createOscillator();
    var gain = state.audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    oscillator.connect(gain);
    gain.connect(state.audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.36);
  }

  function speakCue(text) {
    var settings = readSettings();
    if (!settings.voiceEnabled || !("speechSynthesis" in window)) {
      return;
    }

    window.speechSynthesis.cancel();
    var utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.86;
    utterance.pitch = 0.92;
    window.speechSynthesis.speak(utterance);
  }

  function pulseHaptics() {
    var settings = readSettings();
    if (settings.hapticsEnabled && "vibrate" in navigator) {
      navigator.vibrate(60);
    }
  }

  function cuePhase(phase) {
    playTone(phase.type);
    speakCue(phase.instruction);
    pulseHaptics();
  }

  function showView(viewId) {
    if ((viewId === "dashboardView" || viewId === "practiceView") && !getActiveUser() && viewId === "dashboardView") {
      viewId = "authView";
      elements.accountMessage.textContent = "Create an account first to see your dashboard.";
    }

    state.currentView = viewId;
    elements.views.forEach(function (view) {
      view.classList.toggle("is-active", view.id === viewId);
    });
    elements.navButtons.forEach(function (button) {
      button.classList.toggle("is-active", button.dataset.viewTarget === viewId);
    });
    renderAccountState();
    renderDashboard();
  }

  function renderAccountState() {
    var user = getActiveUser();
    var hasUser = Boolean(user);
    elements.accountChip.hidden = !hasUser;
    elements.accountRequiredButtons.forEach(function (button) {
      button.disabled = !hasUser && button.dataset.viewTarget === "dashboardView";
    });
    elements.practiceNotice.hidden = hasUser;

    if (hasUser) {
      elements.activeUserName.textContent = user.name;
      elements.dailyGoal.value = user.dailyGoalMinutes;
    }
  }

  function renderWeeklyChart(user) {
    var sessions = user ? user.sessions || [] : [];
    var dayTotals = getSessionsByDay(sessions);
    var goalSeconds = (user ? user.dailyGoalMinutes : 10) * 60;
    var days = [];

    for (var index = 6; index >= 0; index -= 1) {
      var date = new Date();
      date.setDate(date.getDate() - index);
      var key = formatDateKey(date);
      var seconds = dayTotals[key] || 0;
      var percent = Math.min(100, Math.round(seconds / goalSeconds * 100));
      days.push({
        label: getDayLabel(date),
        minutes: Math.round(seconds / 60),
        percent: percent
      });
    }

    elements.weeklyChart.innerHTML = days.map(function (day) {
      return [
        '<div class="day-bar" title="' + day.minutes + ' minutes">',
        '<div class="bar-track"><div class="bar-fill" style="height: ' + day.percent + '%"></div></div>',
        '<span>' + day.label + '</span>',
        "</div>"
      ].join("");
    }).join("");
  }

  function renderSessionList(user) {
    var sessions = user ? user.sessions || [] : [];
    var recentSessions = sessions.slice().sort(function (a, b) {
      return new Date(b.completedAt) - new Date(a.completedAt);
    }).slice(0, 6);

    if (!recentSessions.length) {
      elements.sessionList.innerHTML = '<p class="empty-state">Complete a practice to save your first session.</p>';
      elements.lastPracticeDate.textContent = "No sessions yet";
      return;
    }

    elements.lastPracticeDate.textContent = new Date(recentSessions[0].completedAt).toLocaleDateString();
    elements.sessionList.innerHTML = recentSessions.map(function (session) {
      var completedAt = new Date(session.completedAt);
      return [
        '<article class="session-item">',
        '<strong>' + formatMinutes(session.seconds) + ' practice</strong>',
        '<span>' + completedAt.toLocaleDateString() + " at " + completedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + '</span>',
        '<span>' + session.cycles + ' cycles completed</span>',
        "</article>"
      ].join("");
    }).join("");
  }

  function renderDashboard() {
    var user = getActiveUser();
    var stats = calculateStats(user);
    var goal = user ? user.dailyGoalMinutes : 10;

    elements.landingTodayMinutes.textContent = formatMinutes(stats.todaySeconds);
    elements.landingStreak.textContent = stats.streak + (stats.streak === 1 ? " day" : " days");
    elements.totalPractice.textContent = formatMinutes(stats.totalSeconds);
    elements.totalSessions.textContent = String(stats.sessions.length);
    elements.totalCycles.textContent = String(stats.totalCycles);
    elements.currentStreak.textContent = stats.streak + (stats.streak === 1 ? " day" : " days");
    elements.dailyGoalLabel.textContent = "Goal: " + goal + " min";
    renderWeeklyChart(user);
    renderSessionList(user);
  }

  function createOrUpdateAccount(event) {
    event.preventDefault();
    var name = elements.accountName.value.trim();
    var email = normalizeEmail(elements.accountEmail.value);
    var goal = clampNumber(elements.dailyGoal.value, 1, 180, 10);

    if (!name || !email) {
      elements.accountMessage.textContent = "Add your name and email to continue.";
      return;
    }

    var users = loadUsers();
    var userId = makeUserId(email);
    var existing = users.find(function (user) {
      return user.id === userId;
    });

    if (existing) {
      existing.name = name;
      existing.dailyGoalMinutes = goal;
      elements.accountMessage.textContent = "Account updated and signed in.";
    } else {
      users.push({
        id: userId,
        name: name,
        email: email,
        dailyGoalMinutes: goal,
        createdAt: new Date().toISOString(),
        sessions: []
      });
      elements.accountMessage.textContent = "Account created. Your practices will now be saved.";
    }

    saveUsers(users);
    state.activeUserId = userId;
    localStorage.setItem(activeUserKey, userId);
    showView("dashboardView");
  }

  function signIn() {
    var email = normalizeEmail(elements.accountEmail.value);
    var userId = makeUserId(email);
    var user = loadUsers().find(function (candidate) {
      return candidate.id === userId;
    });

    if (!user) {
      elements.accountMessage.textContent = "No local account found for that email.";
      return;
    }

    state.activeUserId = user.id;
    localStorage.setItem(activeUserKey, user.id);
    elements.accountName.value = user.name;
    elements.dailyGoal.value = user.dailyGoalMinutes;
    elements.accountMessage.textContent = "Signed in.";
    showView("dashboardView");
  }

  function signOut() {
    resetSession();
    state.activeUserId = "";
    localStorage.removeItem(activeUserKey);
    elements.accountMessage.textContent = "";
    showView("landingView");
  }

  function saveCompletedSession(settings, elapsedSeconds, cycles) {
    var user = getActiveUser();
    if (!user) {
      return;
    }

    var completedAt = new Date();
    user.sessions = user.sessions || [];
    user.sessions.push({
      id: String(completedAt.getTime()),
      completedAt: completedAt.toISOString(),
      dateKey: formatDateKey(completedAt),
      seconds: Math.round(elapsedSeconds),
      cycles: cycles,
      settings: {
        inhaleDuration: settings.inhaleDuration,
        holdDuration: settings.holdDuration,
        exhaleDuration: settings.exhaleDuration,
        sessionLength: settings.sessionLength
      }
    });
    updateActiveUser(user);
    renderDashboard();
  }

  function updateSummary() {
    var settings = readSettings();
    var duration = getCycleDuration(settings);
    elements.cycleDuration.textContent = duration + " sec";
    elements.remainingTime.textContent = formatTime(settings.sessionLength * 60 - getElapsedSeconds());
    elements.cyclePattern.textContent = settings.holdDuration > 0
      ? "Left inhale, hold, right exhale, right inhale, hold, left exhale."
      : "Left inhale, right exhale, right inhale, left exhale.";
  }

  function getElapsedSeconds() {
    var elapsedMs = state.accumulatedMs;
    if (state.isRunning) {
      elapsedMs += performance.now() - state.startedAt;
    }
    return elapsedMs / 1000;
  }

  function render() {
    var settings = readSettings();
    var phases = buildPhases(settings);
    var sessionSeconds = settings.sessionLength * 60;
    var elapsedSeconds = Math.min(getElapsedSeconds(), sessionSeconds);
    var phaseInfo = locatePhase(elapsedSeconds, phases);
    var remainingInPhase = phaseInfo.phase.duration - phaseInfo.elapsedInPhase;
    var phaseProgress = Math.min(1, Math.max(0, phaseInfo.elapsedInPhase / phaseInfo.phase.duration));
    var scale = phaseInfo.phase.type === "inhale"
      ? 0.72 + phaseProgress * 0.28
      : phaseInfo.phase.type === "exhale"
        ? 1 - phaseProgress * 0.28
        : 1;

    state.completedCycles = Math.floor(elapsedSeconds / phaseInfo.cycleDuration);
    elements.elapsedTime.textContent = formatTime(elapsedSeconds);
    elements.remainingTime.textContent = formatTime(sessionSeconds - elapsedSeconds);
    elements.cycleCount.textContent = String(state.completedCycles);
    elements.phaseName.textContent = phaseInfo.phase.title;
    elements.nostrilInstruction.textContent = phaseInfo.phase.instruction;
    elements.phaseCountdown.textContent = String(Math.max(1, Math.ceil(remainingInPhase))).padStart(2, "0");
    elements.sessionProgressFill.style.width = (elapsedSeconds / sessionSeconds * 100).toFixed(2) + "%";
    elements.breathOrb.style.transform = "scale(" + scale.toFixed(3) + ")";

    elements.breathStage.classList.toggle("is-inhale", phaseInfo.phase.type === "inhale");
    elements.breathStage.classList.toggle("is-hold", phaseInfo.phase.type === "hold");
    elements.breathStage.classList.toggle("is-exhale", phaseInfo.phase.type === "exhale");

    if (phaseInfo.index !== state.currentPhaseIndex && state.isRunning) {
      state.currentPhaseIndex = phaseInfo.index;
      cuePhase(phaseInfo.phase);
    }

    if (state.isRunning && elapsedSeconds >= sessionSeconds) {
      finishSession();
      return;
    }

    if (state.isRunning) {
      state.lastFrame = requestAnimationFrame(render);
    }
  }

  function startSession() {
    saveSettings();
    ensureAudioContext();
    if (state.accumulatedMs >= readSettings().sessionLength * 60 * 1000) {
      state.accumulatedMs = 0;
    }
    state.isRunning = true;
    state.startedAt = performance.now();
    state.currentPhaseIndex = -1;
    document.body.classList.add("is-running");
    elements.startPauseLabel.textContent = "Pause";
    elements.startPauseButton.setAttribute("aria-label", "Pause session");
    render();
  }

  function pauseSession() {
    state.accumulatedMs += performance.now() - state.startedAt;
    state.isRunning = false;
    cancelAnimationFrame(state.lastFrame);
    document.body.classList.remove("is-running");
    elements.startPauseLabel.textContent = "Resume";
    elements.startPauseButton.setAttribute("aria-label", "Resume session");
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    render();
  }

  function finishSession() {
    var settings = readSettings();
    var sessionSeconds = settings.sessionLength * 60;
    state.accumulatedMs = sessionSeconds * 1000;
    state.isRunning = false;
    cancelAnimationFrame(state.lastFrame);
    document.body.classList.remove("is-running");
    elements.startPauseLabel.textContent = "Start";
    elements.startPauseButton.setAttribute("aria-label", "Start session");
    saveCompletedSession(settings, sessionSeconds, state.completedCycles);
    playTone("hold");
    speakCue("Session complete");
    pulseHaptics();
    render();
  }

  function resetSession() {
    state.isRunning = false;
    state.accumulatedMs = 0;
    state.startedAt = 0;
    state.currentPhaseIndex = -1;
    cancelAnimationFrame(state.lastFrame);
    document.body.classList.remove("is-running");
    elements.startPauseLabel.textContent = "Start";
    elements.startPauseButton.setAttribute("aria-label", "Start session");
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    render();
  }

  elements.navButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      showView(button.dataset.viewTarget);
    });
  });

  elements.accountForm.addEventListener("submit", createOrUpdateAccount);
  elements.signInButton.addEventListener("click", signIn);
  elements.signOutButton.addEventListener("click", signOut);

  elements.startPauseButton.addEventListener("click", function () {
    if (state.isRunning) {
      pauseSession();
    } else {
      startSession();
    }
  });

  elements.resetButton.addEventListener("click", resetSession);

  elements.form.addEventListener("input", function () {
    saveSettings();
    updateSummary();
    if (!state.isRunning) {
      state.accumulatedMs = Math.min(state.accumulatedMs, readSettings().sessionLength * 60 * 1000);
      render();
    }
  });

  applySettings(loadSettings());
  updateSummary();
  renderAccountState();
  renderDashboard();
  render();
})();
