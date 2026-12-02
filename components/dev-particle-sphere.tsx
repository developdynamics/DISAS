"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import * as THREE from "three";

const PARTICLE_COUNT = 18000;
const TRAIL_COUNT = 1100;

const vertexShader = `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uPixelRatio;

  attribute float aScale;
  attribute float aShade;
  varying float vShade;
  varying float vAlpha;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(mix(hash(i), hash(i + vec3(1., 0., 0.)), f.x),
          mix(hash(i + vec3(0., 1., 0.)), hash(i + vec3(1., 1., 0.)), f.x), f.y),
      mix(mix(hash(i + vec3(0., 0., 1.)), hash(i + vec3(1., 0., 1.)), f.x),
          mix(hash(i + vec3(0., 1., 1.)), hash(i + vec3(1., 1., 1.)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 normalDirection = normalize(position);
    float violent = smoothstep(0.0, 1.0, uIntensity);
    float pulse = sin(uTime * (4.5 + violent * 5.5) + aScale * 8.0) * (0.045 + violent * 0.11);
    float rough = noise(normalDirection * 5.0 + uTime * (1.8 + violent * 3.2));
    float fine = noise(normalDirection * 17.0 - uTime * (3.0 + violent * 7.0));
    float displacement = pulse + (rough - 0.5) * (0.16 + violent * 0.3) + (fine - 0.5) * (0.035 + violent * 0.12);

    vec3 displaced = position + normalDirection * displacement;
    displaced += vec3(
      sin(uTime * 8.0 + position.y * 13.0),
      cos(uTime * 7.2 + position.z * 11.0),
      sin(uTime * 9.4 + position.x * 15.0)
    ) * (0.006 + violent * 0.022);

    vec4 modelPosition = modelMatrix * vec4(displaced, 1.0);
    vec4 viewPosition = viewMatrix * modelPosition;
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = (1.25 + aScale * 1.8 + violent * 0.9) * uPixelRatio * (4.8 / -viewPosition.z);

    vShade = aShade;
    vAlpha = 0.55 + aScale * 0.42 + violent * 0.08;
  }
`;

const fragmentShader = `
  varying float vShade;
  varying float vAlpha;

  void main() {
    vec2 point = gl_PointCoord - vec2(0.5);
    float distanceToCenter = length(point);
    if (distanceToCenter > 0.5) discard;

    float edge = 1.0 - smoothstep(0.25, 0.5, distanceToCenter);
    vec3 grey = vec3(0.38);
    vec3 white = vec3(1.0);
    vec3 color = mix(grey, white, step(0.42, vShade));
    gl_FragColor = vec4(color, edge * vAlpha);
  }
`;

const trailVertexShader = `
  uniform float uIntensity;
  uniform float uTime;

  attribute float aTrailEnd;
  attribute float aTrailLength;
  attribute float aShade;
  varying float vAlpha;
  varying float vShade;

  void main() {
    vec3 radial = normalize(vec3(position.x, 0.0, position.z));
    vec3 tangent = vec3(radial.z, 0.0, -radial.x);
    float flutter = sin(uTime * 13.0 + position.y * 19.0) * 0.025 * uIntensity;
    vec3 streakPosition = position;
    streakPosition -= tangent * aTrailEnd * aTrailLength * (0.12 + uIntensity * 1.55);
    streakPosition.y += flutter * aTrailEnd;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(streakPosition, 1.0);
    vAlpha = uIntensity * mix(0.92, 0.015, aTrailEnd);
    vShade = aShade;
  }
`;

const trailFragmentShader = `
  varying float vAlpha;
  varying float vShade;

  void main() {
    vec3 color = mix(vec3(0.42), vec3(1.0), step(0.55, vShade));
    gl_FragColor = vec4(color, vAlpha);
  }
`;

