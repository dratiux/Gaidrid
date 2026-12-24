// js/focus-timer.js — pure focus-timer rules shared by the new-tab page.
// The page owns chrome.alarms and DOM updates; these functions keep the
// arithmetic, labels and state transitions deterministic and unit-testable.

const FOCUS_DURATIONS = [15, 25, 50];
const FOCUS_BREAK_MIN = 5;

function focusDurationSeconds(minutes) {
  const m = FOCUS_DURATIONS.indexOf(Number(minutes)) !== -1 ? Number(minutes) : 25;
  return m * 60;
}

function focusSecondsLeft(endsAt, nowMs) {
  if (!endsAt || !Number.isFinite(endsAt)) return 0;
  return Math.max(0, Math.round((endsAt - nowMs) / 1000));
}

function focusFormatClock(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function focusButtonLabel(running, started, mode) {
  if (running) return 'pause';
  if (mode === 'break') return 'resume';
  return started ? 'resume' : 'start';
}

function focusFinishState(mode, durationMin, nowMs) {
  const doneFocus = mode === 'focus';
  const nextMode = doneFocus ? 'break' : 'focus';
  const nextSeconds = doneFocus ? FOCUS_BREAK_MIN * 60 : focusDurationSeconds(durationMin);
  return {
    mode: nextMode,
    endsAt: doneFocus ? nowMs + nextSeconds * 1000 : 0,
    running: doneFocus,
    doneFocus: doneFocus,
    message: doneFocus ? 'pomo_focus_done' : 'pomo_break_done'
  };
}

function focusSkipBreak(minutes) {
  return { mode: 'focus', endsAt: 0, running: false, seconds: focusDurationSeconds(minutes) };
}

// Returns the restored timer state from persisted fields. An expired running
// session is reported as finished so the page can credit it exactly once.
function focusRestore(session, nowMs) {
  const duration = FOCUS_DURATIONS.indexOf(Number(session.pomoDuration)) !== -1
    ? Number(session.pomoDuration) : 25;
  const endsAt = Number(session.pomoEndsAt) || 0;
  const mode = session.pomoMode === 'break' ? 'break' : 'focus';
  const running = !!session.pomoRunning && endsAt > nowMs;
  const expired = !!session.pomoRunning && endsAt > 0 && endsAt <= nowMs;
  return {
    duration: duration,
    mode: expired ? (mode === 'focus' ? 'break' : 'focus') : mode,
    endsAt: expired ? 0 : running ? endsAt : 0,
    running: running,
    seconds: running ? focusSecondsLeft(endsAt, nowMs) : focusDurationSeconds(duration),
    expired: expired,
    expiredMode: mode
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    FOCUS_DURATIONS, FOCUS_BREAK_MIN, focusDurationSeconds, focusSecondsLeft,
    focusFormatClock, focusButtonLabel, focusFinishState, focusSkipBreak, focusRestore
  };
}
