import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Sparkles,
  Image as ImageIcon,
  Target,
  Bookmark,
  MessageSquareCode,
  Copy,
  Check,
  Send,
  Plus,
  Trash2,
  ExternalLink,
  TrendingUp,
  Layers,
  Zap,
  Globe,
  Smartphone,
  Search,
  ThumbsUp,
  MessageCircle,
  Share2,
  MoreHorizontal,
  ChevronRight,
  Sliders,
  Wand2,
  RefreshCw,
  AlertCircle,
  Menu,
  X,
  ArrowUpRight,
  BarChart3,
  Rocket
} from 'lucide-react';

// ==========================================
// GEMINI API HELPERS (Exponential Backoff)
// ==========================================
const apiKey = ""; // Canvas provides the key automatically at runtime

async function fetchWithRetry(url, options, maxRetries = 4) {
  let delay = 1000;
  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        if (response.status === 429 || response.status >= 500) {
          throw new Error(`HTTP ${response.status}`);
        }
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `HTTP Error ${response.status}`);
      }
      return await response.json();
    } catch (err) {
      if (i === maxRetries - 1) throw err;
      await new Promise((res) => setTimeout(res, delay));
      delay *= 2;
    }
  }
}

async function generateStructuredAdCopy({ productName, audience, platform, objective, tone, extraContext }) {
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
  
  const systemInstruction = `You are Merobell's Elite Performance Marketing AI, specialized in direct-response copywriting, Meta Ads, Google Search Ads, LinkedIn, TikTok, and YouTube scripts. Generate 3 distinct, high-converting ad variations tailored specifically to the requested platform, objective, and tone. Do NOT use placeholders. Make the copy punchy, formatted with clean line breaks, emojis where appropriate for social platforms, and actionable visual creative briefs.`;

  const userPrompt = `Create 3 high-converting ad variations for:
- Product/Service: ${productName}
- Target Audience: ${audience}
- Platform: ${platform}
- Objective: ${objective}
- Tone of Voice: ${tone}
- Additional Offer/Context: ${extraContext || "None"}`;

  const payload = {
    contents: [{ parts: [{ text: userPrompt }] }],
    systemInstruction: { parts: [{ text: systemInstruction }] },
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            angle: { type: "STRING", description: "e.g. Pain-Agitate-Solve, Social Proof, Curiosity Gap" },
            hook: { type: "STRING", description: "Scroll-stopping opening line" },
            primaryText: { type: "STRING", description: "Full body ad copy with clean formatting/bullets" },
            headline: { type: "STRING", description: "Short, punchy high-converting headline" },
            cta: { type: "STRING", description: "Button text e.g. Shop Now, Get Free Audit" },
            visualBrief: { type: "STRING", description: "Detailed prompt/brief for designing the ad creative or video" }
          },
          required: ["angle", "hook", "primaryText", "headline", "cta", "visualBrief"]
        }
      }
    }
  };

  const result = await fetchWithRetry(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("No ad variations returned from AI.");
  return JSON.parse(text);
}

