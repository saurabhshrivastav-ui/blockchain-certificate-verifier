import { useEffect, useRef, memo } from "react";

const Particles = memo(function Particles() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let animationId;
    let particles = [];
    let orbs = [];

    const isDark = () =>
      document.documentElement.getAttribute("data-theme") !== "light";

    const getParticleColor = () => {
      const style = getComputedStyle(document.documentElement);
      return style.getPropertyValue("--particle-rgb").trim() || "210, 225, 245";
    };

    let PARTICLE_COLOR = getParticleColor();
    let darkMode = isDark();

    const LINE_MAX_DIST = 140;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    /* ---------- particle factories ---------- */

    // Starfield star (dark mode) — bigger and faster
    const createStar = () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      radius: Math.random() * 2.6 + 1.0,
      baseOpacity: Math.random() * 0.75 + 0.25,
      opacity: 0,
      twinkleSpeed: Math.random() * 0.018 + 0.006,
      twinklePhase: Math.random() * Math.PI * 2,
      type: "star",
    });

    // Network particle (light mode)
    const createParticle = () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      radius: Math.random() * 3.2 + 1.2,
      opacity: Math.random() * 0.5 + 0.15,
      type: "small",
    });

    // Large glowing orbs (light mode only)
    const createOrb = () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.12,
      vy: (Math.random() - 0.5) * 0.12,
      baseRadius: Math.random() * 32 + 22,
      radius: 0,
      opacity: Math.random() * 0.06 + 0.03,
      pulseSpeed: Math.random() * 0.008 + 0.004,
      pulsePhase: Math.random() * Math.PI * 2,
      type: "orb",
    });

    const getStarCount = () => {
      const area = window.innerWidth * window.innerHeight;
      return Math.min(Math.max(Math.floor(area / 6000), 50), 180);
    };

    const getParticleCount = () => {
      const area = window.innerWidth * window.innerHeight;
      return Math.min(Math.max(Math.floor(area / 12000), 25), 80);
    };

    const getOrbCount = () => {
      const w = window.innerWidth;
      if (w < 480) return 3;
      if (w < 768) return 4;
      if (w < 1024) return 5;
      return 7;
    };

    const initParticles = () => {
      darkMode = isDark();
      PARTICLE_COLOR = getParticleColor();
      if (darkMode) {
        // Starfield mode
        particles = Array.from({ length: getStarCount() }, createStar);
        orbs = [];
      } else {
        // Network mode
        particles = Array.from({ length: getParticleCount() }, createParticle);
        orbs = Array.from({ length: getOrbCount() }, createOrb);
      }
    };

    /* ---------- draw helpers ---------- */

    const drawStar = (p, time) => {
      const twinkle = Math.sin(time * p.twinkleSpeed + p.twinklePhase);
      p.opacity = p.baseOpacity * (0.55 + 0.45 * twinkle);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${PARTICLE_COLOR}, ${p.opacity})`;
      ctx.fill();
    };

    const drawParticle = (p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${PARTICLE_COLOR}, ${p.opacity})`;
      ctx.fill();
    };

    const drawOrb = (orb, time) => {
      const pulse = Math.sin(time * orb.pulseSpeed + orb.pulsePhase);
      orb.radius = orb.baseRadius + pulse * 5;
      const currentOpacity = orb.opacity + pulse * 0.015;

      const grad = ctx.createRadialGradient(
        orb.x, orb.y, 0,
        orb.x, orb.y, orb.radius
      );
      grad.addColorStop(0, `rgba(${PARTICLE_COLOR}, ${currentOpacity * 1.8})`);
      grad.addColorStop(0.4, `rgba(${PARTICLE_COLOR}, ${currentOpacity * 0.8})`);
      grad.addColorStop(1, `rgba(${PARTICLE_COLOR}, 0)`);

      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    };

    const drawConnections = () => {
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          if (dx > LINE_MAX_DIST || dx < -LINE_MAX_DIST) continue;
          const dy = particles[i].y - particles[j].y;
          if (dy > LINE_MAX_DIST || dy < -LINE_MAX_DIST) continue;
          const distSq = dx * dx + dy * dy;

          if (distSq < LINE_MAX_DIST * LINE_MAX_DIST) {
            const opacity = (1 - Math.sqrt(distSq) / LINE_MAX_DIST) * 0.12;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(${PARTICLE_COLOR}, ${opacity})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }
    };

    const updateMovable = (p) => {
      p.x += p.vx;
      p.y += p.vy;

      const pad = p.type === "orb" ? 40 : 10;
      if (p.x < -pad) p.x = canvas.width + pad;
      if (p.x > canvas.width + pad) p.x = -pad;
      if (p.y < -pad) p.y = canvas.height + pad;
      if (p.y > canvas.height + pad) p.y = -pad;
    };

    let startTime = performance.now();
    let isVisible = true;
    let lastFrameTime = 0;
    const FRAME_INTERVAL = 33; // ~30fps cap to keep scroll smooth

    const animate = (now) => {
      animationId = requestAnimationFrame(animate);
      if (!isVisible) return;

      // Throttle: skip frame if less than ~33ms since last draw
      if (now - lastFrameTime < FRAME_INTERVAL) return;
      lastFrameTime = now;

      const time = (now - startTime) * 0.06;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (darkMode) {
        // Starfield: just twinkling dots, no connections, no orbs
        particles.forEach((p) => { updateMovable(p); drawStar(p, time); });
      } else {
        // Network mode: orbs + connections + particles
        orbs.forEach((o) => { updateMovable(o); drawOrb(o, time); });
        particles.forEach(updateMovable);
        drawConnections();
        particles.forEach(drawParticle);
      }

      animationId = requestAnimationFrame(animate);
    };

    resize();
    initParticles();
    animationId = requestAnimationFrame(animate);

    const handleResize = () => {
      resize();
      initParticles();
    };

    // Pause animation when tab is not visible (saves CPU/GPU)
    const handleVisibility = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener("visibilitychange", handleVisibility);

    window.addEventListener("resize", handleResize);

    // Watch for theme changes via data-theme attribute
    const observer = new MutationObserver(() => {
      PARTICLE_COLOR = getParticleColor();
      darkMode = isDark();
      initParticles();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="particles-canvas" />;
});

export default Particles;
