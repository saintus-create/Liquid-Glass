// Video Template - Replace ReplitLoadingScene with your scenes

import { AnimatePresence } from 'framer-motion';
import { useVideoPlayer } from '@/lib/video';
import { LiquidBackgroundScene } from './LiquidBackgroundScene';

const SCENE_DURATIONS = {
  liquid: 15000,
};

export default function VideoTemplate() {
  const { currentScene } = useVideoPlayer({
    durations: SCENE_DURATIONS,
  });

  return (
    <div
      className="w-full h-screen overflow-hidden relative bg-black"
    >
      {/* mode="wait" = sequential, "sync" = simultaneous, "popLayout" = new snaps in while old animates out */}
      <AnimatePresence mode="wait">
        {currentScene === 0 && (
          <LiquidBackgroundScene key="liquid" />
        )}
      </AnimatePresence>
    </div>
  );
}
