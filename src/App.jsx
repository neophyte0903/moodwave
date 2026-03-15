import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Star, Share2, Play, Moon, Sun, Book, Tv, PlaySquare, Activity, CheckCircle2, AlertCircle } from 'lucide-react';
import { CreateMLCEngine } from '@mlc-ai/web-llm';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// Helper for tailwind class merging
function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Ensure the local storage for favorites
const initFavorites = () => {
  const saved = localStorage.getItem('moodwave_favorites');
  return saved ? JSON.parse(saved) : [];
};

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [webGpuSupported, setWebGpuSupported] = useState(true);

  // Model State
  const engineRef = useRef(null);
  const [engineReady, setEngineReady] = useState(false);
  const [modelLoadingInfo, setModelLoadingInfo] = useState({ text: 'Awaiting ignition...', progress: 0 });
  const [isInitializing, setIsInitializing] = useState(false);

  // App State
  const [moodInput, setMoodInput] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [favorites, setFavorites] = useState(initFavorites);
  const [activeTab, setActiveTab] = useState('home'); // 'home', 'favorites'
  const [activeCategory, setActiveCategory] = useState('All');

  // Toggle theme
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Initial WebGPU Check
  useEffect(() => {
    async function checkWebGPU() {
      const supported = !!navigator.gpu;
      setWebGpuSupported(supported);
    }
    checkWebGPU();
  }, []);

  // Save favorites to local storage
  useEffect(() => {
    localStorage.setItem('moodwave_favorites', JSON.stringify(favorites));
  }, [favorites]);

  const initWebLLM = async () => {
    if (!webGpuSupported) return;
    setIsInitializing(true);
    try {
      const initProgressCallback = (report) => {
        setModelLoadingInfo({ text: report.text, progress: report.progress });
      };
      // Load a fast quantized small model suitable for browser
      const engine = await CreateMLCEngine("Llama-3.2-1B-Instruct-q4f16_1-MLC", { initProgressCallback });
      engineRef.current = engine;
      setEngineReady(true);
    } catch (error) {
      console.error("WebLLM Init Error:", error);
      setModelLoadingInfo({ text: `Critial Error: ${error.message}`, progress: 0 });
    } finally {
      setIsInitializing(false);
    }
  };

  const generateRecommendations = async (overrideMood = null) => {
    const inputToUse = overrideMood || moodInput;
    if (!inputToUse.trim() || !engineReady) return;

    setIsGenerating(true);
    try {
      const prompt = `Based on this mood or request: "${inputToUse}", suggest exactly 6 highly tailored recommendations across various media. 
By "Books" we mean any book ever published.
By "Shows" we mean any TV show or movie present on IMDb.
You must respond with ONLY A VALID JSON ARRAY. No preamble. Each object must have these exact properties:
"title" (string),
"category" (string, must be one of: "Books", "Shows", "Anime"),
"matchPercent" (number between 70 and 99),
"synopsis" (a short, exciting 1-2 sentence description).
Make them energetic and aligned with My Hero Academia vibe if appropriate! Here is the JSON:`;

      const response = await engineRef.current.chat.completions.create({
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
      });

      const replyContent = response.choices[0].message.content;
      // Extract JSON in case there's markdown wrappers
      const match = replyContent.match(/\[[\s\S]*\]/);
      let parsed = [];
      if (match) {
        parsed = JSON.parse(match[0]);
      } else {
        parsed = JSON.parse(replyContent);
      }
      setRecommendations(parsed);
      setActiveTab('results');
    } catch (err) {
      console.error("Generation failed:", err);
      alert("POW! Something went wrong! Try again!");
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleFavorite = (item) => {
    if (favorites.find(f => f.title === item.title)) {
      setFavorites(favorites.filter(f => f.title !== item.title));
    } else {
      setFavorites([...favorites, item]);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    // Could add a toast here
  };

  const randomSurprise = () => {
    const vibes = ["I want to fight a dragon!", "Give me something that makes me cry", "High energy action with cool powers", "A chill slice of life to relax", "Dark mysteries in a cyber city"];
    const randomVibe = vibes[Math.floor(Math.random() * vibes.length)];
    setMoodInput(randomVibe);
    generateRecommendations(randomVibe);
  };

  // Filtered array
  const displayItems = activeTab === 'favorites' ? favorites : recommendations;
  const filteredItems = activeCategory === 'All' ? displayItems : displayItems.filter(i => i.category === activeCategory);

  return (
    <div className="min-h-screen pb-20">
      {/* Background Halftone Pattern */}
      <div className="fixed inset-0 halftone-bg pointer-events-none z-0"></div>

      {/* Header */}
      <header className="relative z-10 p-4 flex justify-between items-center border-b-4 border-black dark:border-white bg-[#2B6CB0] text-white comic-panel rounded-none">
        <h1 className="text-4xl font-bangers tracking-wider text-stroke">MOODWAVE</h1>
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab(activeTab === 'home' ? 'favorites' : 'home')}
            className="p-2 border-2 border-white hover:bg-[#F6AD55] transition-colors rounded shadow-[4px_4px_0_0_rgba(0,0,0,1)] bg-[#E53E3E]"
          >
            <Star className="w-6 h-6 fill-current" />
          </button>
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 border-2 border-white hover:bg-black hover:text-white transition-colors rounded shadow-[4px_4px_0_0_rgba(0,0,0,1)] bg-white text-black"
          >
            {theme === 'dark' ? <Sun className="w-6 h-6" /> : <Moon className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {!webGpuSupported && (
        <div className="bg-red-500 text-white p-4 text-center font-bold relative z-10 border-b-4 border-black">
          <AlertCircle className="inline w-6 h-6 mr-2" />
          Your browser doesn't support WebGPU! You need Chrome Desktop or a compatible browser to run the AI locally.
        </div>
      )}

      <main className="relative z-10 max-w-6xl mx-auto p-4 sm:p-6 mt-6">
        {/* State: Model Not Loaded */}
        {!engineReady && webGpuSupported && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <h2 className="text-5xl md:text-7xl font-bangers text-[#E53E3E] text-stroke mb-8 transform -rotate-2">
              POWERING UP YOUR HERO ENGINE!
            </h2>

            <div className="comic-panel p-8 max-w-2xl w-full bg-white dark:bg-gray-800">
              {isInitializing ? (
                <div className="space-y-6">
                  <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: "linear" }}>
                    <Zap className="w-20 h-20 mx-auto text-[#F6AD55]" />
                  </motion.div>
                  <p className="text-xl font-bold font-bangers tracking-widest bg-clip-text text-transparent bg-gradient-to-r from-[#2B6CB0] to-[#E53E3E]">
                    PLUS ULTRA LOADING...
                  </p>

                  {/* Progress Bar */}
                  <div className="h-8 border-4 border-black dark:border-white bg-gray-200 dark:bg-gray-900 relative overflow-hidden flex items-center">
                    <motion.div
                      className="absolute left-0 top-0 bottom-0 bg-[#F6AD55] action-lines"
                      initial={{ width: 0 }}
                      animate={{ width: `${modelLoadingInfo.progress * 100}%` }}
                    />
                    <span className="relative z-10 w-full text-center font-bold text-black mix-blend-difference">
                      {(modelLoadingInfo.progress * 100).toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-sm font-mono text-gray-600 dark:text-gray-400">
                    {modelLoadingInfo.text}
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <p className="text-lg font-bold">First time setup: We need to download the AI model to your browser. It's about 1GB, but then works completely offline!</p>
                  <button
                    onClick={initWebLLM}
                    className="w-full py-4 text-2xl font-bangers tracking-wider text-white bg-[#E53E3E] border-4 border-black dark:border-white shadow-[8px_8px_0_0_rgba(0,0,0,1)] hover:translate-y-1 hover:shadow-[4px_4px_0_0_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-3"
                  >
                    <Activity className="w-8 h-8" />
                    ACTIVATE QUIRK (DOWNLOAD AI)
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* State: Main Input & Results */}
        {engineReady && (
          <AnimatePresence mode="wait">
            {activeTab === 'home' ? (
              <motion.div
                key="home"
                initial={{ x: -100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 100, opacity: 0 }}
                className="space-y-12"
              >
                {/* Hero / Input */}
                <div className="text-center space-y-6 mt-10">
                  <h2 className="text-5xl md:text-7xl font-bangers text-[#F6AD55] text-stroke uppercase transform -rotate-2 inline-block">
                    FIND YOUR NEXT ADVENTURE!
                  </h2>
                  <div className="max-w-2xl mx-auto relative group">
                    <div className="absolute -inset-2 bg-gradient-to-r from-[#2B6CB0] via-[#E53E3E] to-[#F6AD55] rounded-lg opacity-75 group-hover:opacity-100 blur transition duration-1000 group-hover:duration-200 animate-tilt"></div>
                    <div className="relative comic-panel p-2 flex bg-white dark:bg-gray-800 flex-col">
                      <textarea
                        value={moodInput}
                        onChange={(e) => setMoodInput(e.target.value)}
                        placeholder="What's your vibe right now? e.g. 'I want an explosive underdog story!'"
                        className="w-full h-32 p-4 text-xl outline-none resize-none bg-transparent dark:text-white font-semibold"
                        autoFocus
                      />
                      <div className="flex justify-between items-center p-2 border-t-4 border-black dark:border-white">
                        <button
                          onClick={randomSurprise}
                          className="px-4 py-2 font-bangers text-xl bg-[#F6AD55] text-black border-2 border-black hover:-translate-y-1 transition-transform flex items-center gap-2"
                        >
                          <Zap className="w-5 h-5 fill-current" /> SURPRISE ME
                        </button>
                        <button
                          onClick={() => generateRecommendations()}
                          disabled={!moodInput.trim() || isGenerating}
                          className="px-8 py-3 font-bangers text-2xl bg-[#E53E3E] text-white border-4 border-black shadow-[4px_4px_0_0_rgba(0,0,0,1)] hover:translate-y-1 hover:shadow-[0_0_0_0_rgba(0,0,0,1)] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                          {isGenerating ? <Activity className="w-6 h-6 animate-spin" /> : <Play className="w-6 h-6 fill-current" />}
                          SMASH!! (GENERATE)
                        </button>
                      </div>
                    </div>
                  </div>
                  {/* Mood Chips */}
                  <div className="flex flex-wrap justify-center gap-3 pt-6">
                    {['Energetic', 'Chill', 'Emotional', 'Adventurous', 'Dark'].map(mood => (
                      <button
                        key={mood}
                        onClick={() => setMoodInput(mood)}
                        className="px-6 py-2 border-2 border-dashed border-black dark:border-white font-bangers text-xl hover:bg-[#2B6CB0] hover:text-white hover:border-solid transition-all transform hover:scale-105 hover:rotate-2"
                      >
                        {mood}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="results"
                initial={{ x: 100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -100, opacity: 0 }}
                className="space-y-8"
              >
                {/* Header Actions */}
                <div className="flex justify-between items-center border-b-4 border-black dark:border-white pb-4 bg-white/50 dark:bg-black/50 p-4 comic-panel">
                  <h2 className="text-4xl font-bangers text-[#E53E3E] flex items-center gap-3">
                    {activeTab === 'results' ? 'MISSION RESULTS' : 'FAVORITE ARSENAL'}
                  </h2>
                  <button
                    onClick={() => setActiveTab('home')}
                    className="font-bold underline uppercase flex items-center gap-2"
                  >
                    ← Back to HQ
                  </button>
                </div>

                {/* Filters */}
                <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
                  {['All', 'Books', 'Shows', 'Anime'].map(cat => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={cn(
                        "px-6 py-2 border-4 font-bangers text-xl shadow-[4px_4px_0_0_rgba(0,0,0,1)] whitespace-nowrap",
                        activeCategory === cat
                          ? "bg-[#2B6CB0] text-white border-black"
                          : "bg-white dark:bg-gray-800 text-black dark:text-white border-black dark:border-white"
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Grid */}
                {isGenerating && activeTab === 'results' ? (
                  <div className="flex flex-col items-center justify-center py-20">
                    <motion.div animate={{ rotate: 360, scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1.5 }}>
                      <Zap className="w-24 h-24 text-[#E53E3E]" />
                    </motion.div>
                    <h3 className="text-3xl font-bangers mt-6 animate-pulse text-[#2B6CB0]">SCANNING INTEL...</h3>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {filteredItems.length === 0 ? (
                      <div className="col-span-full text-center py-20 font-bold text-xl">
                        No missions logged yet!
                      </div>
                    ) : (
                      filteredItems.map((item, i) => (
                        <RecommendationCard
                          key={i}
                          item={item}
                          index={i}
                          isFavorite={!!favorites.find(f => f.title === item.title)}
                          onToggleFavorite={() => toggleFavorite(item)}
                          onCopy={() => copyToClipboard(`${item.title} - ${item.synopsis}`)}
                        />
                      ))
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}

// Subcomponent: Recommendation Card
function RecommendationCard({ item, index, isFavorite, onToggleFavorite, onCopy }) {
  const getCategoryIcon = (cat) => {
    switch (cat?.toLowerCase()) {
      case 'anime': return <PlaySquare className="w-5 h-5" />;
      case 'shows': return <Tv className="w-5 h-5" />;
      case 'books': return <Book className="w-5 h-5" />;
      default: return <Star className="w-5 h-5" />;
    }
  };

  const getMatchColor = (percent) => {
    if (percent >= 90) return 'bg-[#E53E3E]';
    if (percent >= 80) return 'bg-[#F6AD55]';
    return 'bg-[#2B6CB0]';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: index * 0.1, type: "spring", stiffness: 100 }}
      whileHover={{ scale: 1.02, rotate: (index % 2 === 0 ? 1 : -1) }}
      className="comic-panel flex flex-col group h-full hover:action-lines"
    >
      <div className="p-5 flex-grow relative z-10 bg-white dark:bg-gray-800 h-full">
        {/* Match Badge */}
        <div className={cn("absolute -top-4 -right-4 w-16 h-16 rounded-full border-4 border-black text-white font-bangers flex items-center justify-center text-xl transform rotate-12 shadow-[4px_4px_0_0_rgba(0,0,0,1)]", getMatchColor(item.matchPercent))}>
          {item.matchPercent}%
        </div>

        <div className="flex items-center gap-2 mb-3 text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          {getCategoryIcon(item.category)}
          {item.category}
        </div>

        <h3 className="text-2xl font-black uppercase leading-tight mb-4 border-b-2 border-black dark:border-white pb-2 break-words">
          {item.title}
        </h3>

        <p className="font-medium text-gray-700 dark:text-gray-300">
          {item.synopsis}
        </p>
      </div>

      <div className="border-t-4 border-black dark:border-white p-3 bg-gray-100 dark:bg-gray-900 flex justify-between relative z-10">
        <button
          onClick={onToggleFavorite}
          className={cn(
            "p-2 border-2 border-black transition-transform hover:scale-110",
            isFavorite ? "bg-[#F6AD55] text-black" : "bg-white text-black"
          )}
          title={isFavorite ? "Remove from Vault" : "Add to Vault"}
        >
          <Star className={cn("w-6 h-6", isFavorite && "fill-current")} />
        </button>
        <button
          onClick={onCopy}
          className="p-2 border-2 border-black bg-[#2B6CB0] text-white hover:bg-[#1A365D] transition-transform hover:scale-110 flex items-center gap-2 font-bold uppercase text-sm"
        >
          <Share2 className="w-5 h-5" /> SHARE
        </button>
      </div>
    </motion.div>
  );
}
