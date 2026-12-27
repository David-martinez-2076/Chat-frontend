import { memo, useCallback, useEffect, useState } from 'react';
import { animate } from 'motion/react';
import { Blob, Circle, Glass, RadialGradient, Shader, SolidColor, Swirl } from 'shaders/react';
import { useIsLowEndDevice, useReducedMotion } from '@/hooks/useDeviceFeatures';

// "Pulse" chat-bubble mark — exported from the Shaders editor (WebGPU).
// A refractive glass bubble filled with liquid cobalt, one warm resting dawn
// light, and a small warm ember that follows the pointer inside the glass.
// The editor's "Entrance" animation plays the first time the mark appears.
// Without WebGPU (or on low-end devices) it falls back to the exported PNG.

const SHAPE = { type: 'svg', svgUrl: '/shaders/S7B3NAq8hNkK.svg' };
const STAGE_COLOR = '#04060f';
const STATIC_SRC = '/brand/pulse-mark.png';
const STATIC_TILE_SRC = '/brand/pulse-mark-tile-128.png';

// Resting (designed) state of the animated values.
const REST = {
  glassOpacity: 1,
  glassScale: 1,
  glassRotation: 0,
  poolOpacity: 1,
  emberOpacity: 0.2,
  glacierOpacity: 0.2,
};

// First frame of the "Entrance" animation.
const ENTRANCE_START = {
  glassOpacity: 0,
  glassScale: 0.82,
  glassRotation: -7,
  poolOpacity: 0,
  emberOpacity: 0,
  glacierOpacity: 0,
};

// One entry per editor animation track (values, duration and cubic-bezier easing).
const ENTRANCE_TRACKS = [
  { key: 'glassOpacity', from: 0, to: 1, duration: 0.42, ease: [0.25, 1, 0.5, 1] },
  { key: 'glassScale', from: 0.82, to: 1, duration: 1.0, ease: [0.16, 1, 0.3, 1] },
  { key: 'glassRotation', from: -7, to: 0, duration: 0.95, ease: [0.25, 1, 0.5, 1] },
  { key: 'poolOpacity', from: 0, to: 1, duration: 0.7, ease: [0.25, 1, 0.5, 1] },
  { key: 'emberOpacity', from: 0, to: 0.2, duration: 0.9, ease: [0.25, 1, 0.5, 1] },
  { key: 'glacierOpacity', from: 0, to: 0.2, duration: 0.9, ease: [0.25, 1, 0.5, 1] },
];

/**
 * The living mark.
 *
 * @param {string}  [className]   Sizing classes for the square mark box (e.g. "h-36 w-36").
 * @param {string}  [alt]         Accessible name. Omit for decorative use beside a visible "Pulse" label.
 * @param {boolean} [interactive] Let the pointer light the ember inside the glass (default true).
 * @param {boolean} [entrance]    Play the "Entrance" animation on mount (default true).
 */
export const PulseMark = ({ className = '', style, alt, interactive = true, entrance = true }) => {
  const reducedMotion = useReducedMotion();
  const isLowEnd = useIsLowEndDevice();
  const playEntrance = entrance && !reducedMotion;

  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [look, setLook] = useState(() => (playEntrance ? ENTRANCE_START : REST));

  const live = !isLowEnd && !unavailable;
  const swirlSpeed = reducedMotion ? 0 : 0.3;
  const blobSpeed = reducedMotion ? 0 : 0.4;
  const seedSpeed = reducedMotion ? 0 : 0.28;

  const handleReady = useCallback(() => setReady(true), []);
  const handleUnavailable = useCallback(() => setUnavailable(true), []);

  // Drive the editor's "Entrance" tracks (see the Shaders animation guide).
  useEffect(() => {
    if (!live) return undefined;
    if (!playEntrance || !ready) return undefined;

    const controls = ENTRANCE_TRACKS.map(({ key, from, to, duration, ease }) =>
      animate(from, to, {
        duration,
        ease,
        onUpdate: (value) => {
          setLook((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
        },
      })
    );
    return () => controls.forEach((control) => control.stop());
  }, [live, playEntrance, ready]);

  return (
    <div
      className={`relative isolate overflow-hidden ${className}`}
      style={{ backgroundColor: STAGE_COLOR, ...style }}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    >
      {live ? (
        <Shader
          className={`absolute inset-0 h-full w-full transition-opacity duration-500 ease-out ${
            ready ? 'opacity-100' : 'opacity-0'
          } ${interactive ? '' : 'pointer-events-none'}`}
          maxPixelRatio={2}
          onReady={handleReady}
          onUnavailable={handleUnavailable}
        >
          <SolidColor color={STAGE_COLOR} />
          <RadialGradient
            id="idmy57d5e08xk0em5mr"
            center={{ x: 0.5, y: 0.49 }}
            colorSpace="oklab"
            radius={0.78}
            opacity={look.poolOpacity}
            stops={[
              { color: '#1a3177', position: 0 },
              { color: '#0c1738', position: 0.46 },
              { color: '#04060f', position: 1 },
            ]}
          />
          <Circle
            id="idmy57d95lp61xirbtk"
            center={{ x: 0.02, y: 0 }}
            color="#ff8f5e"
            opacity={look.emberOpacity}
            radius={0.78}
            softness={0.96}
          />
          <Circle
            id="idmy57dcembxmpve48f"
            center={{ x: 0.99, y: 0.97 }}
            color="#3a66ff"
            opacity={look.glacierOpacity}
            radius={0.72}
            softness={0.96}
          />
          <Glass
            id="idmy57dnigwg407bzwr"
            aberration={0.45}
            cutout
            edgeSoftness={0.05}
            fresnel={0.62}
            fresnelColor="#dfe9ff"
            fresnelSoftness={0.11}
            highlight={0.8}
            highlightColor="#fff3e2"
            highlightSoftness={0.35}
            innerZoom={1.18}
            lightAngle={305}
            refraction={1.35}
            shape={SHAPE}
            thickness={0.5}
            opacity={look.glassOpacity}
            transform={{ scale: look.glassScale, rotation: look.glassRotation }}
          >
            <Swirl blend={55} colorA="#2438f2" colorB="#9bdcff" colorSpace="oklab" detail={3.5} speed={swirlSpeed} />
            <Blob
              center={{ x: 0.35, y: 0.33 }}
              colorA="#ffb47d"
              colorB="#ff6b63"
              colorSpace="oklab"
              deformation={0.36}
              highlightColor="#fff0da"
              highlightIntensity={0.45}
              seed={7}
              size={0.17}
              softness={0.4}
              speed={seedSpeed}
            />
            <Blob
              center={{ type: 'mouse-position', momentum: 0.2, smoothing: 0.2 }}
              colorA="#ffd08a"
              colorB="#ff7b5c"
              colorSpace="oklab"
              deformation={0.34}
              highlightColor="#fff4e2"
              highlightIntensity={0.75}
              seed={23}
              size={0.085}
              softness={0.38}
              speed={blobSpeed}
            />
          </Glass>
        </Shader>
      ) : (
        <img
          src={STATIC_SRC}
          alt=""
          width="512"
          height="512"
          draggable="false"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
};

/**
 * The static, tightly-cropped tile of the mark — for small brand chips,
 * avatars, buttons and other spots where a full WebGPU canvas would be overkill.
 */
export const PulseMarkTile = memo(function PulseMarkTile({
  className = '',
  alt = '',
  size = 128,
  src = STATIC_TILE_SRC,
  ...rest
}) {
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      draggable="false"
      decoding="async"
      className={className}
      {...rest}
    />
  );
});

export default memo(PulseMark);