async function generateMarketingImage(prompt) {
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent?key=${apiKey}`;
  const payload = {
    contents: [{
      role: 'user',
      parts: [{ text: `High-converting commercial digital advertising visual, studio lighting, sleek modern aesthetic: ${prompt}` }]
    }],
    generationConfig: {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: "1:1" }
    }
  };

  const result = await fetchWithRetry(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const part = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
  if (!part) throw new Error("Failed to generate image.");
  return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
}

async function generateStrategyFunnel({ niche, budget, goal, audience }) {
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
  const systemInstruction = `You are a Chief Marketing Officer and Paid Media Strategist. Build a concise, actionable full-funnel digital marketing strategy and audience persona breakdown.`;
  const userPrompt = `Build a campaign strategy & funnel for:
- Business / Niche: ${niche}
- Monthly Ad Budget: ${budget}
- Primary Goal: ${goal}
- Target Audience: ${audience}

Structure it clearly with:
1. Ideal Audience Personas (Demographics, Pain Points, Buying Triggers)
2. Top-of-Funnel (TOFU) Strategy & Hooks
3. Middle-of-Funnel (MOFU) Retargeting Strategy
4. Bottom-of-Funnel (BOFU) Conversion & Offer Strategy
5. Recommended Budget Allocation & KPIs to Track`;

  const payload = {
    contents: [{ parts: [{ text: userPrompt }] }],
    systemInstruction: { parts: [{ text: systemInstruction }] }
  };

  const result = await fetchWithRetry(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  return result?.candidates?.[0]?.content?.parts?.[0]?.text || "No strategy generated.";
}

async function sendChatMessageToStrategist(history, newMessage) {
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
  const systemInstruction = `You are Merobell AI Strategist, an elite digital marketing advisor built exclusively for media buyers, performance marketers, and agencies. Answer questions about ROAS optimization, Meta/Google/TikTok campaign structures, A/B testing frameworks, creative fatigue, and landing page conversion rates. Keep answers tactical, structured, and crisp.`;

  const contents = [
    ...history.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }]
    })),
    { role: 'user', parts: [{ text: newMessage }] }
  ];

  const payload = {
    contents,
    systemInstruction: { parts: [{ text: systemInstruction }] }
  };

  const result = await fetchWithRetry(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  return result?.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I couldn't process that right now.";
}

// ==========================================
// INITIAL DATA & TEMPLATES
// ==========================================
const QUICK_TEMPLATES = [
  {
    id: 'saas',
    name: 'B2B SaaS Launch',
    badge: 'LinkedIn / Meta',
    productName: 'FlowSync AI Workflow Automation',
    audience: 'Founders, Ops Managers & Agency Owners',
    platform: 'LinkedIn',
    objective: 'Leads',
    tone: 'Professional',
    extraContext: '14-day free trial, saves 12+ hours/week on manual reporting'
  },
  {
    id: 'ecom',
    name: 'E-Commerce DTC Drop',
    badge: 'Meta / TikTok',
    productName: 'AeroGlow LED Skincare Mask',
    audience: 'Women 22-45 interested in clean beauty & skincare',
    platform: 'Meta Ads',
    objective: 'Conversions',
    tone: 'Urgent',
    extraContext: '30% OFF Summer Launch + 60-day money-back guarantee'
  },
  {
    id: 'agency',
    name: 'Marketing Agency Lead Gen',
    badge: 'Meta / YouTube',
    productName: 'ScaleX Performance Ads Partner',
    audience: 'E-commerce brands doing $50k-$250k/month',
    platform: 'Meta Ads',
    objective: 'Leads',
    tone: 'Direct Response',
    extraContext: 'Free 15-min ad account audit + 3.5x ROAS guarantee framework'
  },
  {
    id: 'realestate',
    name: 'Luxury Real Estate',
    badge: 'Google / Meta',
    productName: 'Skyline Residences Penthouse Collection',
    audience: 'High-net-worth investors & families looking for luxury homes',
    platform: 'Google Ads',
    objective: 'Leads',
    tone: 'Luxury',
    extraContext: 'Private virtual & in-person VIP tours available this weekend'
  }
];

const INITIAL_SAVED_ADS = [
  {
    id: 'sample-1',
    createdAt: 'Dec 26, 2026',
    productName: 'Merobell Pro Suite',
    platform: 'Meta Ads',
    objective: 'Conversions',
    angle: 'Pain-Agitate-Solve',
    hook: 'Still spending 6 hours a day writing ad copy that barely hits 1.2x ROAS? 🛑',
    primaryText: 'Top 1% performance marketers don’t guess their hooks—they test faster.\n\nWith Merobell AI, generate:\n✅ Scroll-stopping Meta & TikTok hooks\n✅ Platform-native primary text\n✅ High-converting visual creative briefs\n\nLaunch 10x more winning variations in under 60 seconds.',
    headline: 'Scale Your Ads 10x Faster with AI',
    cta: 'Start Free Trial',
    visualBrief: 'Split screen showing a stressed marketer with messy spreadsheets on the left vs a sleek glowing dark-mode AI dashboard generating winning ads on the right. Vibrant indigo & emerald lighting.'
  }
];

// ==========================================
// BRAND LOGO COMPONENT
// ==========================================
const MerobellLogo = ({ compact = false }) => (
  <div className="flex items-center gap-3 select-none">
    <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-emerald-400 shadow-lg shadow-indigo-500/25">
      <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
      </svg>
    </div>
    {!compact && (
      <div className="flex flex-col">
        <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-indigo-100 to-emerald-300 bg-clip-text text-transparent leading-none">
          Merobell
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400/90 mt-1">
          AI Ad Suite
        </span>
      </div>
    )}
  </div>
);

// ==========================================
// MAIN APP COMPONENT
// ==========================================
export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Saved Ads Library State
  const [savedAds, setSavedAds] = useState(INITIAL_SAVED_ADS);

  // Toast Notification State (replaces alert())
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  // Copy feedback state
  const [copiedId, setCopiedId] = useState(null);
  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('Copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // ------------------------------------------
  // AI Ad Generator State
  // ------------------------------------------
  const [adForm, setAdForm] = useState({
    productName: '',
    audience: '',
    platform: 'Meta Ads',
    objective: 'Conversions',
    tone: 'Direct Response',
    extraContext: ''
  });
  const [generatedAds, setGeneratedAds] = useState([]);
  const [isGeneratingAds, setIsGeneratingAds] = useState(false);
  const [adError, setAdError] = useState('');

  const handleGenerateAds = async (e) => {
    e?.preventDefault();
    if (!adForm.productName.trim() || !adForm.audience.trim()) {
      setAdError('Please fill in both Product/Service Name and Target Audience.');
      return;
    }
    setAdError('');
    setIsGeneratingAds(true);
    try {
      const variations = await generateStructuredAdCopy(adForm);
      setGeneratedAds(variations);
      showToast('Generated 3 high-converting ad variations!');
    } catch (err) {
      setAdError(`Generation failed: ${err.message}`);
    } finally {
      setIsGeneratingAds(false);
    }
  };

  const handleSaveAd = (ad) => {
    const newSaved = {
      ...ad,
      id: `ad-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      productName: adForm.productName || 'Untitled Campaign',
      platform: adForm.platform,
      objective: adForm.objective
    };
    setSavedAds(prev => [newSaved, ...prev]);
    showToast('Ad saved to your Library!');
  };

  const handleDeleteSavedAd = (id) => {
    setSavedAds(prev => prev.filter(a => a.id !== id));
    showToast('Removed from Library', 'info');
  };

  const applyTemplate = (tpl) => {
    setAdForm({
      productName: tpl.productName,
      audience: tpl.audience,
      platform: tpl.platform,
      objective: tpl.objective,
      tone: tpl.tone,
      extraContext: tpl.extraContext
    });
    setActiveTab('generator');
    showToast(`Loaded "${tpl.name}" template`);
  };

  const sendToCreativeStudio = (ad) => {
    setCreativePrompt(ad.visualBrief);
    setMockupData({
      brand: adForm.productName || 'Merobell Client',
      primaryText: ad.primaryText,
      headline: ad.headline,
      cta: ad.cta,
      displayUrl: `${(adForm.productName || 'yourbrand').toLowerCase().replace(/[^a-z0-9]/g, '')}.com`
    });
    setActiveTab('creative');
    showToast('Sent visual brief & copy to Creative Studio!');
  };

  // ------------------------------------------
  // Creative Studio State
  // ------------------------------------------
  const [creativePrompt, setCreativePrompt] = useState(
    'Minimalist luxury skincare bottle surrounded by glowing water ripples on dark obsidian stone, studio product photography, subtle indigo and emerald rim light, high contrast ad aesthetic'
  );
  const [generatedImage, setGeneratedImage] = useState(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageError, setImageError] = useState('');
  const [mockupType, setMockupType] = useState('meta'); // 'meta' or 'google'
  const [mockupData, setMockupData] = useState({
    brand: 'AeroGlow Skincare',
    primaryText: 'Ready for glass skin in just 14 days? Meet our clinical-grade LED Therapy Mask.\n\n✨ Reduces redness & fine lines\n⏱️ Just 10 mins a day\n🔥 30% OFF Summer Launch',
    headline: 'Claim 30% Off + Free Shipping Today',
    cta: 'Shop Now',
    displayUrl: 'aeroglowskin.com/summer-drop'
  });

  const handleGenerateImage = async () => {
    if (!creativePrompt.trim()) return;
    setImageError('');
    setIsGeneratingImage(true);
    try {
      const imgUrl = await generateMarketingImage(creativePrompt);
      setGeneratedImage(imgUrl);
      showToast('AI Ad Visual generated!');
    } catch (err) {
      setImageError(`Image generation failed: ${err.message}`);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // ------------------------------------------
  // AI Strategy & Funnel Builder State
  // ------------------------------------------
  const [strategyForm, setStrategyForm] = useState({
    niche: 'DTC Skincare E-Commerce',
    budget: '$5,000 / month',
    goal: 'Scale profitable customer acquisition at 3.0x+ ROAS',
    audience: 'Women 24-45 in Tier-1 markets interested in clean beauty'
  });
  const [strategyOutput, setStrategyOutput] = useState('');
  const [isGeneratingStrategy, setIsGeneratingStrategy] = useState(false);

  const handleGenerateStrategy = async (e) => {
    e?.preventDefault();
    setIsGeneratingStrategy(true);
    try {
      const res = await generateStrategyFunnel(strategyForm);
      setStrategyOutput(res);
      showToast('Full-funnel strategy built!');
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setIsGeneratingStrategy(false);
    }
  };

  // ------------------------------------------
  // AI Marketing Strategist Chat State
  // ------------------------------------------
  const [chatHistory, setChatHistory] = useState([
    {
      role: 'model',
      text: "Hey! I'm your **Merobell AI Strategist**. Ask me anything about Meta/Google campaign structures, fixing creative fatigue, A/B testing frameworks, or scaling your ROAS."
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isChatLoading]);

  const handleSendChat = async (e) => {
    e?.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;
    const msg = chatInput.trim();
    setChatInput('');
    const updatedHistory = [...chatHistory, { role: 'user', text: msg }];
    setChatHistory(updatedHistory);
    setIsChatLoading(true);
    try {
      const reply = await sendChatMessageToStrategist(chatHistory, msg);
      setChatHistory(prev => [...prev, { role: 'model', text: reply }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { role: 'model', text: `⚠️ Error connecting to Gemini: ${err.message}` }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Navigation items
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'generator', label: 'AI Ad Generator', icon: Sparkles, badge: 'Core' },
    { id: 'creative', label: 'Creative Studio', icon: ImageIcon },
    { id: 'strategy', label: 'Strategy & Funnel', icon: Target },
    { id: 'assistant', label: 'AI Strategist Chat', icon: MessageSquareCode },
    { id: 'library', label: 'Saved Library', icon: Bookmark, count: savedAds.length }
  ];

  // ==========================================
  // RENDER HELPERS
  // ==========================================
  const renderDashboard = () => (
    <div className="space-y-8 animate-fadeIn">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-slate-900 via-indigo-950/60 to-slate-900 p-6 sm:p-8 shadow-2xl">
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              Powered by Gemini AI for Performance Marketers
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
              Launch Winning Ads in <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-emerald-400 bg-clip-text text-transparent">Seconds, Not Hours</span>
            </h1>
            <p className="text-slate-400 mt-3 text-sm sm:text-base leading-relaxed">
              Generate scroll-stopping hooks, platform-native ad copy, AI visual concepts, and full-funnel strategies tailored exclusively for digital marketers & agencies.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setActiveTab('generator')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              <Wand2 className="w-4 h-4" />
              Create New Ad
            </button>
            <button
              onClick={() => setActiveTab('creative')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-slate-200 font-semibold transition-all cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              Creative Studio
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Ads Generated', value: `${142 + generatedAds.length}`, change: '+28% this wk', icon: Sparkles, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
          { label: 'Active Campaigns', value: '18', change: '4 scaling now', icon: Rocket, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
          { label: 'Saved Library', value: `${savedAds.length}`, change: 'Ready to launch', icon: Bookmark, color: 'text-purple-400', bg: 'bg-purple-500/10' },
          { label: 'Avg. Target ROAS', value: '3.8x', change: 'Above benchmark', icon: TrendingUp, color: 'text-amber-400', bg: 'bg-amber-500/10' }
        ].map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div key={idx} className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 hover:border-slate-700 transition-all">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{stat.label}</span>
                <div className={`p-2 rounded-lg ${stat.bg}`}>
                  <Icon className={`w-4 h-4 ${stat.color}`} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white">{stat.value}</span>
                <span className="text-xs font-medium text-emerald-400">{stat.change}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick-Start Niche Templates */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-400" />
            Quick-Start Marketing Templates
          </h2>
          <button onClick={() => setActiveTab('generator')} className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer">
            Open Custom Generator <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {QUICK_TEMPLATES.map(tpl => (
            <div
              key={tpl.id}
              onClick={() => applyTemplate(tpl)}
              className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/60 hover:bg-slate-800/70 hover:border-indigo-500/40 p-5 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/20">
                    {tpl.badge}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-indigo-400 transition-colors" />
                </div>
                <h3 className="text-sm font-bold text-white group-hover:text-indigo-200 transition-colors">
                  {tpl.name}
                </h3>
                <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">
                  {tpl.audience}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <span>Tone: <strong className="text-slate-200">{tpl.tone}</strong></span>
                <span className="text-emerald-400 font-semibold">{tpl.objective}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Saved Ads */}
      <div>
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-emerald-400" />
          Recent Saved Ads
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {savedAds.slice(0, 2).map(ad => (
            <div key={ad.id} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">{ad.productName}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300">{ad.platform}</span>
                </div>
                <span className="text-xs text-slate-500">{ad.createdAt}</span>
              </div>
              <p className="text-xs font-semibold text-indigo-300 mt-2">"{ad.hook}"</p>
              <p className="text-xs text-slate-400 mt-2 line-clamp-3 whitespace-pre-line">{ad.primaryText}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderGenerator = () => (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fadeIn">
      {/* Left Input Form */}
      <div className="xl:col-span-5 space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-none">AI Ad Generator</h2>
              <p className="text-xs text-slate-400 mt-1">Creates 3 high-converting variations instantly</p>
            </div>
          </div>

          <form onSubmit={handleGenerateAds} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Product or Service Name *</label>
              <input
                type="text"
                placeholder="e.g. Merobell AI CRM, GlowFit Protein"
                value={adForm.productName}
                onChange={e => setAdForm({ ...adForm, productName: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Target Audience *</label>
              <textarea
                rows={2}
                placeholder="e.g. E-commerce founders spending $5k+/mo on Meta ads"
                value={adForm.audience}
                onChange={e => setAdForm({ ...adForm, audience: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Ad Platform</label>
                <select
                  value={adForm.platform}
                  onChange={e => setAdForm({ ...adForm, platform: e.target.value })}
                  className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  <option>Meta Ads</option>
                  <option>Google Ads</option>
                  <option>LinkedIn</option>
                  <option>TikTok / Reels</option>
                  <option>YouTube Ads</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Campaign Objective</label>
                <select
                  value={adForm.objective}
                  onChange={e => setAdForm({ ...adForm, objective: e.target.value })}
                  className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  <option>Conversions</option>
                  <option>Leads</option>
                  <option>Brand Awareness</option>
                  <option>Traffic</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tone of Voice</label>
              <div className="flex flex-wrap gap-2">
                {['Urgent', 'Professional', 'Witty', 'Luxury', 'Direct Response'].map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAdForm({ ...adForm, tone: t })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      adForm.tone === t
                        ? 'bg-indigo-600/25 border-indigo-500 text-indigo-200'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Special Offer / Extra Context (Optional)</label>
              <input
                type="text"
                placeholder="e.g. 20% off first month, Free audit, 30-day guarantee"
                value={adForm.extraContext}
                onChange={e => setAdForm({ ...adForm, extraContext: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {adError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {adError}
              </div>
            )}

            <button
              type="submit"
              disabled={isGeneratingAds}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-emerald-500 hover:opacity-95 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isGeneratingAds ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Generating 3 Ad Variations...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Winning Ads with AI
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Right Generated Output */}
      <div className="xl:col-span-7 space-y-5">
        {generatedAds.length === 0 && !isGeneratingAds && (
          <div className="h-full min-h-[400px] rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/30 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-4">
              <Wand2 className="w-7 h-7 text-indigo-400" />
            </div>
            <h3 className="text-lg font-bold text-white">Ready to create your next winning campaign?</h3>
            <p className="text-sm text-slate-400 max-w-md mt-2">
              Enter your product details and audience on the left, then click Generate to get 3 ready-to-launch ad variations with hooks, headlines, CTAs, and creative briefs.
            </p>
          </div>
        )}

        {isGeneratingAds && (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 animate-pulse space-y-3">
                <div className="h-4 w-32 bg-slate-800 rounded" />
                <div className="h-5 w-3/4 bg-slate-800 rounded" />
                <div className="h-20 w-full bg-slate-800/80 rounded" />
                <div className="h-4 w-1/2 bg-slate-800 rounded" />
              </div>
            ))}
          </div>
        )}

        {!isGeneratingAds && generatedAds.map((ad, idx) => (
          <div key={idx} className="rounded-2xl border border-slate-800 hover:border-indigo-500/40 bg-slate-900/80 p-6 shadow-lg transition-all space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 text-xs font-bold">
                  Variation #{idx + 1}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 text-xs font-semibold">
                  {ad.angle}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => sendToCreativeStudio(ad)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                  Preview in Studio
                </button>
                <button
                  onClick={() => handleSaveAd(ad)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-all cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </div>

            {/* Hook */}
            <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">Scroll-Stopping Hook</span>
                <button onClick={() => handleCopy(ad.hook, `hook-${idx}`)} className="text-slate-400 hover:text-white cursor-pointer">
                  {copiedId === `hook-${idx}` ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-sm font-semibold text-white">{ad.hook}</p>
            </div>

            {/* Primary Text */}
            <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-400">Primary Ad Copy</span>
                <button onClick={() => handleCopy(ad.primaryText, `body-${idx}`)} className="text-slate-400 hover:text-white cursor-pointer">
                  {copiedId === `body-${idx}` ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-sm text-slate-300 whitespace-pre-line leading-relaxed">{ad.primaryText}</p>
            </div>

            {/* Headline & CTA */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">Headline</span>
                  <button onClick={() => handleCopy(ad.headline, `hl-${idx}`)} className="text-slate-400 hover:text-white cursor-pointer">
                    {copiedId === `hl-${idx}` ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <p className="text-sm font-bold text-white">{ad.headline}</p>
              </div>
              <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5 flex flex-col justify-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1">CTA Button</span>
                <span className="inline-block text-center px-3 py-1 rounded-lg bg-indigo-600/30 border border-indigo-500/40 text-indigo-200 text-xs font-bold">
                  {ad.cta}
                </span>
              </div>
            </div>

            {/* Visual Brief */}
            <div className="rounded-xl bg-indigo-950/25 border border-indigo-500/20 p-3.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300 block mb-1">Creative / Visual Brief</span>
              <p className="text-xs text-slate-300 leading-relaxed">{ad.visualBrief}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderCreativeStudio = () => (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fadeIn">
      {/* Controls & Prompt */}
      <div className="xl:col-span-5 space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-none">Creative Studio</h2>
              <p className="text-xs text-slate-400 mt-1">AI Visual Generator & Live Ad Mockups</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">AI Visual Prompt</label>
            <textarea
              rows={4}
              value={creativePrompt}
              onChange={e => setCreativePrompt(e.target.value)}
              placeholder="Describe the ad visual you want Gemini to generate..."
              className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          {imageError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {imageError}
            </div>
          )}

          <button
            onClick={handleGenerateImage}
            disabled={isGeneratingImage}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-indigo-600 hover:opacity-95 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-600/20"
          >
            {isGeneratingImage ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Rendering AI Ad Visual...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Ad Image
              </>
            )}
          </button>

          <hr className="border-slate-800 my-4" />

          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Edit Live Mockup Text</h3>
          <div className="space-y-3">
            <input
              type="text"
              value={mockupData.brand}
              onChange={e => setMockupData({ ...mockupData, brand: e.target.value })}
              placeholder="Brand Name"
              className="w-full rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={mockupData.headline}
              onChange={e => setMockupData({ ...mockupData, headline: e.target.value })}
              placeholder="Headline"
              className="w-full rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={mockupData.cta}
              onChange={e => setMockupData({ ...mockupData, cta: e.target.value })}
              placeholder="CTA Button Text"
              className="w-full rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      </div>

      {/* Live Preview Canvas */}
      <div className="xl:col-span-7">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-6">
            <span className="text-sm font-bold text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-indigo-400" />
              Live Ad Preview
            </span>
            <div className="flex rounded-lg bg-slate-950 p-1 border border-slate-800">
              <button
                onClick={() => setMockupType('meta')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  mockupType === 'meta' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Meta / Instagram
              </button>
              <button
                onClick={() => setMockupType('google')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  mockupType === 'google' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Google Search
              </button>
            </div>
          </div>

          {mockupType === 'meta' ? (
            /* Simulated Meta Feed Card */
            <div className="w-full max-w-md rounded-xl bg-white text-slate-900 overflow-hidden shadow-2xl border border-slate-700/50">
              <div className="flex items-center justify-between p-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-600 to-emerald-400 flex items-center justify-center text-white font-bold text-xs">
                    {mockupData.brand.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight">{mockupData.brand}</p>
                    <p className="text-[10px] text-slate-500">Sponsored • 🌐</p>
                  </div>
                </div>
                <MoreHorizontal className="w-4 h-4 text-slate-500" />
              </div>

              <div className="px-3 pb-2.5 text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                {mockupData.primaryText}
              </div>

              <div className="w-full aspect-square bg-slate-900 flex items-center justify-center relative overflow-hidden">
                {isGeneratingImage ? (
                  <div className="flex flex-col items-center gap-2 text-indigo-300">
                    <RefreshCw className="w-8 h-8 animate-spin" />
                    <span className="text-xs font-medium">Generating Studio Visual...</span>
                  </div>
                ) : generatedImage ? (
                  <img src={generatedImage} alt="Generated AI Ad" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center p-6">
                    <ImageIcon className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                    <p className="text-xs text-slate-400">Click "Generate Ad Image" to preview your AI creative here</p>
                  </div>
                )}
              </div>

              <div className="bg-slate-100 px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase text-slate-500 truncate">{mockupData.displayUrl}</p>
                  <p className="text-xs font-bold text-slate-900 truncate">{mockupData.headline}</p>
                </div>
                <span className="shrink-0 px-3 py-1.5 rounded-md bg-slate-200 text-slate-900 text-xs font-bold">
                  {mockupData.cta}
                </span>
              </div>

              <div className="px-4 py-2 flex items-center justify-between text-slate-500 border-t border-slate-200 text-xs">
                <span className="flex items-center gap-1"><ThumbsUp className="w-3.5 h-3.5" /> Like</span>
                <span className="flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> Comment</span>
                <span className="flex items-center gap-1"><Share2 className="w-3.5 h-3.5" /> Share</span>
              </div>
            </div>
          ) : (
            /* Simulated Google Search Ad */
            <div className="w-full max-w-xl rounded-xl bg-white text-slate-900 p-5 shadow-2xl border border-slate-700/50 space-y-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-slate-900">Sponsored</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">
                  {mockupData.brand.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-800 leading-none">{mockupData.brand}</p>
                  <p className="text-[11px] text-slate-500">https://{mockupData.displayUrl}</p>
                </div>
              </div>
              <h3 className="text-lg font-medium text-blue-700 hover:underline cursor-pointer">
                {mockupData.headline} | Official Site
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {mockupData.primaryText.replace(/\n/g, ' ').slice(0, 160)}...
              </p>
              <div className="pt-2 flex flex-wrap gap-3 text-xs text-blue-700 font-medium">
                <span>{mockupData.cta}</span>
                <span>•</span>
                <span>Pricing & Plans</span>
                <span>•</span>
                <span>Case Studies</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderStrategyBuilder = () => (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fadeIn">
      <div className="xl:col-span-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="p-2 rounded-xl bg-purple-500/15 text-purple-400">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-none">Strategy & Funnel</h2>
              <p className="text-xs text-slate-400 mt-1">AI Full-Funnel Campaign Architect</p>
            </div>
          </div>

          <form onSubmit={handleGenerateStrategy} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Business / Niche</label>
              <input
                type="text"
                value={strategyForm.niche}
                onChange={e => setStrategyForm({ ...strategyForm, niche: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Monthly Ad Budget</label>
              <input
                type="text"
                value={strategyForm.budget}
                onChange={e => setStrategyForm({ ...strategyForm, budget: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Primary Objective</label>
              <input
                type="text"
                value={strategyForm.goal}
                onChange={e => setStrategyForm({ ...strategyForm, goal: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Target Audience</label>
              <textarea
                rows={3}
                value={strategyForm.audience}
                onChange={e => setStrategyForm({ ...strategyForm, audience: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={isGeneratingStrategy}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-purple-600/20"
            >
              {isGeneratingStrategy ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Building Funnel Strategy...
                </>
              ) : (
                <>
                  <Target className="w-4 h-4" />
                  Build Full-Funnel Strategy
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      <div className="xl:col-span-8">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 min-h-[420px]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white">Generated Strategy Blueprint</h3>
            {strategyOutput && (
              <button
                onClick={() => handleCopy(strategyOutput, 'strategy-doc')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {copiedId === 'strategy-doc' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Blueprint
              </button>
            )}
          </div>
          {strategyOutput ? (
            <div className="prose prose-invert max-w-none text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">
              {strategyOutput}
            </div>
          ) : (
            <div className="h-72 flex flex-col items-center justify-center text-center">
              <BarChart3 className="w-10 h-10 text-slate-600 mb-3" />
              <p className="text-sm text-slate-400 max-w-sm">
                Configure your niche and ad budget on the left to generate a complete TOFU / MOFU / BOFU strategy and audience persona breakdown.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderAssistant = () => (
    <div className="flex flex-col h-[calc(100vh-140px)] min-h-[500px] rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden shadow-xl animate-fadeIn">
      <div className="p-4 border-b border-slate-800 bg-slate-900 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-400 flex items-center justify-center text-white">
            <MessageSquareCode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white leading-none">Merobell AI Strategist</h2>
            <span className="text-[11px] text-emerald-400 flex items-center gap-1 mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Online • Digital Marketing Expert
            </span>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {chatHistory.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-indigo-600 text-white rounded-br-sm'
                  : 'bg-slate-800/90 border border-slate-700/60 text-slate-200 rounded-bl-sm'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        {isChatLoading && (
          <div className="flex justify-start">
            <div className="bg-slate-800/90 border border-slate-700/60 rounded-2xl rounded-bl-sm px-4 py-3 text-sm text-indigo-300 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Thinking like a CMO...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSendChat} className="p-4 border-t border-slate-800 bg-slate-950/60 flex items-center gap-2">
        <input
          type="text"
          value={chatInput}
          onChange={e => setChatInput(e.target.value)}
          placeholder="Ask about ROAS optimization, A/B tests, CBO vs ABO, or ad hooks..."
          className="flex-1 rounded-xl bg-slate-900 border border-slate-700/80 px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={isChatLoading || !chatInput.trim()}
          className="p-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition-all cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );

  const renderLibrary = () => (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Saved Ad Library</h2>
          <p className="text-xs text-slate-400 mt-1">{savedAds.length} winning ads saved in this session</p>
        </div>
        <button
          onClick={() => setActiveTab('generator')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Ad
        </button>
      </div>

      {savedAds.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 p-12 text-center">
          <Bookmark className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-sm text-slate-400">Your library is empty. Generate some ads and click "Save".</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {savedAds.map(ad => (
            <div key={ad.id} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">{ad.productName}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">{ad.platform}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">{ad.objective}</span>
                    <span className="text-[10px] text-slate-500">{ad.createdAt}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteSavedAd(ad.id)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs font-semibold text-indigo-300">"{ad.hook}"</p>
              <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">{ad.primaryText}</p>
              <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-white">{ad.headline}</span>
                <button
                  onClick={() => handleCopy(`${ad.hook}\n\n${ad.primaryText}\n\nHeadline: ${ad.headline}\nCTA: ${ad.cta}`, ad.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  {copiedId === ad.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy All
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // ==========================================
  // MAIN LAYOUT
  // ==========================================
  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex font-sans antialiased selection:bg-indigo-500/30">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-950/95 border-r border-slate-800/80 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-6 flex items-center justify-between border-b border-slate-800/60">
          <MerobellLogo />
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-indigo-600/25 to-purple-600/15 text-white border border-indigo-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? 'text-indigo-400' : 'text-slate-500'}`} />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-500/20 text-emerald-300">
                    {item.badge}
                  </span>
                )}
                {item.count !== undefined && (
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-800 text-slate-300">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/60">
          <div className="rounded-xl bg-gradient-to-br from-indigo-950/70 to-slate-900 border border-indigo-500/25 p-3.5">
            <p className="text-xs font-bold text-white flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              Marketer Pro Mode
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Connected to Gemini AI for copy, visuals & strategy.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-slate-950/80 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-white capitalize">
              {navItems.find(n => n.id === activeTab)?.label || 'Merobell'}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              AI Ready
            </span>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && renderDashboard()}
          {activeTab === 'generator' && renderGenerator()}
          {activeTab === 'creative' && renderCreativeStudio()}
          {activeTab === 'strategy' && renderStrategyBuilder()}
          {activeTab === 'assistant' && renderAssistant()}
          {activeTab === 'library' && renderLibrary()}
        </main>
      </div>

      {/* Custom Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 border border-indigo-500/40 shadow-2xl text-sm font-medium text-white animate-bounce">
          <Check className="w-4 h-4 text-emerald-400" />
          {toast.message}
        </div>
      )}
    </div>
  );
}