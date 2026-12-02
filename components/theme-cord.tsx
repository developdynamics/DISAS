"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const STORAGE_KEY = "disas-theme";
const N = 8;
const SL = 7;
const REST_LENGTH = N * SL;
const BEAD_R = 9;
const HIT_R = 19;
const G = 2000;
const AIR = 0.45;
const STEP = 1 / 240;
const ITER = 24;
const PRE = 48000;
const EPS = 2;
const KS = 500;
const CS = 70;
const MAXPULL = 34;
const TRIG = 18;
const MAXV = 9;
const FOLLOW = 0.2;

type Particle = {
  x: number;
  y: number;
  px: number;
  py: number;
  w: number;
};

// this is the theme cord, the pendelum, the physics behind it being realistic

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function currentTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

export function ThemeCord() {
  const pathname = usePathname();
  const ropeRef = useRef<SVGPathElement>(null);
  const hookRef = useRef<SVGRectElement>(null);
  const beadRef = useRef<SVGCircleElement>(null);
  const hitRef = useRef<SVGCircleElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (pathname === "/devpanel") return;

    const rope = ropeRef.current;
    const hook = hookRef.current;
    const bead = beadRef.current;
    const hit = hitRef.current;
    const label = labelRef.current;
    if (!rope || !hook || !bead || !hit) return;
    const ropeEl = rope;
    const hookEl = hook;
    const beadEl = bead;
    const hitEl = hit;
    const labelEl = label;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const P: Particle[] = Array.from({ length: N + 1 }, (_, index) => ({
      x: 0,
      y: 0,
      px: 0,
      py: 0,
      w: index === 0 ? 0.5 : index === N ? 0.2 : 1,
    }));

    let hx = 0;
    let hy = 0;
    let raf = 0;
    let last = 0;
    let acc = 0;
    let restedFrames = 0;
    let dragging = false;
    let scripted = false;
    let moved = false;
    let maxU = 0;
    let sx = 0;
    let sy = 0;
    let gx = 0;
    let gy = 0;
    let tx = 0;
    let ty = 0;
    let tugTimer = 0;
    let hovering = false;
    let focusing = false;

    function updateLabelVisibility() {
      if (!labelEl) return;
      labelEl.style.opacity = hovering || focusing || dragging ? "1" : "0";
    }

    function sync() {
      const isDark = currentTheme() === "dark";
      const action = isDark ? "Pull for light" : "Pull for dark";
      hitEl.setAttribute("aria-checked", String(isDark));
      hitEl.setAttribute("aria-label", action);
      if (labelEl) labelEl.textContent = action;
    }

    function anchor() {
      const previousX = hx;
      const previousY = hy;
      const offset = clamp(window.innerWidth * 0.032, 18, 44) + BEAD_R;
      const safeTop = parseFloat(getComputedStyle(document.documentElement).paddingTop) || 0;
      hx = window.innerWidth - offset;
      hy = safeTop + 5;
      const dx = hx - previousX;
      const dy = hy - previousY;

      if (previousX || previousY) {
        P.forEach((point) => {
          point.x += dx;
          point.y += dy;
          point.px += dx;
          point.py += dy;
        });
      } else {
        P.forEach((point, index) => {
          point.x = hx;
          point.y = hy + index * SL;
          point.px = point.x;
          point.py = point.y;
        });
      }

      hookEl.setAttribute("x", String(hx - 5));
      hookEl.setAttribute("y", String(hy - 5));
    }

    function beadCenter() {
      return { x: P[N].x, y: P[N].y };
    }

    function applyTheme(theme: "light" | "dark", x: number, y: number) {
      const set = () => {
        document.documentElement.setAttribute("data-theme", theme);
        try {
          window.localStorage.setItem(STORAGE_KEY, theme);
        } catch {}
        sync();
      };

      navigator.vibrate?.(10);

      const doc = document as Document & {
        startViewTransition?: (callback: () => void) => { ready: Promise<void> };
      };

      if (!doc.startViewTransition || reduce) {
        set();
        return;
      }

      const transition = doc.startViewTransition(set);
      transition.ready
        .then(() => {
          const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
          document.documentElement.animate(
            {
              clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
            },
            {
              duration: 700,
              easing: "cubic-bezier(.4,0,.2,1)",
              pseudoElement: "::view-transition-new(root)",
            } as KeyframeAnimationOptions
          );
        })
        .catch(() => {});
    }

    function toggleTheme() {
      const center = beadCenter();
      applyTheme(currentTheme() === "dark" ? "light" : "dark", center.x, center.y);
    }

    function stroke() {
      return Math.hypot(P[0].x - hx, P[0].y - hy);
    }

    function draw() {
      let d = `M ${round(hx)} ${round(hy)}`;
      d += ` Q ${round(P[0].x)} ${round(P[0].y)} ${round((P[0].x + P[1].x) / 2)} ${round((P[0].y + P[1].y) / 2)}`;

      for (let index = 1; index < N; index += 1) {
        d += ` Q ${round(P[index].x)} ${round(P[index].y)} ${round((P[index].x + P[index + 1].x) / 2)} ${round(
          (P[index].y + P[index + 1].y) / 2
        )}`;
      }

      d += ` L ${round(P[N].x)} ${round(P[N].y)}`;
      ropeEl.setAttribute("d", d);
      ropeEl.style.strokeWidth = String(1.5 - 0.5 * Math.min(1, stroke() / MAXPULL));
      beadEl.setAttribute("cx", String(P[N].x));
      beadEl.setAttribute("cy", String(P[N].y));
      hitEl.setAttribute("cx", String(P[N].x));
      hitEl.setAttribute("cy", String(P[N].y));

      if (labelEl) {
        labelEl.style.left = `${round(P[N].x - HIT_R - 10)}px`;
        labelEl.style.top = `${round(P[N].y)}px`;
      }
    }

    function limitSwitchEnd() {
      if (P[0].y < hy) {
        P[0].y = hy;
        if (P[0].py > P[0].y) P[0].py = P[0].y;
      }

      const dx = P[0].x - hx;
      const dy = P[0].y - hy;
      const distance = Math.hypot(dx, dy);
      const limit = MAXPULL * 1.6;
      if (distance > limit) {
        const scale = limit / distance;
        P[0].x = hx + dx * scale;
        P[0].y = hy + dy * scale;
      }
    }

    function solve() {
      for (let pass = 0; pass < ITER; pass += 1) {
        for (let index = 0; index < N; index += 1) constrain(index);
        limitSwitchEnd();
        for (let index = N - 1; index >= 0; index -= 1) constrain(index);
        limitSwitchEnd();
      }
    }

    function constrain(index: number) {
      const a = P[index];
      const b = P[index + 1];
      const ax = b.x - a.x;
      const ay = b.y - a.y;
      const distance = Math.hypot(ax, ay) || 0.0001;
      const beadDragged = dragging && index + 1 === N;
      const aw = a.w;
      const bw = beadDragged ? 0 : b.w;
      const sum = aw + bw;
      if (!sum) return;

      const k = (distance - SL) / distance;
      a.x += ax * k * (aw / sum);
      a.y += ay * k * (aw / sum);
      b.x -= ax * k * (bw / sum);
      b.y -= ay * k * (bw / sum);
    }

    function capSpeed(point: Particle) {
      const vx = point.x - point.px;
      const vy = point.y - point.py;
      const speed = Math.hypot(vx, vy);
      if (speed <= MAXV) return;
      point.px = point.x - (vx / speed) * MAXV;
      point.py = point.y - (vy / speed) * MAXV;
    }

    function integrate() {
      const damp = Math.exp(-AIR * STEP);

      P.forEach((point, index) => {
        if (dragging && index === N) return;

        const vx = (point.x - point.px) * damp;
        const vy = (point.y - point.py) * damp;
        let ax = 0;
        let ay = index === 0 ? 0 : G;

        if (index === 0) {
          const dx = point.x - hx;
          const dy = point.y - hy;
          const distance = Math.hypot(dx, dy);
          if (distance > 0.001) {
            const force = PRE * distance / (distance + EPS) + KS * distance;
            ax -= (dx / distance) * force * point.w;
            ay -= (dy / distance) * force * point.w;
          }
          ax -= CS * vx;
          ay -= CS * vy;
        }

        point.px = point.x;
        point.py = point.y;
        point.x += vx + ax * STEP * STEP;
        point.y += vy + ay * STEP * STEP;
      });

      if (dragging) {
        const beadPoint = P[N];
        const oldX = beadPoint.x;
        const oldY = beadPoint.y;
        const dx = tx - hx;
        const dy = ty - hy;
        const distance = Math.hypot(dx, dy) || 0.0001;
        let targetDistance = distance;

        if (distance > REST_LENGTH) {
          targetDistance = REST_LENGTH + MAXPULL * Math.tanh((distance - REST_LENGTH) / MAXPULL);
        }

        const targetX = hx + (dx / distance) * targetDistance;
        const targetY = hy + (dy / distance) * targetDistance;
        beadPoint.x += (targetX - beadPoint.x) * FOLLOW;
        beadPoint.y += (targetY - beadPoint.y) * FOLLOW;
        beadPoint.px = oldX;
        beadPoint.py = oldY;
      }

      limitSwitchEnd();
      solve();
      maxU = Math.max(maxU, stroke());
      P.forEach(capSpeed);
    }

    function isAtRest() {
      if (dragging) return false;
      return P.every((point) => Math.hypot(point.x - point.px, point.y - point.py) <= 0.005);
    }

    function frame(time: number) {
      const dt = Math.max(0, Math.min((time - last) / 1000, 0.05));
      last = time;
      acc += dt;

      while (acc >= STEP) {
        integrate();
        acc -= STEP;
      }

      draw();

      if (isAtRest()) {
        restedFrames += 1;
        if (restedFrames > 21) {
          raf = 0;
          return;
        }
      } else {
        restedFrames = 0;
      }

      raf = window.requestAnimationFrame(frame);
    }

    function wake() {
      if (reduce || raf) return;
      last = performance.now();
      acc = 0;
      restedFrames = 0;
      raf = window.requestAnimationFrame(frame);
    }

    function tug() {
      if (reduce) return;
      if (tugTimer) window.clearTimeout(tugTimer);
      scripted = true;
      dragging = true;
      updateLabelVisibility();
      moved = true;
      maxU = 0;
      tx = P[N].x;
      ty = P[N].y + 22;
      wake();

      tugTimer = window.setTimeout(() => {
        if (!scripted) return;
        scripted = false;
        dragging = false;
        wake();
      }, 70);
    }

    function onPointerDown(event: PointerEvent) {
      if (reduce) return;
      scripted = false;
      if (tugTimer) window.clearTimeout(tugTimer);

      dragging = true;
      updateLabelVisibility();
      moved = false;
      maxU = 0;
      sx = event.clientX;
      sy = event.clientY;
      gx = event.clientX - P[N].x;
      gy = event.clientY - P[N].y;
      tx = P[N].x;
      ty = P[N].y;
      hitEl.setPointerCapture(event.pointerId);
      wake();
    }

    function onPointerMove(event: PointerEvent) {
      if (!dragging || scripted) return;
      tx = event.clientX - gx;
      ty = event.clientY - gy;
      if (Math.hypot(event.clientX - sx, event.clientY - sy) > 4) moved = true;
      wake();
    }

    function release() {
      if (reduce) {
        toggleTheme();
        return;
      }

      if (!dragging) return;
      dragging = false;
      updateLabelVisibility();

      if (!moved) {
        toggleTheme();
        tug();
      } else if (maxU >= TRIG) {
        toggleTheme();
      }

      wake();
    }

    function onPointerCancel() {
      if (scripted) return;
      dragging = false;
      updateLabelVisibility();
      wake();
    }

    function showLabel() {
      hovering = true;
      updateLabelVisibility();
    }

    function hideLabel() {
      hovering = false;
      updateLabelVisibility();
    }

    function onFocus() {
      focusing = true;
      updateLabelVisibility();
    }

    function onBlur() {
      focusing = false;
      updateLabelVisibility();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      toggleTheme();
      tug();
    }

    function onResize() {
      anchor();
      draw();
      wake();
    }

    sync();
    anchor();
    draw();
    updateLabelVisibility();

    hitEl.addEventListener("pointerenter", showLabel);
    hitEl.addEventListener("pointerleave", hideLabel);
    hitEl.addEventListener("pointerdown", onPointerDown);
    hitEl.addEventListener("pointermove", onPointerMove);
    hitEl.addEventListener("pointerup", release);
    hitEl.addEventListener("pointercancel", onPointerCancel);
    hitEl.addEventListener("focus", onFocus);
    hitEl.addEventListener("blur", onBlur);
    hitEl.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      if (tugTimer) window.clearTimeout(tugTimer);
      hitEl.removeEventListener("pointerenter", showLabel);
      hitEl.removeEventListener("pointerleave", hideLabel);
      hitEl.removeEventListener("pointerdown", onPointerDown);
      hitEl.removeEventListener("pointermove", onPointerMove);
      hitEl.removeEventListener("pointerup", release);
      hitEl.removeEventListener("pointercancel", onPointerCancel);
      hitEl.removeEventListener("focus", onFocus);
      hitEl.removeEventListener("blur", onBlur);
      hitEl.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [pathname]);

  if (pathname === "/devpanel") return null;

  return (
    <>
      <span
        ref={labelRef}
        aria-hidden="true"
        className="theme-cord-label pointer-events-none fixed z-40 -translate-x-full -translate-y-1/2 whitespace-nowrap rounded-[9px] border border-[var(--rule)] bg-[var(--panel)] px-3 py-1.5 font-mono text-[11px] font-semibold tracking-[0.02em] text-[var(--ink)] opacity-0 shadow-[0_10px_24px_-18px_rgba(28,24,21,.65)] transition-opacity duration-150"
      >
        Pull for dark
      </span>
      <svg
        className="cord pointer-events-none fixed inset-0 z-40 overflow-visible"
        aria-hidden="false"
      >
        <defs>
          <radialGradient id="cord-bead-fill" cx="34%" cy="28%" r="75%">
            <stop offset="0%" stopColor="var(--bead-hi)" />
            <stop offset="100%" stopColor="var(--bead-lo)" />
          </radialGradient>
        </defs>
        <rect ref={hookRef} width="10" height="5" rx="2" fill="var(--cord)" aria-hidden="true" />
        <path
          ref={ropeRef}
          className="cord-rope"
          fill="none"
          stroke="var(--cord)"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        />
        <circle ref={beadRef} r={BEAD_R} fill="url(#cord-bead-fill)" className="cord-bead-visual" aria-hidden="true" />
        <circle
          ref={hitRef}
          r={HIT_R}
          role="switch"
          tabIndex={0}
          aria-checked="false"
          aria-label="Pull for dark"
          className="cord-hit pointer-events-auto cursor-grab touch-none fill-transparent outline-none active:cursor-grabbing"
        />
      </svg>
    </>
  );
}
