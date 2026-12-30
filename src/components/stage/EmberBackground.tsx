"use client";

import React, { useEffect, useRef } from "react";

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: string;
  phase: number;
}

const EMBER_COLORS = [
  "249, 115, 22", // Ember Orange #F97316
  "230, 46, 45",  // GoGi Crimson #E62E2D
  "245, 196, 81", // Champagne Gold #F5C451
];

/**
 * Ambient rising BBQ ember particles rendered on a single GPU-friendly canvas
 * at subtle opacity (0.15 - 0.30) per docs/theme.md.
 */
export function EmberBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    let particles: EmberParticle[] = [];

    const createParticle = (startY?: number): EmberParticle => ({
      x: Math.random() * (width || window.innerWidth),
      y: startY ?? (height || window.innerHeight) + Math.random() * 60,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -(0.35 + Math.random() * 0.75),
      radius: 1.2 + Math.random() * 2.4,
      alpha: 0.14 + Math.random() * 0.16,
      color: EMBER_COLORS[Math.floor(Math.random() * EMBER_COLORS.length)],
      phase: Math.random() * Math.PI * 2,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(48, Math.max(24, Math.floor((width * height) / 42000)));
      particles = Array.from({ length: count }, () =>
        createParticle(Math.random() * height)
      );
    };

    resize();
    window.addEventListener("resize", resize);

    let tick = 0;
    const render = () => {
      tick += 0.016;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx + Math.sin(tick * 1.4 + p.phase) * 0.18;
        p.y += p.vy;

        if (p.y < -20) {
          particles[i] = createParticle();
          continue;
        }

        const edgeFade = Math.min(1, p.y / (height * 0.18));
        const finalAlpha = p.alpha * edgeFade;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${finalAlpha.toFixed(3)})`;
        ctx.shadowColor = `rgba(${p.color}, ${(finalAlpha * 0.8).toFixed(3)})`;
        ctx.shadowBlur = p.radius * 4;
        ctx.fill();
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle Dark Luxury BBQ radial stage gradients */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 55% at 50% 42%, rgba(230, 46, 45, 0.12) 0%, rgba(249, 115, 22, 0.05) 38%, rgba(9, 9, 11, 0) 75%)",
        }}
      />
      <div
        className="absolute -bottom-32 left-1/2 h-72 w-[72vw] -translate-x-1/2 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(249, 115, 22, 0.14) 0%, rgba(230, 46, 45, 0.06) 50%, transparent 75%)",
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
