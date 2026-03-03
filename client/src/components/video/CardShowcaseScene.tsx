import React from 'react';
import { motion } from 'framer-motion';
import { LiquidCard } from './LiquidCard';
import bgDark from '@/assets/images/abstract-gradient.png';
import bgLight from '@/assets/images/abstract-gradient-light.png';

export const CardShowcaseScene = () => {
  return (
    <div className="absolute inset-0 w-full h-full bg-[#050505] flex items-center justify-center gap-8 p-10 overflow-hidden">
      <div className="absolute top-10 left-10">
        <motion.h2 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-white font-display text-4xl font-bold uppercase tracking-tighter"
        >
            Component <span className="text-blue-500 italic">Library</span>
        </motion.h2>
      </div>

      <LiquidCard 
        title="Deep Space" 
        subtitle="Vortex Simulation" 
        image={bgDark}
        className="rotate-[-2deg]"
      />
      
      <LiquidCard 
        title="Soft Pastel" 
        subtitle="Fluid Refraction" 
        image={bgLight}
        className="mt-12 rotate-[2deg]"
      />

      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.4 }}
        className="absolute -bottom-20 -right-20 w-96 h-96 bg-blue-600/20 blur-[120px] rounded-full"
      />
    </div>
  );
};
