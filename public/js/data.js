// TruthLens knowledge base: manipulation lexicons, source reputation, authorities, quiz.

// Each tactic: patterns (regex source strings, case-insensitive), weight, colour token, explanation.
export const TACTICS = {
  sensational: {
    label: "Sensationalism",
    color: "#f472b6",
    weight: 4,
    why: "Exaggerated, dramatic wording designed to grab attention rather than inform.",
    patterns: [
      "shocking", "shock(?:ed|s)? (?:the )?(?:world|nation|internet)", "unbelievable", "mind[- ]?blowing", "jaw[- ]?dropping",
      "bombshell", "explosive", "insane", "incredible", "stunning", "astonishing", "outrageous", "horrifying",
      "unprecedented", "earth[- ]?shattering", "game[- ]?changer", "you won'?t believe", "epic", "massive",
      "goes viral", "breaks the internet", "miracle", "nightmare", "apocalyptic", "chilling",
    ],
  },
  clickbait: {
    label: "Clickbait",
    color: "#fb923c",
    weight: 5,
    why: "Curiosity-gap phrasing that withholds information to make you click or share.",
    patterns: [
      "you won'?t believe", "what happen(?:s|ed) next", "this one (?:simple )?trick", "doctors hate", "number \\d+ will",
      "the truth about", "here'?s why", "what they (?:found|discovered)", "will blow your mind", "you need to see",
      "can'?t stop (?:watching|talking)", "the real reason", "nobody is talking about", "find out (?:why|how|what)",
      "is this the end of", "watch (?:before|till the end)", "wait (?:for|until) the end",
    ],
  },
  fear: {
    label: "Fear-mongering",
    color: "#a78bfa",
    weight: 3,
    why: "Language that triggers fear to bypass careful thinking.",
    patterns: [
      "deadly", "terrifying", "catastroph(?:e|ic)", "panic", "doomsday", "lethal", "toxic", "poison(?:ous|ed|ing)?",
      "killer", "danger(?:ous)?", "threat(?:ens)?", "collapse", "wipe(?:d)? out", "extinction", "outbreak",
      "silent killer", "ticking time bomb", "you(?:'re| are) at risk", "before it'?s too late",
    ],
  },
  anger: {
    label: "Outrage bait",
    color: "#f87171",
    weight: 3,
    why: "Words built to provoke anger and moral outrage, which spreads faster than facts.",
    patterns: [
      "disgusting", "disgraceful", "traitor(?:s)?", "corrupt", "evil", "betray(?:al|ed)", "scandal(?:ous)?",
      "furious", "slams", "destroys", "obliterates", "humiliates", "rips into", "blasts", "shameful",
      "criminal(?:s)?", "lies", "liar(?:s)?", "treason", "outrage",
    ],
  },
  urgency: {
    label: "False urgency",
    color: "#facc15",
    weight: 5,
    why: "Pressure to act or share immediately — a classic hallmark of hoaxes and chain messages.",
    patterns: [
      "share (?:this )?before (?:it'?s )?(?:deleted|removed|banned)", "share (?:this )?(?:now|immediately|with everyone)",
      "forward (?:this )?to (?:everyone|all|\\d+)", "spread the word", "act now", "urgent", "breaking",
      "they(?:'re| are) deleting", "will be (?:deleted|removed|banned)", "going to be banned", "copy and paste",
      "pass (?:it|this) on", "don'?t ignore", "must (?:read|watch|share)", "before they take (?:it|this) down",
    ],
  },
  conspiracy: {
    label: "Conspiracy framing",
    color: "#34d399",
    weight: 6,
    why: "Claims of hidden plots or suppressed truth — framing that makes any counter-evidence 'part of the cover-up'.",
    patterns: [
      "cover[- ]?up", "(?:they|he|she|it) (?:don|doesn)'?t want you to know", "(?:mainstream|lamestream) media (?:won'?t|will not|refuses|is hiding)",
      "wake up", "sheeple", "hoax", "plandemic", "scamdemic", "deep state", "hidden agenda", "big pharma",
      "new world order", "the elites?", "false flag", "globalists?", "suppressed", "banned (?:video|study|cure)",
      "what they'?re not telling you", "do your own research", "msm", "controlled opposition", "depopulation",
      "chemtrails?", "microchip(?:s|ped)?", "secret (?:plan|plot|documents?)", "puppet masters?", "open your eyes",
    ],
  },
  vague: {
    label: "Vague sourcing",
    color: "#60a5fa",
    weight: 4,
    why: "Anonymous or unverifiable attribution — 'experts say' with no names, institutions or links.",
    patterns: [
      "experts (?:say|claim|warn|agree)", "scientists (?:say|claim|warn|agree)", "studies (?:show|prove|say)",
      "research (?:shows|proves)", "sources (?:say|claim|tell|confirm)", "many (?:people )?are saying",
      "it is (?:being )?(?:said|reported|rumou?red)", "insiders?(?: say| claim| reveal)?", "a (?:doctor|nurse|scientist|friend|source) (?:said|told|confirmed)",
      "according to (?:some|many|reports|sources)", "people are saying", "word is", "allegedly", "rumou?rs? (?:say|has it)",
      "a friend of a friend", "my (?:cousin|uncle|aunt|friend) who works",
    ],
  },
  absolutes: {
    label: "Absolutes & certainty",
    color: "#22d3ee",
    weight: 2,
    why: "Overconfident absolutes. Real science and reporting usually carry nuance and uncertainty.",
    patterns: [
      "100%", "guaranteed", "proven", "proof", "undeniable", "always", "never", "everyone knows", "nobody",
      "totally", "completely", "absolutely", "without a doubt", "once and for all", "definitive(?:ly)?", "the only way",
    ],
  },
  pseudoscience: {
    label: "Health / pseudo-science",
    color: "#4ade80",
    weight: 6,
    why: "Miracle-cure and anti-science claims — among the most harmful kinds of misinformation.",
    patterns: [
      "miracle cure", "cures? (?:cancer|diabetes|covid|everything|all diseases)", "detox(?:ify)?", "natural remedy",
      "boost(?:s)? your immune", "5g", "vaccines? (?:cause|causes|contain)", "alkaline water", "superfood",
      "doctors are (?:shocked|baffled|stunned)", "ancient (?:secret|remedy)", "flush(?:es)? out toxins", "toxins",
      "chemicals in your", "kills? (?:the )?(?:virus|coronavirus|cancer) in", "big pharma",
    ],
  },
  tribal: {
    label: "Us-vs-them",
    color: "#e879f9",
    weight: 3,
    why: "Divides readers into heroes and enemies, appealing to identity instead of evidence.",
    patterns: [
      "real (?:patriots|americans|citizens|people)", "they want", "those people", "the enemy", "our enemies",
      "true believers", "liberals? (?:want|are)", "conservatives? (?:want|are)", "libtards?", "leftists? (?:want|are)", "right-wingers? (?:want|are)",
      "snowflakes?", "us vs\\.? them", "the establishment",
    ],
  },
};

