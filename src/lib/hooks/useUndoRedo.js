import { useCallback, useRef, useState } from 'react';

export function createHistoryState(initialPresent) {
  return {
    past: [],
    present: initialPresent,
    future: [],
  };
}

export function pushHistorySnapshot(state, nextPresent, maxHistory = 60, replaceCurrent = false) {
  if (Object.is(state.present, nextPresent)) return state;
  if (replaceCurrent) {
    return {
      past: state.past,
      present: nextPresent,
      future: [],
    };
  }
  const nextPast = [...state.past, state.present];
  if (nextPast.length > maxHistory) {
    nextPast.shift();
  }
  return {
    past: nextPast,
    present: nextPresent,
    future: [],
  };
}

export function stepUndo(state) {
  if (!state.past.length) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function stepRedo(state) {
  if (!state.future.length) return state;
  const next = state.future[0];
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}

/**
 * Manages undo/redo history with typing-burst coalescing so keystrokes group
 * cleanly while structural changes (add/delete/reorder/import) record discrete steps.
 */
export function useUndoRedo(initialState, { maxHistory = 60, coalesceMs = 650 } = {}) {
  const [history, setHistory] = useState(() => createHistoryState(initialState));
  const lastEditAtRef = useRef(0);
  const burstActiveRef = useRef(false);

  const setState = useCallback(
    (updater, { immediate = false } = {}) => {
      const now = Date.now();
      const withinBurst = !immediate && burstActiveRef.current && now - lastEditAtRef.current < coalesceMs;
      lastEditAtRef.current = now;
      burstActiveRef.current = !immediate;

      setHistory((prev) => {
        const nextPresent = typeof updater === 'function' ? updater(prev.present) : updater;
        return pushHistorySnapshot(prev, nextPresent, maxHistory, withinBurst);
      });
    },
    [coalesceMs, maxHistory]
  );

  const undo = useCallback(() => {
    burstActiveRef.current = false;
    setHistory((prev) => stepUndo(prev));
  }, []);

  const redo = useCallback(() => {
    burstActiveRef.current = false;
    setHistory((prev) => stepRedo(prev));
  }, []);

  const reset = useCallback((nextInitial) => {
    burstActiveRef.current = false;
    lastEditAtRef.current = 0;
    setHistory(createHistoryState(nextInitial));
  }, []);

  return {
    state: history.present,
    setState,
    undo,
    redo,
    reset,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    historyLength: history.past.length,
  };
}
