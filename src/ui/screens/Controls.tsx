/**
 * Warband — Controls (rebinding) overlay. Each player remaps their own keyboard
 * and gamepad buttons for movement and abilities; bindings persist locally (see
 * input/bindings.ts). Reachable from the main menu and the in-fight pause menu.
 */
import { calibrateAimDown, connectedGamepads, padButtonPressed } from '../../input/gamepadLayout';
import { useEffect, useRef, useState } from 'react';
import MechanicsReference from '../game/MechanicsReference';
import { closeControls, playUiSound } from '../state/session';
import { useStore } from '../state/store';
import { useGamepadMenu } from '../../input/useGamepadMenu';
import {
  useBindings,
  MOVE_ACTIONS,
  BUTTON_ACTIONS,
  ACTION_LABELS,
  PAD_SCHEMES,
  PAD_SCHEME_LABELS,
  codeToLabel,
  padIndexToLabel,
  type KeyAction,
  type ButtonAction,
} from '../../input/bindings';

type Capture =
  | { mode: 'key'; action: KeyAction }
  | { mode: 'pad'; action: ButtonAction }
  | { mode: 'aimY' }
  | null;

/** Snapshot of currently-pressed gamepad button indices (any connected pad). */
function pressedPadButtons(): Set<number> {
  const out = new Set<number>();
  for (const pad of connectedGamepads()) {
    for (let i = 0; i < pad.buttons.length; i++) {
      if (i !== 9 && padButtonPressed(pad, i)) out.add(i);
    }
  }
  return out;
}