// Signals that INCREASE credibility.
export const CREDIBILITY = [
  { label: "Named attribution", re: /\b(?:according to|said|told|stated|announced|confirmed)\s+(?:the\s+)?(?:[A-Z][a-z]+\s?){1,4}/g, weight: 4 },
  { label: "Official institution cited", re: /\b(?:World Health Organization|WHO|CDC|NIH|NASA|ESA|UN|United Nations|IMF|World Bank|Reuters|Associated Press|AP|AFP|BBC|Ministry of|Department of|University|Institute|Federal Reserve|European Commission|IPCC|NOAA|FDA|EMA|ICMR|RBI|Supreme Court|Parliament|Congress)\b/g, weight: 3 },
  { label: "Research reference", re: /\b(?:peer[- ]reviewed|published in|journal|study (?:published|led by)|clinical trial|meta-analysis|randomi[sz]ed|data from|survey of|sample of)\b/gi, weight: 4 },
  { label: "Hedged / careful language", re: /\b(?:may|might|could|suggests?|preliminary|estimated|approximately|likely|unclear|not yet known|according to early)\b/gi, weight: 2 },
  { label: "Specific dates", re: /\b(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:,\s*\d{4})?|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{4}-\d{2}-\d{2})\b/g, weight: 2 },
  { label: "Direct quotes", re: /["“][^"”]{12,}["”]/g, weight: 2 },
  { label: "Links / references", re: /\bhttps?:\/\/[^\s)]+/g, weight: 2 },
];

