import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';

interface LiquidCardProps {
  title: string;
  subtitle: string;
  image?: string;
  className?: string;
}

export const LiquidCard = ({ title, subtitle, image, className = "" }: LiquidCardProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef(new THREE.Vector2(-1000, -1000));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const { width: containerWidth, height: containerHeight } = container.getBoundingClientRect();
    
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(containerWidth, containerHeight);
    container.appendChild(renderer.domElement);

    const width = containerWidth * window.devicePixelRatio;
    const height = containerHeight * window.devicePixelRatio;

    const renderTargetA = new THREE.WebGLRenderTarget(width, height, {
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
    });
    const renderTargetB = new THREE.WebGLRenderTarget(width, height, {
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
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
            pVel += delta * (-2.0 * pressure + p_right + p_left + p_up + p_down) / 4.0;
            pressure += delta * pVel;
            pVel -= 0.01 * delta * pressure;
            pVel *= 0.99;
            pressure *= 0.99;
            vec2 mouseUV = mouse / resolution;
            if(mouse.x > -100.0) {
                float dist = distance(uv, mouseUV);
                if(dist <= 0.05) pressure += 2.0 * (1.0 - dist / 0.05);
            }
            gl_FragColor = vec4(pressure, pVel, (p_right - p_left) / 2.0, (p_up - p_down) / 2.0);
        }
      `
    });

    const displayMaterial = new THREE.ShaderMaterial({
      uniforms: {
        textureA: { value: null },
        textureB: { value: null },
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
        varying vec2 vUv;
        void main() {
            vec4 data = texture2D(textureA, vUv);
            vec2 distortion = 0.1 * data.zw;
            vec4 color = texture2D(textureB, vUv + distortion);
            vec3 normal = normalize(vec3(-data.z * 2.0, 0.5, -data.w * 2.0));
            float specular = pow(max(0.0, dot(normal, normalize(vec3(-3, 10, 3)))), 40.0) * 0.5;
            gl_FragColor = color + vec4(specular);
        }
      `,
      transparent: true,
    });

    if (image) {
      new THREE.TextureLoader().load(image, (tex) => {
        displayMaterial.uniforms.textureB.value = tex;
        setLoaded(true);
      });
    } else {
        // Fallback placeholder
        const canvas = document.createElement('canvas');
        canvas.width = 512; canvas.height = 512;
        const ctx = canvas.getContext('2d')!;
        const grad = ctx.createLinearGradient(0, 0, 512, 512);
        grad.addColorStop(0, '#3b82f6'); grad.addColorStop(1, '#8b5cf6');
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 512);
        displayMaterial.uniforms.textureB.value = new THREE.CanvasTexture(canvas);
        setLoaded(true);
    }

    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), displayMaterial);
    scene.add(plane);
    const simScene = new THREE.Scene();
    const simPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), simulationMaterial);
    simScene.add(simPlane);

    let rtA = renderTargetA, rtB = renderTargetB, frame = 0, animationId: number;
    const render = () => {
      simulationMaterial.uniforms.textureA.value = rtA.texture;
      simulationMaterial.uniforms.frame.value = frame++;
      renderer.setRenderTarget(rtB);
      renderer.render(simScene, camera);
      displayMaterial.uniforms.textureA.value = rtB.texture;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      [rtA, rtB] = [rtB, rtA];
      animationId = requestAnimationFrame(render);
    };
    render();

    const handlePointer = (e: any) => {
      const rect = container.getBoundingClientRect();
      mouseRef.current.x = (e.clientX - rect.left) * window.devicePixelRatio;
      mouseRef.current.y = (rect.height - (e.clientY - rect.top)) * window.devicePixelRatio;
    };

    container.addEventListener('pointermove', handlePointer);
    return () => {
      cancelAnimationFrame(animationId);
      container.removeEventListener('pointermove', handlePointer);
      renderer.dispose(); rtA.dispose(); rtB.dispose();
    };
  }, [image]);

  return (
    <motion.div 
      whileHover={{ scale: 1.02 }}
      className={`relative w-80 h-96 rounded-2xl overflow-hidden shadow-2xl border border-white/10 group ${className}`}
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors duration-500" />
      <div className="absolute bottom-0 left-0 p-6 w-full text-white z-10">
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-xs font-mono uppercase tracking-widest opacity-70 mb-1">{subtitle}</motion.p>
        <motion.h3 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="text-2xl font-display font-bold leading-tight">{title}</motion.h3>
      </div>
    </motion.div>
  );
};