export default function Controls() {
  const bindings = useBindings((s) => s.bindings);
  const setKey = useBindings((s) => s.setKey);
  const setPad = useBindings((s) => s.setPad);
  const setPadScheme = useBindings((s) => s.setPadScheme);
  const reset = useBindings((s) => s.reset);
  const autofire = useStore((s) => s.autofire);
  const setAutofire = useStore((s) => s.setAutofire);
  const screenShake = useStore((s) => s.screenShake);
  const arenaTextSize = useStore((s) => s.arenaTextSize);
  const setArenaTextSize = useStore((s) => s.setArenaTextSize);
  const setScreenShake = useStore((s) => s.setScreenShake);
  const [capture, setCapture] = useState<Capture>(null);
  // Tabbed panel (item: the controls menu grew too big). One list at a time —
  // Keyboard / Controller binds and the gameplay/accessibility Options — so the
  // overlay stays compact on a phone without dropping any functionality.
  const [tab, setTab] = useState<'keyboard' | 'controller' | 'options'>('keyboard');
  const panelRef = useRef<HTMLDivElement>(null);
  // While a rebind capture is pending, SUSPEND (don't disable) controller nav: the
  // handler stays topmost and swallows the assignment press so it can't leak down
  // to the pause menu / main menu beneath this overlay.
  useGamepadMenu(panelRef, { onBack: closeControls, suspended: capture !== null });

  // Capture a keyboard key for the pending key-rebind.
  useEffect(() => {
    if (capture?.mode !== 'key') return;
    const action = capture.action;
    const onKey = (e: KeyboardEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') setKey(action, 0, e.code);
      setCapture(null);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [capture, setKey]);

  // Capture a gamepad button for the pending pad-rebind (poll for a NEW press).
  useEffect(() => {
    if (capture?.mode !== 'pad') return;
    const action = capture.action;
    const baseline = pressedPadButtons();
    let raf = 0;
    const poll = (): void => {
      const now = pressedPadButtons();
      for (const idx of now) {
        if (!baseline.has(idx)) {
          setPad(action, 0, idx);
          setCapture(null);
          return;
        }
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [capture, setPad]);

  useEffect(() => {
    if (capture?.mode !== 'aimY') return;
    const pad = connectedGamepads()[0];
    if (!pad) return;
    const neutral = [...pad.axes];
    let raf = 0;
    const poll = (): void => {
      const current = connectedGamepads().find((p) => p.id === pad.id && p.index === pad.index);
      if (current && calibrateAimDown(current, neutral)) {
        setCapture(null);
        return;
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    const cancel = (event: KeyboardEvent): void => {
      if (event.code === 'Escape') setCapture(null);
    };
    window.addEventListener('keydown', cancel);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', cancel);
    };
  }, [capture]);

  const onClose = (): void => {
    playUiSound('uiClick');
    setCapture(null);
    closeControls();
  };

  // Escape closes the overlay (unless a rebind capture is in progress, where the
  // capture listener consumes Escape as "cancel this rebind" instead).
  useEffect(() => {
    if (capture) return;
    const onEsc = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeControls();
      }
    };
    window.addEventListener('keydown', onEsc, { capture: true });
    return () => window.removeEventListener('keydown', onEsc, { capture: true });
  }, [capture]);

  const capturingKey = (a: KeyAction): boolean => capture?.mode === 'key' && capture.action === a;
  const capturingPad = (a: ButtonAction): boolean =>
    capture?.mode === 'pad' && capture.action === a;

  return (
    <div className="wb-overlay" role="dialog" aria-modal="true" aria-label="Controls">
      <div className="wb-panel wb-controls-panel" ref={panelRef}>
        <h2 className="wb-title wb-title-sm">Controls</h2>
        <p className="wb-subtitle">
          {tab === 'options'
            ? 'Gameplay and accessibility options.'
            : `Click a button to rebind it, then press the key or gamepad button.${
                capture ? ' Press Esc to cancel.' : ''
              }`}
        </p>

        {/* Tab bar — one pane at a time keeps the panel compact. */}
        <div className="wb-controls-tabs" role="tablist" aria-label="Controls sections">
          {(
            [
              ['keyboard', 'Keyboard'],
              ['controller', 'Controller'],
              ['options', 'Options'],
            ] as const
          ).map(([id, label]) => (
            <button
              type="button"
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={`wb-controls-tab${tab === id ? ' selected' : ''}`}
              onClick={() => {
                playUiSound('uiClick');
                setTab(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'keyboard' ? (
          <section className="wb-controls-col" aria-label="Keyboard bindings">
            <ul className="wb-bind-list">
              {(Object.keys(ACTION_LABELS) as KeyAction[]).map((action) => (
                <li key={action} className="wb-bind-row">
                  <span className="wb-bind-label">{ACTION_LABELS[action]}</span>
                  <button
                    type="button"
                    className={`wb-bind-key${capturingKey(action) ? ' listening' : ''}`}
                    onClick={() => {
                      playUiSound('uiClick');
                      setCapture({ mode: 'key', action });
                    }}
                  >
                    {capturingKey(action) ? 'Press a key…' : codeToLabel(bindings.keys[action][0])}
                  </button>
                </li>
              ))}
            </ul>
            {/* MOVE_ACTIONS referenced so movement rows stay grouped visually. */}
            <div className="wb-controls-hint" aria-hidden="true">
              Movement keys: {MOVE_ACTIONS.map((a) => codeToLabel(bindings.keys[a][0])).join(' · ')}
            </div>
          </section>
        ) : null}

        {tab === 'controller' ? (
          <section className="wb-controls-col" aria-label="Controller bindings">
            <div className="wb-pad-scheme">
              <span className="wb-field-label">Controller icons</span>
              <div className="wb-pad-scheme-row" role="group" aria-label="Controller icon style">
                {PAD_SCHEMES.map((scheme) => (
                  <button
                    type="button"
                    key={scheme}
                    className={`wb-btn wb-btn-chip${bindings.padScheme === scheme ? ' selected' : ''}`}
                    onClick={() => {
                      playUiSound('uiClick');
                      setPadScheme(scheme);
                    }}
                    aria-pressed={bindings.padScheme === scheme}
                  >
                    {PAD_SCHEME_LABELS[scheme]}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              className="wb-btn"
              onClick={() => {
                if (capture?.mode === 'aimY') setCapture(null);
                else if (connectedGamepads().length > 0) setCapture({ mode: 'aimY' });
              }}
            >
              {capture?.mode === 'aimY' ? 'Cancel calibration' : 'Calibrate vertical aim'}
            </button>
            {capture?.mode === 'aimY' ? (
              <p role="status">Push only the right stick straight down.</p>
            ) : null}
            <p className="wb-controls-note">
              Left stick moves, right stick aims. Rebind the action buttons below.
            </p>
            <ul className="wb-bind-list">
              {BUTTON_ACTIONS.map((action) => (
                <li key={action} className="wb-bind-row">
                  <span className="wb-bind-label">{ACTION_LABELS[action as KeyAction]}</span>
                  <button
                    type="button"
                    className={`wb-bind-key${capturingPad(action) ? ' listening' : ''}`}
                    onClick={() => {
                      playUiSound('uiClick');
                      setCapture({ mode: 'pad', action });
                    }}
                  >
                    {capturingPad(action)
                      ? 'Press a button…'
                      : padIndexToLabel(bindings.pad[action][0])}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {tab === 'options' ? (
          <section className="wb-controls-options" aria-label="Options">
            <MechanicsReference />
            <button
              type="button"
              className={`wb-gauntlet-toggle${autofire ? ' on' : ''}`}
              onClick={() => {
                playUiSound('uiClick');
                setAutofire(!autofire);
              }}
              aria-pressed={autofire}
            >
              <span className="wb-gauntlet-check" aria-hidden="true">
                {autofire ? '✓' : ''}
              </span>
              <span className="wb-gauntlet-text">
                <span className="wb-gauntlet-title">Hold to auto-fire</span>
                <span className="wb-gauntlet-sub">
                  {autofire
                    ? 'Holding an ability button repeats it automatically (fires as soon as it comes off cooldown).'
                    : 'Off: tap each ability button to use it. On: hold to keep firing.'}
                </span>
              </span>
            </button>

            <button
              type="button"
              className={`wb-gauntlet-toggle${screenShake ? ' on' : ''}`}
              onClick={() => {
                playUiSound('uiClick');
                setScreenShake(!screenShake);
              }}
              aria-pressed={screenShake}
            >
              <span className="wb-gauntlet-check" aria-hidden="true">
                {screenShake ? '✓' : ''}
              </span>
              <span className="wb-gauntlet-text">
                <span className="wb-gauntlet-title">Screen shake</span>
                <span className="wb-gauntlet-sub">
                  {screenShake
                    ? 'The camera jolts on heavy hits, casts and deaths. Turn off if it causes discomfort.'
                    : 'Off: the camera stays perfectly steady (accessibility).'}
                </span>
              </span>
            </button>
            <div role="group" aria-label="Arena text and symbols" className="wb-gauntlet-text">
              <span className="wb-gauntlet-title">Arena text and symbols</span>
              <div className="wb-row">
                {(
                  [
                    ['standard', 'Standard'],
                    ['large', 'Large'],
                    ['extraLarge', 'Extra large'],
                  ] as const
                ).map(([size, label]) => (
                  <button
                    key={size}
                    type="button"
                    className={`wb-btn ${arenaTextSize === size ? 'wb-btn-primary' : 'wb-btn-ghost'}`}
                    aria-pressed={arenaTextSize === size}
                    onClick={() => setArenaTextSize(size)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        <div className="wb-row wb-actions-row">
          <button
            type="button"
            className="wb-btn wb-btn-ghost"
            onClick={() => {
              playUiSound('uiClick');
              reset();
            }}
          >
            Reset to defaults
          </button>
          <button type="button" className="wb-btn wb-btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