// ---------- Source reputation ----------
export const REPUTABLE = {
  "reuters.com": "International wire service with strict sourcing standards",
  "apnews.com": "Associated Press — nonprofit wire service",
  "afp.com": "Agence France-Presse — international wire service",
  "bbc.com": "Public broadcaster (UK)", "bbc.co.uk": "Public broadcaster (UK)",
  "npr.org": "Public radio (US)", "pbs.org": "Public broadcaster (US)",
  "theguardian.com": "Established newspaper (UK)", "nytimes.com": "Established newspaper (US)",
  "washingtonpost.com": "Established newspaper (US)", "wsj.com": "Established newspaper (US)",
  "ft.com": "Financial Times", "economist.com": "The Economist", "bloomberg.com": "Business news",
  "aljazeera.com": "International broadcaster", "dw.com": "Deutsche Welle — public broadcaster (Germany)",
  "france24.com": "International broadcaster (France)", "cbc.ca": "Public broadcaster (Canada)",
  "abc.net.au": "Public broadcaster (Australia)", "thehindu.com": "Established newspaper (India)",
  "indianexpress.com": "Established newspaper (India)", "hindustantimes.com": "Newspaper (India)",
  "scmp.com": "South China Morning Post", "japantimes.co.jp": "Newspaper (Japan)",
  "nature.com": "Peer-reviewed science journal", "science.org": "Peer-reviewed science journal",
  "thelancet.com": "Peer-reviewed medical journal", "nejm.org": "Peer-reviewed medical journal",
  "bmj.com": "Peer-reviewed medical journal", "pubmed.ncbi.nlm.nih.gov": "NIH biomedical literature database",
  "who.int": "World Health Organization", "cdc.gov": "US Centers for Disease Control", "nih.gov": "US National Institutes of Health",
  "nasa.gov": "NASA", "esa.int": "European Space Agency", "noaa.gov": "US weather & climate agency",
  "ipcc.ch": "UN climate science panel", "un.org": "United Nations", "worldbank.org": "World Bank", "imf.org": "International Monetary Fund",
  "nhs.uk": "UK National Health Service", "europa.eu": "European Union", "gov.uk": "UK Government",
  "snopes.com": "Fact-checker", "politifact.com": "Fact-checker", "factcheck.org": "Fact-checker",
  "fullfact.org": "Fact-checker (UK)", "boomlive.in": "Fact-checker (India)", "altnews.in": "Fact-checker (India)",
  "wikipedia.org": "Encyclopedia — good starting point, check its citations",
};

export const SATIRE = [
  "theonion.com", "babylonbee.com", "clickhole.com", "thebeaverton.com", "newsthump.com", "thedailymash.co.uk",
  "waterfordwhispersnews.com", "theshovel.com.au", "fakingnews.com", "duffelblog.com", "thehardtimes.net", "reductress.com",
];

export const UNRELIABLE = {
  "infowars.com": "Repeatedly published conspiracy theories; found liable for defamation",
  "naturalnews.com": "Promotes health misinformation and conspiracy theories",
  "beforeitsnews.com": "User-generated site known for hoaxes and conspiracy content",
  "worldnewsdailyreport.com": "Self-described satirical site whose fabricated stories are widely shared as real",
  "newspunch.com": "Formerly YourNewsWire; repeatedly published false stories",
  "yournewswire.com": "Repeatedly published false stories (now NewsPunch)",
  "empirenews.net": "Fabricated-news site",
  "nationalreport.net": "Fabricated-news site",
  "abcnews.com.co": "Impostor of ABC News that published fabricated stories",
  "realrawnews.com": "Publishes fabricated stories, often with a satire disclaimer",
  "thepeoplesvoice.tv": "Successor of NewsPunch; repeatedly published false stories",
};

// Brands frequently impersonated by look-alike domains.
export const BRANDS = ["reuters", "apnews", "bbc", "cnn", "nytimes", "foxnews", "nbcnews", "abcnews", "cbsnews", "theguardian",
  "washingtonpost", "bloomberg", "aljazeera", "npr", "who", "cdc", "nasa", "usatoday", "ndtv", "thehindu", "timesofindia"];

