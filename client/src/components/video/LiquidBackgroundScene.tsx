import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';

// We import the background image
import bgImage from '@/assets/images/abstract-gradient.png';

export const LiquidBackgroundScene = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef(new THREE.Vector2(-1000, -1000));
  const [loaded, setLoaded] = useState(false);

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

    // Use HalfFloatType for better compatibility across devices for render targets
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
            pressure *= 0.999; // Damping

            vec2 mouseUV = mouse / resolution;
            if(mouse.x > -100.0) {
                float dist = distance(uv, mouseUV);
                if(dist <= 0.03) {
                    pressure += 2.0 * (1.0 - dist / 0.03);
                }
            }

            // Add autonomous ambient ripples
            float t = time * 0.8;
            vec2 dropPos1 = vec2(sin(t * 1.3) * 0.3 + 0.5, cos(t * 0.8) * 0.3 + 0.5);
            vec2 dropPos2 = vec2(cos(t * 0.9) * 0.4 + 0.5, sin(t * 1.1) * 0.4 + 0.5);
            
            if(distance(uv, dropPos1) <= 0.015) {
                pressure += 0.5 * (1.0 - distance(uv, dropPos1) / 0.015);
            }
            if(distance(uv, dropPos2) <= 0.01) {
                pressure += 0.4 * (1.0 - distance(uv, dropPos2) / 0.01);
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
            vec2 distortion = 0.2 * data.zw; // Refraction strength
            
            // Background image lookup with chromatic aberration
            float r = texture2D(textureB, vUv + distortion + vec2(0.002)).r;
            float g = texture2D(textureB, vUv + distortion).g;
            float b = texture2D(textureB, vUv + distortion - vec2(0.002)).b;
            vec4 color = vec4(r, g, b, 1.0);

            // Compute normals for specular highlighting
            vec3 normal = normalize(vec3(-data.z * 2.0, 0.5, -data.w * 2.0));
            vec3 lightDir = normalize(vec3(-3.0, 10.0, 3.0));
            float specular = pow(max(0.0, dot(normal, lightDir)), 80.0) * 2.0;

            // Optional subtle blue/cyan tint to specular highlights
            vec3 specColor = vec3(0.8, 0.9, 1.0) * specular;

            gl_FragColor = vec4(color.rgb + specColor, 1.0);
        }
      `,
      transparent: true,
    });

    // Texture loader for background
    const loader = new THREE.TextureLoader();
    loader.load(bgImage, (tex) => {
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
      
      // Simulate Step
      simulationMaterial.uniforms.textureA.value = rtA.texture;
      simulationMaterial.uniforms.frame.value = frame;
      simulationMaterial.uniforms.time.value = elapsed;
      
      renderer.setRenderTarget(rtB);
      renderer.render(simScene, camera);

      // Display Step
      displayMaterial.uniforms.textureA.value = rtB.texture;
      displayMaterial.uniforms.time.value = elapsed;
      
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);

      // Ping-pong buffers swap
      const temp = rtA;
      rtA = rtB;
      rtB = temp;

      frame++;
      animationId = requestAnimationFrame(render);
    };

    render();

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      renderer.setSize(w, h);
      
      const dpr = Math.min(window.devicePixelRatio, 2);
      const pw = w * dpr;
      const ph = h * dpr;
      
      rtA.setSize(pw, ph);
      rtB.setSize(pw, ph);
      simulationMaterial.uniforms.resolution.value.set(pw, ph);
    };

    window.addEventListener('resize', handleResize);

    // Auto-swirl effect for video
    const moveInterval = setInterval(() => {
        const time = Date.now() * 0.001;
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        const rx = window.innerWidth * 0.4;
        const ry = window.innerHeight * 0.4;
        
        // Simulating figure-8 motion
        mouseRef.current.x = (cx + Math.sin(time * 1.5) * rx) * window.devicePixelRatio;
        mouseRef.current.y = (cy + Math.sin(time * 3.0) * ry * 0.5) * window.devicePixelRatio;
    }, 16);

    return () => {
      cancelAnimationFrame(animationId);
      clearInterval(moveInterval);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      rtA.dispose();
      rtB.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <motion.div 
      className="absolute inset-0 w-full h-full bg-black overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* Background container for ThreeJS canvas */}
      <motion.div 
        ref={containerRef} 
        initial={{ opacity: 0 }}
        animate={{ opacity: loaded ? 1 : 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 2 }}
        className="absolute inset-0 w-full h-full" 
      />
      
      {/* Foreground typographic layer */}
      <div className="absolute inset-0 flex flex-col justify-center items-center pointer-events-none z-10 p-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, filter: 'blur(20px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0.9, filter: 'blur(20px)' }}
          transition={{ duration: 2, ease: [0.16, 1, 0.3, 1], delay: 0.5 }}
          className="text-center relative"
        >
          {/* Main title with blend mode for depth */}
          <h1 className="text-white font-display text-[12vw] leading-none font-bold tracking-tighter uppercase mix-blend-overlay opacity-90 drop-shadow-2xl">
            Liquid
          </h1>
          {/* Subtitle with gradient */}
          <h1 className="text-transparent bg-clip-text bg-gradient-to-r from-blue-300 to-purple-400 font-display text-[12vw] leading-none font-bold tracking-tighter uppercase drop-shadow-2xl mt-[-2vw]">
            Glass
          </h1>
        </motion.div>
        
        {/* Supporting text staggered */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          transition={{ duration: 1.5, delay: 1.5, ease: "easeOut" }}
          className="mt-12 flex gap-4 items-center"
        >
          <div className="w-12 h-[1px] bg-white/50" />
          <p className="text-white/80 font-mono text-sm tracking-[0.3em] uppercase">
            WebGL Fluid Dynamics
          </p>
          <div className="w-12 h-[1px] bg-white/50" />
        </motion.div>
      </div>
    </motion.div>
  );
};
