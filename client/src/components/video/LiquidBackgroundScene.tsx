import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';

// We import the background images
import bgImageDark from '@/assets/images/abstract-gradient.png';
import bgImageLight from '@/assets/images/abstract-gradient-light.png';

interface LiquidBackgroundProps {
  mode?: 'light' | 'dark';
  interactive?: boolean;
}

export const LiquidBackgroundScene = ({ mode = 'dark', interactive = true }: LiquidBackgroundProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef(new THREE.Vector2(-1000, -1000));
  const [loaded, setLoaded] = useState(false);
  const isDark = mode === 'dark';

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    const width = window.innerWidth * window.devicePixelRatio;
    const height = window.innerHeight * window.devicePixelRatio;

    const renderTargetA = new THREE.WebGLRenderTarget(width, height, {
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    const renderTargetB = new THREE.WebGLRenderTarget(width, height, {
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    const simulationMaterial = new THREE.ShaderMaterial({
      uniforms: {
        textureA: { value: null },
        mouse: { value: mouseRef.current },
        resolution: { value: new THREE.Vector2(width, height) },
        time: { value: 0 },
        frame: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D textureA;
        uniform vec2 mouse;
        uniform vec2 resolution;
        uniform float time;
        uniform int frame;
        varying vec2 vUv;

        const float delta = 1.4;

        void main() {
            vec2 uv = vUv;
            if (frame == 0) {
                gl_FragColor = vec4(0.0);
                return;
            }

            vec4 data = texture2D(textureA, uv);
            float pressure = data.x;
            float pVel = data.y;

            vec2 texelSize = 1.0 / resolution;
            float p_right = texture2D(textureA, uv + vec2(texelSize.x, 0.0)).x;
            float p_left = texture2D(textureA, uv + vec2(-texelSize.x, 0.0)).x;
            float p_up = texture2D(textureA, uv + vec2(0.0, texelSize.y)).x;
            float p_down = texture2D(textureA, uv + vec2(0.0, -texelSize.y)).x;

            if (uv.x <= texelSize.x) p_left = p_right;
            if (uv.x >= 1.0 - texelSize.x) p_right = p_left;
            if (uv.y <= texelSize.y) p_down = p_up;
            if (uv.y >= 1.0 - texelSize.y) p_up = p_down;

            pVel += delta * (-2.0 * pressure + p_right + p_left) / 4.0;
            pVel += delta * (-2.0 * pressure + p_up + p_down) / 4.0;

            pressure += delta * pVel;
            pVel -= 0.005 * delta * pressure;
            pVel *= 1.0 - 0.002 * delta;
            pressure *= 0.999;

            vec2 mouseUV = mouse / resolution;
            if(mouse.x > -100.0) {
                float dist = distance(uv, mouseUV);
                if(dist <= 0.04) {
                    pressure += 1.5 * (1.0 - dist / 0.04);
                }
            }

            // More dispersed ambient ripples
            float t = time * 0.5;
            for(int i = 0; i < 4; i++) {
                float fi = float(i);
                vec2 dropPos = vec2(
                    sin(t * (1.1 + fi * 0.2) + fi * 1.5) * 0.35 + 0.5,
                    cos(t * (0.8 + fi * 0.3) + fi * 2.0) * 0.35 + 0.5
                );
                float dist = distance(uv, dropPos);
                if(dist <= 0.015) {
                    pressure += 0.3 * (1.0 - dist / 0.015);
                }
            }

            gl_FragColor = vec4(pressure, pVel, (p_right - p_left) / 2.0, (p_up - p_down) / 2.0);
        }
      `
    });

    const displayMaterial = new THREE.ShaderMaterial({
      uniforms: {
        textureA: { value: null },
        textureB: { value: null },
        time: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D textureA;
        uniform sampler2D textureB;
        uniform float time;
        varying vec2 vUv;

        void main() {
            vec4 data = texture2D(textureA, vUv);
            vec2 distortion = 0.15 * data.zw;
            
            float r = texture2D(textureB, vUv + distortion + vec2(0.0015)).r;
            float g = texture2D(textureB, vUv + distortion).g;
            float b = texture2D(textureB, vUv + distortion - vec2(0.0015)).b;
            vec4 color = vec4(r, g, b, 1.0);

            vec3 normal = normalize(vec3(-data.z * 2.0, 0.5, -data.w * 2.0));
            vec3 lightDir = normalize(vec3(-3.0, 10.0, 3.0));
            float specular = pow(max(0.0, dot(normal, lightDir)), 60.0) * 1.8;

            gl_FragColor = vec4(color.rgb + vec3(specular), 1.0);
        }
      `,
      transparent: true,
    });

    const loader = new THREE.TextureLoader();
    loader.load(isDark ? bgImageDark : bgImageLight, (tex) => {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      displayMaterial.uniforms.textureB.value = tex;
      setLoaded(true);
    });

    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), displayMaterial);
    scene.add(plane);

    const simScene = new THREE.Scene();
    const simPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), simulationMaterial);
    simScene.add(simPlane);

    let rtA = renderTargetA;
    let rtB = renderTargetB;
    let frame = 0;
    let animationId: number;
    const clock = new THREE.Clock();

    const render = () => {
      const elapsed = clock.getElapsedTime();
      simulationMaterial.uniforms.textureA.value = rtA.texture;
      simulationMaterial.uniforms.frame.value = frame;
      simulationMaterial.uniforms.time.value = elapsed;
      renderer.setRenderTarget(rtB);
      renderer.render(simScene, camera);
      displayMaterial.uniforms.textureA.value = rtB.texture;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      const temp = rtA;
      rtA = rtB;
      rtB = temp;
      frame++;
      animationId = requestAnimationFrame(render);
    };

    render();

    const handleMouseMove = (e: MouseEvent) => {
      if (!interactive) return;
      mouseRef.current.x = e.clientX * window.devicePixelRatio;
      mouseRef.current.y = (window.innerHeight - e.clientY) * window.devicePixelRatio;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!interactive || e.touches.length === 0) return;
      mouseRef.current.x = e.touches[0].clientX * window.devicePixelRatio;
      mouseRef.current.y = (window.innerHeight - e.touches[0].clientY) * window.devicePixelRatio;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      renderer.dispose();
      rtA.dispose();
      rtB.dispose();
    };
  }, [mode, interactive]);

  return (
    <motion.div 
      className={`absolute inset-0 w-full h-full ${isDark ? 'bg-black' : 'bg-white'} overflow-hidden`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
    >
      <motion.div 
        ref={containerRef} 
        initial={{ opacity: 0 }}
        animate={{ opacity: loaded ? 1 : 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 1.5 }}
        className="absolute inset-0 w-full h-full" 
      />
      
      <div className="absolute inset-0 flex flex-col justify-center items-center pointer-events-none z-10 p-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, filter: 'blur(20px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 1.1, filter: 'blur(20px)' }}
          transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
          className="text-center"
        >
          <h1 className={`${isDark ? 'text-white' : 'text-black'} font-display text-[12vw] leading-none font-bold tracking-tighter uppercase mix-blend-difference opacity-90`}>
            {mode === 'dark' ? 'Midnight' : 'Daylight'}
          </h1>
          <h1 className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500 font-display text-[12vw] leading-none font-bold tracking-tighter uppercase mt-[-2vw]">
            Flow
          </h1>
        </motion.div>
      </div>
    </motion.div>
  );
};