// ---------- Topic → authoritative sources ----------
const g = (site) => (q) => `https://www.google.com/search?q=${encodeURIComponent(`site:${site} ${q}`)}`;
export const TOPICS = [
  {
    id: "health", label: "Health & Medicine", icon: "🩺",
    keywords: ["health", "disease", "virus", "covid", "vaccine", "vaccin", "cancer", "doctor", "hospital", "cure", "medicine", "drug", "pandemic", "flu", "diet", "immune", "infection", "symptom", "treatment", "detox", "pharma", "outbreak", "measles", "diabetes"],
    sources: [
      { name: "World Health Organization", url: "https://www.who.int", search: g("who.int") },
      { name: "CDC", url: "https://www.cdc.gov", search: g("cdc.gov") },
      { name: "MedlinePlus (NIH)", url: "https://medlineplus.gov", search: (q) => `https://vsearch.nlm.nih.gov/vivisimo/cgi-bin/query-meta?v%3Aproject=medlineplus&query=${encodeURIComponent(q)}` },
      { name: "Cochrane Library (evidence reviews)", url: "https://www.cochranelibrary.com", search: (q) => `https://www.cochranelibrary.com/search?searchBy=1&searchText=${encodeURIComponent(q)}` },
      { name: "PubMed (research papers)", url: "https://pubmed.ncbi.nlm.nih.gov", search: (q) => `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(q)}` },
    ],
  },
  {
    id: "climate", label: "Climate & Environment", icon: "🌍",
    keywords: ["climate", "global warming", "carbon", "emission", "temperature", "weather", "hurricane", "flood", "drought", "wildfire", "ice", "sea level", "pollution", "environment", "greenhouse", "heatwave"],
    sources: [
      { name: "IPCC (UN climate panel)", url: "https://www.ipcc.ch", search: g("ipcc.ch") },
      { name: "NASA Climate", url: "https://science.nasa.gov/climate-change/", search: g("science.nasa.gov") },
      { name: "NOAA", url: "https://www.noaa.gov", search: g("noaa.gov") },
      { name: "Copernicus Climate Service (EU)", url: "https://climate.copernicus.eu", search: g("climate.copernicus.eu") },
    ],
  },
  {
    id: "space", label: "Space & Astronomy", icon: "🚀",
    keywords: ["nasa", "space", "asteroid", "planet", "moon", "mars", "sun", "solar", "comet", "galaxy", "alien", "ufo", "orbit", "eclipse", "darkness", "meteor", "satellite", "esa"],
    sources: [
      { name: "NASA", url: "https://www.nasa.gov", search: g("nasa.gov") },
      { name: "ESA", url: "https://www.esa.int", search: g("esa.int") },
      { name: "NASA Center for Near-Earth Object Studies", url: "https://cneos.jpl.nasa.gov", search: g("jpl.nasa.gov") },
    ],
  },
  {
    id: "politics", label: "Politics & Elections", icon: "🗳️",
    keywords: ["election", "vote", "voting", "ballot", "president", "prime minister", "minister", "government", "parliament", "congress", "senate", "law", "bill", "policy", "party", "campaign", "politician", "democrat", "republican", "fraud", "rigged"],
    sources: [
      { name: "Reuters Fact Check", url: "https://www.reuters.com/fact-check/", search: (q) => `https://www.reuters.com/site-search/?query=${encodeURIComponent(q)}` },
      { name: "AP News", url: "https://apnews.com", search: (q) => `https://apnews.com/search?q=${encodeURIComponent(q)}` },
      { name: "Official legislation records", url: "https://www.congress.gov", search: (q) => `https://www.google.com/search?q=${encodeURIComponent(q + " official government statement")}` },
      { name: "Your national election commission", url: "https://www.google.com/search?q=national+election+commission", search: (q) => `https://www.google.com/search?q=${encodeURIComponent(q + " election commission")}` },
    ],
  },
  {
    id: "economy", label: "Economy & Finance", icon: "💹",
    keywords: ["economy", "inflation", "gdp", "recession", "stock", "market", "bank", "money", "tax", "price", "crypto", "bitcoin", "unemployment", "jobs", "interest rate", "currency", "debt", "investment", "scheme", "loan"],
    sources: [
      { name: "IMF Data", url: "https://www.imf.org/en/Data", search: g("imf.org") },
      { name: "World Bank Open Data", url: "https://data.worldbank.org", search: (q) => `https://data.worldbank.org/indicator?q=${encodeURIComponent(q)}` },
      { name: "Investor.gov (scam alerts)", url: "https://www.investor.gov", search: g("investor.gov") },
      { name: "Reuters Markets", url: "https://www.reuters.com/markets/", search: (q) => `https://www.reuters.com/site-search/?query=${encodeURIComponent(q)}` },
    ],
  },
  {
    id: "science", label: "Science & Research", icon: "🔬",
    keywords: ["scientist", "study", "research", "discover", "experiment", "physics", "biology", "chemistry", "brain", "dna", "gene", "evolution", "fossil", "species", "lab"],
    sources: [
      { name: "Google Scholar", url: "https://scholar.google.com", search: (q) => `https://scholar.google.com/scholar?q=${encodeURIComponent(q)}` },
      { name: "Nature", url: "https://www.nature.com", search: (q) => `https://www.nature.com/search?q=${encodeURIComponent(q)}` },
      { name: "Science (AAAS)", url: "https://www.science.org", search: (q) => `https://www.science.org/action/doSearch?AllField=${encodeURIComponent(q)}` },
      { name: "PubMed", url: "https://pubmed.ncbi.nlm.nih.gov", search: (q) => `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(q)}` },
    ],
  },
  {
    id: "tech", label: "Technology & AI", icon: "🤖",
    keywords: ["5g", "ai", "artificial intelligence", "deepfake", "phone", "app", "whatsapp", "facebook", "google", "internet", "hack", "data", "privacy", "chip", "robot", "chatgpt", "instagram", "tiktok", "account"],
    sources: [
      { name: "ITU (UN telecom agency)", url: "https://www.itu.int", search: g("itu.int") },
      { name: "Official company newsroom / help center", url: "https://www.google.com/search?q=official+newsroom", search: (q) => `https://www.google.com/search?q=${encodeURIComponent(q + " official blog OR newsroom OR help center")}` },
      { name: "Wired / Ars Technica reporting", url: "https://arstechnica.com", search: g("arstechnica.com") },
    ],
  },
  {
    id: "conflict", label: "War, Conflict & World", icon: "🕊️",
    keywords: ["war", "military", "army", "attack", "missile", "bomb", "troops", "invasion", "ceasefire", "refugee", "terror", "conflict", "nato", "border", "strike"],
    sources: [
      { name: "UN OCHA / ReliefWeb", url: "https://reliefweb.int", search: (q) => `https://reliefweb.int/updates?search=${encodeURIComponent(q)}` },
      { name: "Reuters World", url: "https://www.reuters.com/world/", search: (q) => `https://www.reuters.com/site-search/?query=${encodeURIComponent(q)}` },
      { name: "AP News", url: "https://apnews.com", search: (q) => `https://apnews.com/search?q=${encodeURIComponent(q)}` },
      { name: "BBC Verify", url: "https://www.bbc.com/news/reality_check", search: g("bbc.com") },
    ],
  },
  {
    id: "disaster", label: "Disasters & Emergencies", icon: "🌋",
    keywords: ["earthquake", "tsunami", "volcano", "cyclone", "storm", "evacuat", "disaster", "emergency", "landslide", "tornado"],
    sources: [
      { name: "USGS Earthquakes", url: "https://earthquake.usgs.gov", search: g("usgs.gov") },
      { name: "GDACS (global disaster alerts)", url: "https://www.gdacs.org", search: g("gdacs.org") },
      { name: "ReliefWeb", url: "https://reliefweb.int", search: (q) => `https://reliefweb.int/updates?search=${encodeURIComponent(q)}` },
    ],
  },
  {
    id: "food", label: "Food Safety", icon: "🍎",
    keywords: ["food", "eat", "drink", "water", "sugar", "meat", "fruit", "vegetable", "recall", "contaminat", "plastic rice", "egg", "milk"],
    sources: [
      { name: "FDA Food Safety", url: "https://www.fda.gov/food", search: g("fda.gov") },
      { name: "EFSA (EU Food Safety)", url: "https://www.efsa.europa.eu", search: g("efsa.europa.eu") },
      { name: "WHO Food Safety", url: "https://www.who.int/health-topics/food-safety", search: g("who.int") },
    ],
  },
];

