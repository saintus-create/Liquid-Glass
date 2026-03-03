// Video Template - Replace ReplitLoadingScene with your scenes

import { AnimatePresence } from 'framer-motion';
import { useVideoPlayer } from '@/lib/video';
import { LiquidBackgroundScene } from './LiquidBackgroundScene';
import { CardShowcaseScene } from './CardShowcaseScene';

const SCENE_DURATIONS = {
  dark: 6000,
  light: 6000,
  showcase: 8000,
};

export default function VideoTemplate() {
  const { currentScene } = useVideoPlayer({
    durations: SCENE_DURATIONS,
  });

  return (
    <div
      className="w-full h-screen overflow-hidden relative bg-black"
    >
      <AnimatePresence mode="wait">
        {currentScene === 0 && (
          <LiquidBackgroundScene key="dark" mode="dark" interactive={true} />
        )}
        {currentScene === 1 && (
          <LiquidBackgroundScene key="light" mode="light" interactive={true} />
        )}
        {currentScene === 2 && (
          <CardShowcaseScene key="showcase" />
        )}
      </AnimatePresence>
    </div>
  );
}