type AudioRig = {
  context: AudioContext;
  lowOscillator: OscillatorNode;
  highOscillator: OscillatorNode;
  noiseSource: AudioBufferSourceNode;
  noiseGain: GainNode;
  filter: BiquadFilterNode;
  master: GainNode;
};

export function DevParticleSphere() {
  const mountRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const soundEnabledRef = useRef(false);
  const toggleSoundRef = useRef<() => void>(() => undefined);
  const [engaged, setEngaged] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const container: HTMLDivElement = mount;

    document.body.classList.add("devpanel-active");

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.z = 4.8;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setClearColor(0x000000, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const scales = new Float32Array(PARTICLE_COUNT);
    const shades = new Float32Array(PARTICLE_COUNT);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const y = 1 - (index / (PARTICLE_COUNT - 1)) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = goldenAngle * index;
      const shell = 1.22 + (Math.random() - 0.5) * 0.045;

      positions[index * 3] = Math.cos(theta) * radius * shell;
      positions[index * 3 + 1] = y * shell;
      positions[index * 3 + 2] = Math.sin(theta) * radius * shell;
      scales[index] = Math.random();
      shades[index] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
    geometry.setAttribute("aShade", new THREE.BufferAttribute(shades, 1));

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
    });

    const sphere = new THREE.Points(geometry, material);
    const core = new THREE.Group();
    core.add(sphere);

    const trailPositions = new Float32Array(TRAIL_COUNT * 2 * 3);
    const trailEnds = new Float32Array(TRAIL_COUNT * 2);
    const trailLengths = new Float32Array(TRAIL_COUNT * 2);
    const trailShades = new Float32Array(TRAIL_COUNT * 2);

    for (let index = 0; index < TRAIL_COUNT; index += 1) {
      const particleIndex = Math.floor((index / TRAIL_COUNT) * PARTICLE_COUNT);
      const sourceOffset = particleIndex * 3;
      const lineOffset = index * 6;
      const attributeOffset = index * 2;
      const length = 0.65 + Math.random() * 1.15;
      const shade = Math.random();

      for (let vertex = 0; vertex < 2; vertex += 1) {
        const targetOffset = lineOffset + vertex * 3;
        trailPositions[targetOffset] = positions[sourceOffset];
        trailPositions[targetOffset + 1] = positions[sourceOffset + 1];
        trailPositions[targetOffset + 2] = positions[sourceOffset + 2];
        trailEnds[attributeOffset + vertex] = vertex;
        trailLengths[attributeOffset + vertex] = length;
        trailShades[attributeOffset + vertex] = shade;
      }
    }

    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
    trailGeometry.setAttribute("aTrailEnd", new THREE.BufferAttribute(trailEnds, 1));
    trailGeometry.setAttribute("aTrailLength", new THREE.BufferAttribute(trailLengths, 1));
    trailGeometry.setAttribute("aShade", new THREE.BufferAttribute(trailShades, 1));

    const trailMaterial = new THREE.ShaderMaterial({
      vertexShader: trailVertexShader,
      fragmentShader: trailFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
      },
    });

    const trails = new THREE.LineSegments(trailGeometry, trailMaterial);
    core.add(trails);
    scene.add(core);

    let audioRig: AudioRig | null = null;
    let mounted = true;

    function createAudioRig() {
      if (audioRig) return audioRig;

      const AudioContextClass = window.AudioContext;
      const context = new AudioContextClass();
      const lowOscillator = context.createOscillator();
      const highOscillator = context.createOscillator();
      const lowGain = context.createGain();
      const highGain = context.createGain();
      const filter = context.createBiquadFilter();
      const master = context.createGain();
      const noiseGain = context.createGain();
      const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const noiseData = noiseBuffer.getChannelData(0);

      for (let index = 0; index < noiseData.length; index += 1) {
        noiseData[index] = Math.random() * 2 - 1;
      }

      const noiseSource = context.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      lowOscillator.type = "sawtooth";
      highOscillator.type = "sine";
      lowOscillator.frequency.value = 44;
      highOscillator.frequency.value = 88;
      lowGain.gain.value = 0.32;
      highGain.gain.value = 0.16;
      noiseGain.gain.value = 0.055;
      filter.type = "lowpass";
      filter.frequency.value = 260;
      filter.Q.value = 4.5;
      master.gain.value = 0;

      lowOscillator.connect(lowGain).connect(filter);
      highOscillator.connect(highGain).connect(filter);
      noiseSource.connect(noiseGain).connect(filter);
      filter.connect(master).connect(context.destination);
      lowOscillator.start();
      highOscillator.start();
      noiseSource.start();

      audioRig = { context, lowOscillator, highOscillator, noiseSource, noiseGain, filter, master };
      return audioRig;
    }

    toggleSoundRef.current = () => {
      if (soundEnabledRef.current) {
        soundEnabledRef.current = false;
        setSoundEnabled(false);
        if (audioRig) {
          audioRig.master.gain.setTargetAtTime(0, audioRig.context.currentTime, 0.035);
        }
        return;
      }

      const rig = createAudioRig();
      void rig.context.resume().then(() => {
        if (!mounted) return;
        soundEnabledRef.current = true;
        setSoundEnabled(true);
      });
    };

    let frame = 0;
    let hoverTarget = 0;
    let hoverCurrent = 0;
    let pointerX = 0;
    let pointerY = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();

    function resize() {
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height, false);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
      camera.aspect = width / Math.max(height, 1);
      camera.position.z = camera.aspect < 0.65 ? 7.4 : camera.aspect < 1 ? 5.9 : 4.8;
      camera.updateProjectionMatrix();
    }

    function updatePointer(event: PointerEvent) {
      const rect = container.getBoundingClientRect();
      const cursor = cursorRef.current;

      if (cursor) {
        if (event.pointerType === "touch") {
          cursor.style.opacity = "0";
        } else {
          cursor.style.opacity = "1";
          cursor.style.transform = `translate3d(${event.clientX + 14}px, ${event.clientY + 14}px, 0)`;
        }
      }

      pointerX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerY = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
      const aspect = rect.width / rect.height;
      const normalizedX = pointerX * Math.max(aspect, 1);
      const distance = Math.sqrt(normalizedX * normalizedX + pointerY * pointerY);
      hoverTarget = THREE.MathUtils.smoothstep(1.05 - distance, 0, 0.72);
      setEngaged(hoverTarget > 0.08);
    }

    function clearPointer() {
      hoverTarget = 0;
      setEngaged(false);
      if (cursorRef.current) cursorRef.current.style.opacity = "0";
    }

    function render() {
      const elapsed = clock.getElapsedTime();
      hoverCurrent = THREE.MathUtils.lerp(hoverCurrent, hoverTarget, 0.075);
      material.uniforms.uTime.value = reducedMotion ? elapsed * 0.18 : elapsed;
      material.uniforms.uIntensity.value = reducedMotion ? hoverCurrent * 0.2 : hoverCurrent;
      trailMaterial.uniforms.uTime.value = elapsed;
      trailMaterial.uniforms.uIntensity.value = reducedMotion ? 0 : Math.pow(hoverCurrent, 1.35);

      const speed = reducedMotion ? 0.025 : 0.085 + hoverCurrent * 0.48;
      core.rotation.y += speed * 0.016;
      core.rotation.x = Math.sin(elapsed * 0.45) * 0.09 + pointerY * hoverCurrent * 0.035;
      core.rotation.z = Math.cos(elapsed * 0.38) * 0.035 - pointerX * hoverCurrent * 0.025;

      const shake = reducedMotion ? 0 : 0.006 + hoverCurrent * 0.024;
      core.position.x = Math.sin(elapsed * (11 + hoverCurrent * 9)) * shake;
      core.position.y = Math.cos(elapsed * (9 + hoverCurrent * 11)) * shake;
      const pulseScale = 1 + Math.sin(elapsed * (4.6 + hoverCurrent * 5.4)) * (0.018 + hoverCurrent * 0.052);
      core.scale.setScalar(0.5 * pulseScale);

      if (audioRig) {
        const { context, lowOscillator, highOscillator, noiseGain, filter, master } = audioRig;
        const now = context.currentTime;
        const audibleIntensity = soundEnabledRef.current ? hoverCurrent : 0;
        master.gain.setTargetAtTime(audibleIntensity * 0.038, now, 0.06);
        lowOscillator.frequency.setTargetAtTime(44 + hoverCurrent * 92, now, 0.055);
        highOscillator.frequency.setTargetAtTime(88 + hoverCurrent * 184, now, 0.055);
        noiseGain.gain.setTargetAtTime(0.045 + hoverCurrent * 0.09, now, 0.08);
        filter.frequency.setTargetAtTime(260 + hoverCurrent * 1550, now, 0.055);
      }

      renderer.render(scene, camera);
      frame = window.requestAnimationFrame(render);
    }

    resize();
    render();

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    container.addEventListener("pointermove", updatePointer);
    container.addEventListener("pointerleave", clearPointer);

    return () => {
      mounted = false;
      document.body.classList.remove("devpanel-active");
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      container.removeEventListener("pointermove", updatePointer);
      container.removeEventListener("pointerleave", clearPointer);
      geometry.dispose();
      material.dispose();
      trailGeometry.dispose();
      trailMaterial.dispose();
      if (audioRig) {
        audioRig.lowOscillator.stop();
        audioRig.highOscillator.stop();
        audioRig.noiseSource.stop();
        void audioRig.context.close();
      }
      soundEnabledRef.current = false;
      toggleSoundRef.current = () => undefined;
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <main className="dev-panel relative min-h-[100svh] cursor-none overflow-hidden bg-black text-white">
      <div className="dev-noise pointer-events-none absolute -inset-[12%] z-10 opacity-25" aria-hidden="true" />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-5 font-mono text-[10px] uppercase text-neutral-500 sm:p-8 sm:text-[11px]">
        <div>
          <p className="text-white">DISAS / DEV</p>
          <p className="mt-1">System surface 01</p>
        </div>
        <div className="text-right">
          <p className={engaged ? "text-white" : "text-neutral-500"}>{engaged ? "Signal amplified" : "Signal unstable"}</p>
          <p className="mt-1">Particle core online</p>
        </div>
      </header>

      <div
        ref={mountRef}
        role="img"
        aria-label="Interactive sphere formed from vibrating white and gray particles"
        className="absolute inset-0"
      />

      <div
        ref={cursorRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-30 rounded-sm border border-white/20 bg-black/80 px-1.5 py-1 font-mono text-[10px] font-semibold leading-none text-white opacity-0 backdrop-blur-sm"
      >
        &lt;/&gt;
      </div>

      <button
        type="button"
        aria-label={soundEnabled ? "Mute sphere sound" : "Enable sphere sound"}
        aria-pressed={soundEnabled}
        title={soundEnabled ? "Mute sphere sound" : "Enable sphere sound"}
        onClick={() => toggleSoundRef.current()}
        className="absolute bottom-5 left-1/2 z-40 grid size-9 -translate-x-1/2 cursor-pointer place-items-center rounded-sm border border-white/20 bg-black text-neutral-400 transition-colors hover:border-white/55 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:bottom-8"
      >
        {soundEnabled ? <Volume2 aria-hidden="true" size={15} /> : <VolumeX aria-hidden="true" size={15} />}
      </button>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-5 font-mono text-[10px] uppercase text-neutral-600 sm:p-8 sm:text-[11px]">
        <p>18K active nodes</p>
        <p className="text-right">Move toward core<br />to increase entropy</p>
      </div>
    </main>
  );
}