export const GENERAL_SOURCES = [
  { name: "Reuters", url: "https://www.reuters.com", search: (q) => `https://www.reuters.com/site-search/?query=${encodeURIComponent(q)}` },
  { name: "AP News", url: "https://apnews.com", search: (q) => `https://apnews.com/search?q=${encodeURIComponent(q)}` },
  { name: "BBC News", url: "https://www.bbc.com/news", search: (q) => `https://www.bbc.co.uk/search?q=${encodeURIComponent(q)}` },
  { name: "Google News (compare coverage)", url: "https://news.google.com", search: (q) => `https://news.google.com/search?q=${encodeURIComponent(q)}` },
];

export const FACT_CHECKERS = [
  { name: "Google Fact Check Explorer", icon: "🔎", search: (q) => `https://toolbox.google.com/factcheck/explorer/search/${encodeURIComponent(q)};hl=en` },
  { name: "Snopes", icon: "🧐", search: (q) => `https://www.snopes.com/search/?q=${encodeURIComponent(q)}` },
  { name: "PolitiFact", icon: "⚖️", search: (q) => `https://www.politifact.com/search/?q=${encodeURIComponent(q)}` },
  { name: "Reuters Fact Check", icon: "📰", search: (q) => `https://www.google.com/search?q=${encodeURIComponent("site:reuters.com/fact-check " + q)}` },
  { name: "AP Fact Check", icon: "📡", search: (q) => `https://www.google.com/search?q=${encodeURIComponent("site:apnews.com/ap-fact-check " + q)}` },
  { name: "AFP Fact Check", icon: "🌐", search: (q) => `https://www.google.com/search?q=${encodeURIComponent("site:factcheck.afp.com " + q)}` },
  { name: "FactCheck.org", icon: "✅", search: (q) => `https://www.factcheck.org/?s=${encodeURIComponent(q)}` },
  { name: "Full Fact", icon: "🇬🇧", search: (q) => `https://fullfact.org/search/?q=${encodeURIComponent(q)}` },
  { name: "BOOM Live", icon: "🇮🇳", search: (q) => `https://www.google.com/search?q=${encodeURIComponent("site:boomlive.in " + q)}` },
  { name: "Alt News", icon: "🇮🇳", search: (q) => `https://www.google.com/search?q=${encodeURIComponent("site:altnews.in " + q)}` },
];

export const STOPWORDS = new Set(("a an the and or but if then so of to in on at by for with from as is are was were be been being this that these those it its " +
  "they them their there here you your we our us i me my he she his her him not no yes do does did done have has had will would can could should may might must " +
  "just very really more most much many some any all every each into over under about after before again also than too only own same such what which who whom " +
  "whose when where why how know want doesn didn share told said says out up down off new now one two get got gets let lets make made like going go via per s t don won isn aren wasn weren").split(" "));

export const SAMPLES = {
  fake: `🚨 BREAKING!!! Doctors are SHOCKED by this one simple trick that CURES diabetes in 3 days — and Big Pharma doesn't want you to know!!! Experts say the mainstream media is hiding the truth about this miracle cure. A nurse told my cousin that hospitals are being paid to cover it up. Share this before it gets deleted!!! WAKE UP people, they are poisoning us with toxins and only natural remedies work 100%. Forward to everyone you love!`,
  real: `The World Health Organization said on Tuesday that global measles cases rose by about 20% in 2023 compared with the previous year, according to a report published jointly with the US Centers for Disease Control and Prevention. The agencies estimated that 10.3 million people were infected, and said the increase was likely driven by gaps in vaccination coverage that widened during the COVID-19 pandemic. "Measles vaccine has saved more lives than any other vaccine," WHO Director-General Tedros Adhanom Ghebreyesus said in a statement. The report noted that data from some countries remain preliminary.`,
  mixed: `Scientists warn that sea levels could rise dramatically this century, and some say coastal cities may be underwater soon. A new study published in Nature suggests ice loss in Greenland has accelerated, but experts claim the situation is far worse than governments admit. This could be catastrophic for millions of people.`,
};

// ---------- Fake-or-Fact game ----------
export const QUIZ = [
  { text: "NASA confirms Earth will experience six days of total darkness in December due to a solar storm.", answer: "fake", explain: "A hoax that recirculates almost every year since 2012. NASA has never announced it — a solar storm cannot black out the Sun." },
  { text: "NASA's DART spacecraft deliberately crashed into an asteroid moon and measurably changed its orbit.", answer: "real", explain: "True. In 2022 DART hit Dimorphos and shortened its orbit around Didymos by about 32 minutes — the first planetary-defence test." },
  { text: "Drinking hot water every 15 minutes flushes viruses out of your body and prevents COVID-19.", answer: "fake", explain: "Debunked by WHO and fact-checkers. Drinking water does not kill or 'wash away' respiratory viruses." },
  { text: "Scotland's official national animal is the unicorn.", answer: "real", explain: "True. The unicorn has been a Scottish heraldic symbol for centuries and is its national animal." },
  { text: "5G mobile networks spread the coronavirus.", answer: "fake", explain: "False. Viruses cannot travel on radio waves; COVID-19 spread widely in countries with no 5G network." },
  { text: "Octopuses have three hearts and blue blood.", answer: "real", explain: "True. Two hearts pump blood through the gills, one through the body, and copper-based haemocyanin makes their blood blue." },
  { text: "The Great Wall of China is easily visible from the Moon with the naked eye.", answer: "fake", explain: "A long-standing myth. The wall is far too narrow; astronauts report it is very hard to see even from low Earth orbit." },
  { text: "Bananas are naturally slightly radioactive.", answer: "real", explain: "True — they contain potassium-40. The dose is tiny and completely harmless." },
  { text: "WhatsApp will start charging every user unless you forward this message to 10 contacts.", answer: "fake", explain: "A chain-message hoax. WhatsApp has repeatedly denied it — and forwarding a message could never change billing." },
  { text: "The Eiffel Tower can grow about 15 cm taller in summer heat.", answer: "real", explain: "True. Thermal expansion of the iron makes it grow slightly on hot days." },
  { text: "Humans only use 10% of their brains, scientists confirm.", answer: "fake", explain: "A myth. Brain imaging shows we use virtually all of our brain, just not all regions at once." },
  { text: "A group of orcas off Spain and Portugal has been repeatedly ramming and damaging sailboats.", answer: "real", explain: "True. Since 2020, Iberian orcas have interacted with hundreds of boats, sometimes damaging rudders." },
  { text: "Lightning never strikes the same place twice.", answer: "fake", explain: "False. Tall structures like the Empire State Building are struck by lightning many times a year." },
  { text: "Wombats produce cube-shaped poop.", answer: "real", explain: "True. The elasticity of their intestinal walls shapes droppings into cubes — a finding that won an Ig Nobel Prize." },
  { text: "Bill Gates admitted that COVID vaccines contain microchips to track people.", answer: "fake", explain: "Fabricated. No vaccine contains microchips; the claim twisted an unrelated research project about digital vaccine records." },
  { text: "Finland gives expectant parents a free 'baby box' that can double as the baby's first bed.", answer: "real", explain: "True. Finland's maternity package has been offered since 1938 and includes clothes and care items." },
  { text: "Eating carrots lets you see in the dark.", answer: "fake", explain: "A WWII propaganda myth used to hide radar technology. Vitamin A supports eye health but gives no night vision." },
  { text: "Goldfish have a memory span of only three seconds.", answer: "fake", explain: "A myth. Studies show goldfish can remember things for months and can be trained." },
];

// ---------- Known recurring hoaxes ----------
// Matched against the text; a match caps the score and shows the debunk.
export const HOAXES = [
  { re: /\b(?:three|six|3|6|15|several)\s+days?\s+of\s+(?:total\s+|complete\s+)?darkness\b/i, title: "“Days of darkness” hoax", fact: "No space agency has ever predicted days of global darkness. This hoax has circulated almost every year since 2012, usually with NASA’s name attached.", query: "NASA days of darkness hoax" },
  { re: /\bmars\b.{0,60}\b(?:as (?:big|large) as|same size as)\s+(?:the\s+)?moon\b/i, title: "“Mars as big as the Moon” hoax", fact: "Mars never appears larger than a bright star to the naked eye. The hoax began with a 2003 email that was misread and has recirculated every August since.", query: "Mars as big as moon hoax" },
  { re: /\b(?:whatsapp|facebook|instagram|messenger)\b.{0,80}\b(?:will (?:start )?(?:charg|be(?:come)? paid|make .{0,20}public|delete)|forward this|copy and paste|share this message)/i, title: "Social-media chain-message hoax", fact: "Platforms announce policy changes through official channels, never through chain messages. Forwarding or pasting a message cannot change your account’s terms or billing.", query: "WhatsApp chain message hoax" },
  { re: /\b5g\b.{0,80}\b(?:covid|coronavirus|virus|pandemic|cancer)|\b(?:covid|coronavirus|virus)\b.{0,80}\b5g\b/i, title: "5G – COVID conspiracy", fact: "Viruses cannot travel on radio waves or mobile networks. COVID-19 spread widely in many countries that had no 5G network.", query: "5G coronavirus false" },
  { re: /\b(?:vaccines?|jabs?)\b.{0,60}\b(?:microchips?|tracking chips?|nanochips?|magnetic|graphene)\b|\bmicrochips?\b.{0,40}\bvaccines?\b/i, title: "Vaccine microchip myth", fact: "Vaccines contain no microchips, magnets or tracking devices. The ingredients of approved vaccines are publicly listed by regulators.", query: "vaccine microchip claim fact check" },
  { re: /\b(?:hot water|garlic|lemon|gargl\w*|salt water|cow urine|bleach)\b.{0,80}\b(?:kills?|cures?|prevents?|destroys?)\b.{0,40}\b(?:corona|covid|virus)/i, title: "Home-remedy “cure” for COVID-19", fact: "WHO has debunked claims that hot water, garlic, lemon, salt water or similar remedies kill or prevent the coronavirus. Some (like drinking bleach) are dangerous.", query: "WHO mythbusters coronavirus remedies" },
  { re: /\bunesco\b.{0,80}\b(?:best|declared|named)\b/i, title: "“UNESCO declares … the best in the world” hoax", fact: "UNESCO does not rank national anthems, currencies, leaders or cities as the ‘best in the world’. These forwards are recurring hoaxes.", query: "UNESCO best in the world hoax" },
  { re: /\b(?:zero gravity|lose weight|float|reduce(?:d)? gravity)\b.{0,80}\b(?:planet(?:ary)? alignment|jupiter|pluto)\b|\b(?:jupiter|pluto)\b.{0,80}\b(?:gravity|float)\b/i, title: "Planetary-alignment gravity hoax", fact: "Planetary alignments have no noticeable effect on gravity on Earth. The ‘Jovian–Plutonian gravitational effect’ began as an April Fools’ joke in 1976.", query: "planetary alignment zero gravity hoax" },
  { re: /\bplastic (?:rice|eggs?|cabbage|sugar)\b/i, title: "“Plastic food” rumour", fact: "Food-safety authorities have investigated repeated ‘plastic rice/eggs’ claims and found no evidence of such products being sold.", query: "plastic rice fact check" },
  { re: /\b(?:bill gates|elon musk|mark zuckerberg|jeff bezos|mukesh ambani)\b.{0,80}\b(?:giv(?:e|ing) away|free money|share this|send you|\$\d+|₹\s?\d+)/i, title: "Billionaire giveaway scam", fact: "‘Share this and a billionaire will send you money’ posts are scams or engagement bait. No such giveaways exist.", query: "billionaire giveaway share scam" },
  { re: /\b(?:turn off|switch off)\b.{0,40}\b(?:phones?|mobiles?)\b.{0,80}\b(?:cosmic|radiation|rays|planet)/i, title: "“Turn off your phone tonight — cosmic rays” hoax", fact: "No space agency has issued warnings to switch off phones because of cosmic radiation. This WhatsApp forward has circulated for years.", query: "cosmic rays turn off phone hoax" },
  { re: /\b(?:baking soda|lemon|turmeric|apricot seeds?|alkaline)\b.{0,80}\bcures?\b.{0,20}\bcancer\b|\bcancer\b.{0,40}\bcure\b.{0,40}\b(?:hidden|suppressed|they don'?t want)/i, title: "Suppressed cancer cure myth", fact: "There is no secret or suppressed cure for cancer. Home remedies like baking soda or lemon do not cure cancer, and some (apricot seeds) can be poisonous.", query: "cancer cure myth fact check" },
  { re: /\bchemtrails?\b/i, title: "Chemtrails conspiracy", fact: "Aircraft contrails are condensed water vapour. A 2016 survey of 77 atmospheric scientists found no evidence of a secret spraying programme.", query: "chemtrails fact check" },
];
