const AS_API = "http://localhost:8080/api/farm";
let asShield = false, asSiren = null, asCurrentAudio = null;

document.documentElement.setAttribute("translate", "no");
document.documentElement.classList.add("notranslate");

const HUB_LABELS = {
  Tamil: { title: "⠿ அக்ரிஷீல்ட் கட்டுப்பாட்டு மையம்", pump_on: "💧 பம்ப் ஆன்", pump_off: "🛑 பம்ப் ஆஃப்", shield: "☂️ மழைக் கூரை", alarm: "🚨 சைரன் அலாரம்" },
  English: { title: "⠿ AgriShield Control Center", pump_on: "💧 Pump ON", pump_off: "🛑 Pump OFF", shield: "☂️ Rain Shield", alarm: "🚨 Siren Alarm" },
  Hindi: { title: "⠿ एग्रीशील्ड नियंत्रण केंद्र", pump_on: "💧 पंप चालू", pump_off: "🛑 पंप बंद", shield: "☂️ बारिश छत", alarm: "🚨 सायरन अलार्म" },
  Telugu: { title: "⠿ అగ్రిషీల్డ్ నియంత్రణ కేంద్రం", pump_on: "💧 పంప్ ఆన్", pump_off: "🛑 పంప్ ఆఫ్", shield: "☂️ వర్షం షీల్డ్", alarm: "🚨 సైరన్ అలారం" },
  Malayalam: { title: "⠿ അഗ്രിഷീൽഡ് നിയന്ത്രണ കേന്ദ്രം", pump_on: "💧 പമ്പ് ഓൺ", pump_off: "🛑 പമ്പ് ഓഫ്", shield: "☂️ മഴ ഷീൽഡ്", alarm: "🚨 സൈറൺ അലാറം" }
};

const FULL_UI_DICT = [
  { keys: ["Farm Overview", "பண்ணை மேலோட்டம்", "फार्म अवलोकन", "ఫామ్ అవలోకనం", "ഫാം അവലോകനം"], Tamil: "பண்ணை மேலோட்டம்", English: "Farm Overview", Hindi: "फार्म अवलोकन", Telugu: "ఫామ్ అవలోకనం", Malayalam: "ഫാം അവലോകനം" },
  { keys: ["Agent Center", "Agent Hub", "Agent மையம்", "ஏஜென்ட் மையம்", "एजेंट केंद्र", "ఏజెంట్ కేంద్రం", "ഏജന്റ് കേന്ദ്രം"], Tamil: "ஏஜென்ட் மையம்", English: "Agent Center", Hindi: "एजेंट केंद्र", Telugu: "ఏజెంట్ కేంద్రం", Malayalam: "ഏജന്റ് കേന്ദ്രം" },
  { keys: ["Sensor network", "Sensor Mesh", "Sensor வலைப்பின்னல்", "சென்சார் வலைப்பின்னல்", "सेंसर नेटवर्क", "సెన్సార్ నెట్‌వర్క్", "സെൻസർ ശൃംഖല"], Tamil: "சென்சார் வலைப்பின்னல்", English: "Sensor Network", Hindi: "सेंसर नेटवर्क", Telugu: "సెన్సార్ నెట్‌వర్క్", Malayalam: "സെൻസർ ശൃംഖല" },
  { keys: ["Environment", "சுற்றுச்சூழல்", "पर्यावरण", "పర్యావరణం", "പരിസ്ഥിതി"], Tamil: "சுற்றுச்சூழல்", English: "Environment", Hindi: "पर्यावरण", Telugu: "పర్యావరణం", Malayalam: "പരിസ്ഥിതി" },
  { keys: ["Security Incidents", "பாதுகாப்பு சம்பவங்கள்", "सुरक्षा घटनाएं", "భద్రతా సంఘటనలు", "സുരക്ഷാ സംഭവങ്ങൾ"], Tamil: "பாதுகாப்பு சம்பவங்கள்", English: "Security Incidents", Hindi: "सुरक्षा घटनाएं", Telugu: "భద్రతా సంఘటనలు", Malayalam: "സുരക്ഷാ സംഭവങ്ങൾ" },
  { keys: ["Farmer Contact", "Farmer Connect", "விவசாயி தொடர்பு", "किसान संपर्क", "రైతు సంప్రదింపు", "കർഷക സമ്പർക്കം"], Tamil: "விவசாயி தொடர்பு", English: "Farmer Contact", Hindi: "किसान संपर्क", Telugu: "రైతు సంప్రదింపు", Malayalam: "കർഷക സമ്പർക്കം" },
  { keys: ["Safe smart farming", "Secure Smart Farming", "பாதுகாப்பான ஸ்மார்ட் விவசாயம்", "सुरक्षित स्मार्ट खेती", "సురక్షిత స్మార్ట్ వ్యవసాయం", "സുരക്ഷിത സ്മാർട്ട് കൃഷി"], Tamil: "பாதுகாப்பான ஸ்மார்ட் விவசாயம்", English: "Safe Smart Farming", Hindi: "सुरक्षित स्मार्ट खेती", Telugu: "సురక్షిత స్మార్ట్ వ్యవసాయం", Malayalam: "സുരക്ഷിത സ്മാർട്ട് കൃഷി" },
  { keys: ["Let's save the farm.", "பண்ணையை காப்போம்."], Tamil: "பண்ணையை காப்போம்.", English: "Let's save the farm.", Hindi: "खेत की रक्षा करें।", Telugu: "పొలాన్ని రక్షిద్దాం.", Malayalam: "കൃഷിയിടത്തെ സംരക്ഷിക്കാം." },
  { keys: ["Let's protect the future.", "எதிர்காலத்தை காப்போம்."], Tamil: "எதிர்காலத்தை காப்போம்.", English: "Let's protect the future.", Hindi: "भविष्य सुरक्षित करें।", Telugu: "భవిష్యత్తును కాపాడుదాం.", Malayalam: "ഭാവിയെ സുരക്ഷിതമാക്കാം." },
  { keys: ["Total farm protection", "மொத்த பண்ணை பாதுகாப்பு", "कुल फार्म सुरक्षा", "మొత్తం ఫామ్ భద్రత", "മൊത്തം ഫാം സുരക്ഷ"], Tamil: "மொத்த பண்ணை பாதுகாப்பு", English: "Total Farm Protection", Hindi: "कुल फार्म सुरक्षा", Telugu: "మొత్తం ఫామ్ భద్రత", Malayalam: "മൊത്തം ഫാം സുരക്ഷ" },
  { keys: ["Safe", "பாதுகாப்பானது", "सुरक्षित", "సురక్షితం", "സുരക്ഷിതം"], Tamil: "பாதுகாப்பானது", English: "Safe", Hindi: "सुरक्षित", Telugu: "సురక్షితం", Malayalam: "സുരക്ഷിതം" },
  { keys: ["Risk score", "ஆபத்து மதிப்பெண்", "जोखिम स्कोर", "ప్రమాద స్కోరు", "അപകട സാധ്യത"], Tamil: "ஆபத்து மதிப்பெண்", English: "Risk Score", Hindi: "जोखिम स्कोर", Telugu: "ప్రమాద స్కోరు", Malayalam: "അപകട സാധ്യത" },
  { keys: ["Farm Intelligence Overview", "பண்ணை நுண்ணறிவு மேலோட்டம்", "फार्म इंटेलिजेंस अवलोकन", "ఫామ్ ఇంటెలిజెన్స్ అవలోకనం", "ഫാം ഇന്റലിജൻസ് അവലോകനം"], Tamil: "பண்ணை நுண்ணறிவு மேலோட்டம்", English: "Farm Intelligence Overview", Hindi: "फार्म इंटेलिजेंस अवलोकन", Telugu: "ఫామ్ ఇంటెలిజెన్స్ అవలోకనం", Malayalam: "ഫാം ഇന്റലിജൻസ് അവലോകനം" },
  { keys: ["Soil moisture", "மண் ஈரப்பதம்", "मिट्टी की नमी", "నేల తేమ", "മണ്ണിലെ ഈർപ്പം"], Tamil: "மண் ஈரப்பதம்", English: "Soil Moisture", Hindi: "मिट्टी की नमी", Telugu: "నేల తేమ", Malayalam: "മണ്ണിലെ ഈർപ്പം" },
  { keys: ["Healthy sensors", "நலமான சென்சார்கள்", "स्वस्थ सेंसर", "ఆరోగ్యకరమైన సెన్సార్లు", "ആരോഗ്യമുള്ള സെൻസറുകൾ"], Tamil: "நலமான சென்சார்கள்", English: "Healthy Sensors", Hindi: "स्वस्थ सेंसर", Telugu: "ఆరోగ్యకరమైన సెన్సార్లు", Malayalam: "ആരോഗ്യമുള്ള സെൻസറുകൾ" },
  { keys: ["Chance of rain", "மழை வாய்ப்பு", "बारिश की संभावना", "వర్షం అవకాశం", "മഴ സാധ്യത"], Tamil: "மழை வாய்ப்பு", English: "Chance of Rain", Hindi: "बारिश की संभावना", Telugu: "వర్షం అవకాశం", Malayalam: "മഴ സാധ്യത" },
  { keys: ["Stored water", "சேமிக்கப்பட்ட நீர்", "संग्रहीत पानी", "నిల్వ చేసిన నీరు", "സംഭരിച്ച വെള്ളം"], Tamil: "சேமிக்கப்பட்ட நீர்", English: "Stored Water", Hindi: "संग्रहीत पानी", Telugu: "నిల్వ చేసిన నీరు", Malayalam: "സംഭരിച്ച വെള്ളം" },
  { keys: ["Environmental Intelligence", "சுற்றுச்சூழல் நுண்ணறிவு", "पर्यावरण बुद्धिमत्ता", "పర్యావరణ మేధస్సు", "പരിസ്ഥിതി ബുദ്ധി"], Tamil: "சுற்றுச்சூழல் நுண்ணறிவு", English: "Environmental Intelligence", Hindi: "पर्यावरण बुद्धिमत्ता", Telugu: "పర్యావరణ మేధస్సు", Malayalam: "പരിസ്ഥിതി ബുദ്ധി" },
  { keys: ["AI Agent Mesh", "ஏஐ ஏஜென்ட் வலைப்பின்னல்", "एआई एजेंट नेटवर्क", "ఏఐ ఏజెంట్ నెట్‌వర్క్", "എഐ ഏജന്റ് ശൃംഖല"], Tamil: "ஏஐ ஏஜென்ட் வலைப்பின்னல்", English: "AI Agent Mesh", Hindi: "एआई एजेंट नेटवर्क", Telugu: "ఏఐ ఏజెంట్ నెట్‌వర్క్", Malayalam: "എഐ ഏജന്റ് ശൃംഖല" },
  { keys: ["Live Simulation", "நேரடி சிமுலேஷன்", "लाइव सिमुलेशन", "లైవ్ సిమ్యులేషన్", "ലൈവ് സിമുലേഷൻ"], Tamil: "நேரடி சிமுலேஷன்", English: "Live Simulation", Hindi: "लाइव सिमुलेशन", Telugu: "లైవ్ సిమ్యులేషన్", Malayalam: "ലൈവ് സിമുലേഷൻ" },
  { keys: ["Farmer Call", "விவசாயி அழைப்பு", "किसान कॉल", "రైతు కాల్", "കർഷക കോൾ"], Tamil: "விவசாயி அழைப்பு", English: "Farmer Call", Hindi: "किसान कॉल", Telugu: "రైతు కాల్", Malayalam: "കർഷക കോൾ" }
];

const FEATURE_INFO = {
  overview: {
    scrollMatch: /பண்ணை\s*நுண்ணறிவு|Farm\s*Intelligence|फार्म\s*इंटेलिजेंस|ఫామ్\s*ఇంటెలిజెన్స్|ഫാം\s*ഇന്റലിജൻസ്/i,
    Tamil: "இது பண்ணை மேலோட்டம். உங்கள் வயலில் மண் ஈரப்பதம் மற்றும் கருவிகளின் நிலையை இங்கே பார்க்கலாம்.",
    English: "This is Farm Overview. You can check soil moisture and device status here.",
    Hindi: "यह फार्म अवलोकन है। यहाँ आप मिट्टी की नमी देख सकते हैं।",
    Telugu: "ఇది ఫామ్ అవలోకనం. ఇక్కడ నేల తేమను చూడవచ్చు.",
    Malayalam: "ഇത് ഫാം അവലോകനമാണ്. ഇവിടെ മണ്ണിലെ ഈർപ്പം കാണാം."
  },
  agent: {
    scrollMatch: /ஏஜென்ட்|AI\s*Agent|एआई\s*एजेंट|ఏఐ\s*ఏజెంట్|എഐ\s*ഏജന്റ്/i,
    Tamil: "இது ஏஜென்ட் மையம். வெளியாட்கள் யாரும் மோட்டாரைத் தவறாக இயக்காமல் இது பாதுகாக்கும்.",
    English: "This is Agent Center. It protects your water motor from unauthorized tampering.",
    Hindi: "यह सुरक्षा केंद्र है। यह मोटर को अनजान लोगों से बचाता है।",
    Telugu: "ఇది ఏజెంట్ కేంద్రం. ఇది మోటారును కాపాడుతుంది.",
    Malayalam: "ഇത് ഏജന്റ് കേന്ദ്രമാണ്. ഇത് മോട്ടോറിനെ സംരക്ഷിക്കുന്നു."
  },
  sensor: {
    scrollMatch: /சென்சார்|Sensor|सेंसर|సెన్సార్|സെൻസർ/i,
    Tamil: "இது சென்சார் வலைப்பின்னல். மண் ஈரம் மற்றும் மழை நிலவரத்தை உடனுக்குடன் காட்டும்.",
    English: "This is Sensor Network. It shows live soil moisture and rain updates.",
    Hindi: "यह सेंसर नेटवर्क है। यह नमी और बारिश की जानकारी देता है।",
    Telugu: "ఇది సెన్సార్ నెట్‌వర్క్. ఇది నేల తేమ మరియు వర్షం వివరాలను చూపుతుంది.",
    Malayalam: "ഇത് സെൻസർ ശൃംഖലയാണ്. ഇത് മണ്ണിലെ ഈർപ്പവും മഴയും കാണിക്കുന്നു."
  },
  env: {
    scrollMatch: /சுற்றுச்சூழல்\s*நுண்ணறிவு|Environmental\s*Intelligence|पर्यावरण\s*बुद्धिमत्ता|పర్యావరణ\s*మేధస్సు|പരിസ്ഥിതി\s*ബുദ്ധി/i,
    Tamil: "இது சுற்றுச்சூழல் பகுதி. மழை வாய்ப்பு மற்றும் சேமிக்கப்பட்ட நீரை இது காட்டும்.",
    English: "This is Environment section. It shows rain chance and saved water.",
    Hindi: "यह पर्यावरण भाग है। यह बारिश और बचाए गए पानी को दिखाता है।",
    Telugu: "ఇది పర్యావరణ విభాగం. ఇది వర్షం అవకాశం మరియు ఆదా చేసిన నీటిని చూపుతుంది.",
    Malayalam: "ഇത് പരിസ്ഥിതി വിഭാഗമാണ്. ഇത് മഴ സാധ്യതയും ലാഭിച്ച വെള്ളവും കാണിക്കുന്നു."
  },
  security: {
    scrollMatch: /மொத்த\s*பண்ணை\s*பாதுகாப்பு|Total\s*Farm\s*Protection|कुल\s*फार्म\s*सुरक्षा|మొత్తం\s*ఫామ్\s*భద్రత|മൊത്തം\s*ഫാം\s*സുരക്ഷ/i,
    Tamil: "இது பாதுகாப்பு சம்பவங்கள் பகுதி. வயலில் தடுக்கப்பட்ட ஆபத்துகளை இதில் பார்க்கலாம்.",
    English: "This is Security Incidents. It shows blocked threats on your farm.",
    Hindi: "यह सुरक्षा घटनाएं भाग है। यहाँ रोके गए खतरों की जानकारी दिखती है।",
    Telugu: "ఇది భద్రతా సంఘటనల విభాగం. ఆపిన ప్రమాదాల వివరాలు ఇక్కడ ఉంటాయి.",
    Malayalam: "ഇത് സുരക്ഷാ സംഭവങ്ങളുടെ വിഭാഗമാണ്. തടഞ്ഞ അപകടങ്ങൾ ഇവിടെ കാണാം."
  },
  farmer: {
    scrollMatch: /விவசாயி|Farmer\s*Call|किसान|రైతు|കർഷക/i,
    Tamil: "இது விவசாயி தொடர்பு. ஆபத்து ஏற்பட்டால் உடனே உங்கள் போனுக்கு அழைப்பு வரும்.",
    English: "This is Farmer Contact. You get an immediate call during emergencies.",
    Hindi: "यह किसान संपर्क है। आपात स्थिति में तुरंत आपके फोन पर कॉल आती है।",
    Telugu: "ఇది రైతు సంప్రదింపు. ప్రమాదం జరిగితే వెంటనే మీ ఫోన్‌కు కాల్ వస్తుంది.",
    Malayalam: "ഇത് കർഷക സമ്പർക്കമാണ്. അപകടമുണ്ടായാൽ ഉടൻ ഫോണിലേക്ക് കോൾ വരും."
  },
  live_sim: { Tamil: "நேரடி சிமுலேஷன் தொடங்கப்பட்டது.", English: "Live Simulation activated.", Hindi: "लाइव सिमुलेशन शुरू किया गया।", Telugu: "లైవ్ సిమ్యులేషన్ ప్రారంభించబడింది.", Malayalam: "ലൈവ് സിമുലേഷൻ ആരംഭിച്ചു." },
  farmer_call: { Tamil: "விவசாயி அழைப்பு பொத்தான். உங்கள் போனுக்கு உடனடியாக அழைப்பு செல்லும்.", English: "Farmer Call button. Places an immediate alert call to the farmer.", Hindi: "किसान कॉल बटन। किसान के फोन पर तुरंत कॉल जाती है।", Telugu: "రైతు కాల్ బటన్. రైతు ఫోన్‌కు వెంటనే కాల్ వెళ్తుంది.", Malayalam: "കർഷക കോൾ ബട്ടൺ. കർഷകന്റെ ഫോണിലേക്ക് ഉടൻ കോൾ പോകും." },
  pump_on: { Tamil: "பம்ப் ஆன் பொத்தான். பயிர்களுக்குத் தண்ணீர் பாய்ச்ச மோட்டார் இயங்கும்.", English: "Pump ON button. Starts the irrigation water motor.", Hindi: "पंप चालू बटन। सिंचाई मोटर चालू करने के लिए।", Telugu: "పంప్ ఆన్ బటన్. నీటి మోటారును ఆన్ చేస్తుంది.", Malayalam: "പമ്പ് ഓൺ ബട്ടൺ. ജലസേചന മോട്ടോർ പ്രവർത്തിപ്പിക്കുന്നു." },
  pump_off: { Tamil: "பம்ப் ஆஃப் பொத்தான். தண்ணீர் மோட்டாரை உடனடியாக நிறுத்தும்.", English: "Pump OFF button. Immediately stops the water motor.", Hindi: "पंप बंद बटन। पानी की मोटर तुरंत बंद करता है।", Telugu: "పంప్ ఆఫ్ బటన్. మోటారును వెంటనే ఆపుతుంది.", Malayalam: "പമ്പ് ഓഫ് ബട്ടൺ. മോട്ടോർ ഉടൻ നിർത്തുന്നു." },
  shield: { Tamil: "மழைக் கூரை பொத்தான். பயிர்களை மழையிலிருந்து காக்க கூரையை மூடும்.", English: "Rain Shield button. Closes the protective roof over your crops.", Hindi: "बारिश छत बटन। फसलों को बारिश से बचाने के लिए छत बंद करता है।", Telugu: "వర్షం షీల్డ్ బటన్. పంటలను వర్షం నుండి రక్షించడానికి పైకప్పును మూస్తుంది.", Malayalam: "മഴ ഷീల్ഡ് ബട്ടൺ. വിളകളെ മഴയിൽ നിന്ന് സംരക്ഷിക്കാൻ മേൽക്കൂര അടയ്ക്കുന്നു." },
  alarm: { Tamil: "சைரன் அலாரம் பொத்தான். திருடர்கள் அல்லது விலங்குகளை விரட்ட எச்சரிக்கை ஒலி எழுப்பும்.", English: "Siren Alarm button. Sounds a loud alarm to scare away intruders.", Hindi: "सायरन अलार्म बटन। जानवर या चोर भगाने के लिए तेज सायरन बजाता है।", Telugu: "సైరన్ అలారం బటన్. దొంగలను తరిమికొట్టడానికి అలారం మోగిస్తుంది.", Malayalam: "സൈറൺ അലാറം ബട്ടൺ. കള്ളന്മാരെ ഓടിക്കാൻ വലിയ ശബ്ദത്തിൽ അലാറം മുഴക്കുന്നു." }
};

function asGetLang() { return document.getElementById("as-lang-sel")?.value || "Tamil"; }

function speakBrowserBoldMale(text, lang) {
  if (!("speechSynthesis" in window)) return false;
  const langCodes = { Tamil: "ta-IN", English: "en-IN", Hindi: "hi-IN", Telugu: "te-IN", Malayalam: "ml-IN" };
  const target = langCodes[lang] || "ta-IN";
  const pref = target.slice(0, 2);

  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = target;
  u.pitch = 0.85;
  u.rate = 0.94;
  u.volume = 1.0;

  const voices = window.speechSynthesis.getVoices();
  const isFemale = /female|zira|heera|kalpana|pallavi|swara|shruti|sobhana|neerja|priya|lekha|veena/i;
  const maleV =
    voices.find(v => v.lang.toLowerCase().startsWith(pref) && /valluvar|prabhat|madhur|mohan|midhun|ravi|hemant|male/i.test(v.name)) ||
    voices.find(v => v.lang.toLowerCase().startsWith(pref) && !isFemale.test(v.name));

  if (maleV) {
    u.voice = maleV;
    window.speechSynthesis.speak(u);
    return true;
  }
  return false;
}

async function asSpeak(text, forcedLang, engFallback) {
  const lang = forcedLang || asGetLang();
  if (!text) return;
  if (asCurrentAudio) { try { asCurrentAudio.pause(); } catch(e){} asCurrentAudio = null; }
  if ("speechSynthesis" in window) { window.speechSynthesis.cancel(); }

  const eng = engFallback || text;
  try {
    const url = "http://localhost:5500/tts?lang=" + encodeURIComponent(lang) + "&text=" + encodeURIComponent(text) + "&eng=" + encodeURIComponent(eng) + "&t=" + Date.now();
    const resp = await fetch(url);
    if (resp.status === 200) {
      const blob = await resp.blob();
      const audio = new Audio(URL.createObjectURL(blob));
      audio.volume = 1.0;
      asCurrentAudio = audio;
      await audio.play();
      return;
    }
    if (resp.status === 204) {
      speakBrowserBoldMale(text, lang);
      return;
    }
  } catch (e) {}

  speakBrowserBoldMale(text, lang);
}

function asSpeakKey(key) {
  const lang = asGetLang();
  const obj = FEATURE_INFO[key];
  if (obj) asSpeak(obj[lang] || obj.Tamil, lang, obj.English || obj.Tamil);
}

function scrollToFeatureSection(key) {
  const info = FEATURE_INFO[key];
  if (!info || !info.scrollMatch) return;
  const mainArea = document.querySelector("main") || document.body;
  const candidates = Array.from(mainArea.querySelectorAll("h1, h2, h3, h4, section, div"));
  for (const el of candidates) {
    if (el.closest("aside, nav, #as-dock")) continue;
    const t = (el.textContent || "").trim();
    if (t.length >= 4 && t.length <= 65 && info.scrollMatch.test(t)) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
  }
}

function translateEntirePageTo(lang) {
  const L = HUB_LABELS[lang] || HUB_LABELS.Tamil;
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt("as-hub-title", L.title);
  setTxt("as-btn-pump-on", L.pump_on);
  setTxt("as-btn-pump-off", L.pump_off);
  setTxt("as-btn-shield", L.shield);
  setTxt("as-btn-alarm", L.alarm);

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement && node.parentElement.closest("#as-dock, script, style")) continue;
    const raw = node.nodeValue.trim();
    if (!raw || raw.length < 2) continue;
    for (const entry of FULL_UI_DICT) {
      if (entry.keys.some(k => k.toLowerCase() === raw.toLowerCase())) {
        node.nodeValue = node.nodeValue.replace(raw, entry[lang] || entry.Tamil);
        break;
      }
    }
  }
}

function setupInlineVoiceButtons() {
  const rules = [
    { match: /பண்ணை\s*மேலோட்டம்|Farm\s*Overview|फार्म\s*अवलोकन|ఫామ్\s*అవలోకనం|ഫാം\s*അവലോകനം/i, key: "overview", isNav: true },
    { match: /ஏஜென்ட்\s*மையம்|Agent\s*Center|Agent\s*Hub|एजेंट\s*केंद्र|ఏజెంట్\s*కేంద్రం|ഏജന്റ്\s*കേന്ദ്രം/i, key: "agent", isNav: true },
    { match: /சென்சார்\s*வலைப்பின்னல்|Sensor\s*network|Sensor\s*Mesh|सेंसर\s*नेटवर्क|సెన్సార్\s*నెట్‌వర్క్|സെൻസർ\s*ശൃംഖല/i, key: "sensor", isNav: true },
    { match: /சுற்றுச்சூழல்|Environment|पर्यावरण|పర్యావరణం|പരിസ്ഥിതി/i, key: "env", isNav: true },
    { match: /பாதுகாப்பு\s*சம்பவங்கள்|Security\s*Incidents|सुरक्षा\s*घटनाएं|భద్రతా\s*సంఘటనలు|സുരക്ഷാ\s*സംഭവങ്ങൾ/i, key: "security", isNav: true },
    { match: /விவசாயி\s*தொடர்பு|Farmer\s*Contact|Farmer\s*Connect|किसान\s*संपर्क|రైతు\s*సంప్రదింపు|കർഷക\s*സമ്പർക്കം/i, key: "farmer", isNav: true },
    { match: /நேரடி\s*சிமுலேஷன்|Live\s*Simulation|लाइव\s*सिमुलेशन|లైవ్\s*సిమ్యులేషన్|ലൈവ്\s*സിമുലേഷൻ/i, key: "live_sim", isNav: false },
    { match: /விவசாயி\s*அழைப்பு|Farmer\s*Call|किसान\s*कॉल|రైతు\s*కాల్|കർഷക\s*കോൾ/i, key: "farmer_call", isNav: false }
  ];

  document.querySelectorAll("aside a, aside button, aside li, aside div, nav a, nav button, button").forEach(item => {
    if (item.closest("#as-dock") || item.classList.contains("as-inline-spk")) return;
    const txt = (item.textContent || "").replace(/[🔊🔈🔉]/g, "").trim();
    if (txt.length < 3 || txt.length > 52) return;

    for (const r of rules) {
      if (r.match.test(txt)) {
        item.style.display = "inline-flex";
        item.style.alignItems = "center";
        item.style.justifyContent = "space-between";
        item.style.flexWrap = "nowrap";
        item.style.gap = "8px";
        if (item.closest("aside, nav")) item.style.width = "100%";

        const oldIcons = Array.from(item.querySelectorAll("span, button")).filter(el => {
          if (el === item) return false;
          const t = (el.textContent || "").trim();
          const isRound = parseFloat(window.getComputedStyle(el).borderRadius) >= 8 && el.offsetWidth >= 14 && el.offsetWidth <= 36;
          return el.classList.contains("as-inline-spk") || t === "🔊" || t === "🔈" || isRound;
        });
        while (oldIcons.length > 1) oldIcons.pop().remove();

        let spk = oldIcons[0];
        if (!spk) {
          spk = document.createElement("span");
          spk.className = "as-inline-spk";
          spk.textContent = "🔊";
          item.appendChild(spk);
        }

        spk.style.cssText = "display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;min-width:24px;border-radius:50%;background:rgba(16,185,129,0.3);color:#ffffff;font-size:12px;cursor:pointer;flex-shrink:0;margin-left:auto";
        spk.onclick = (e) => { e.stopImmediatePropagation(); e.stopPropagation(); e.preventDefault(); asSpeakKey(r.key); };

        if (r.isNav && !item.dataset.asNavWired) {
          item.dataset.asNavWired = "1";
          item.style.cursor = "pointer";
          item.addEventListener("click", (e) => { if (!e.target.closest(".as-inline-spk")) scrollToFeatureSection(r.key); });
        }
        break;
      }
    }
  });
}

function makeHubDraggable(dock) {
  const handle = dock.querySelector("#as-drag-handle");
  let dragging = false, sx = 0, sy = 0;
  handle.addEventListener("mousedown", (e) => {
    if (e.target.tagName === "SELECT") return;
    dragging = true;
    const rect = dock.getBoundingClientRect();
    sx = e.clientX - rect.left; sy = e.clientY - rect.top;
    dock.style.bottom = "auto"; dock.style.right = "auto";
    dock.style.left = rect.left + "px"; dock.style.top = rect.top + "px";
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    dock.style.left = Math.max(0, Math.min(window.innerWidth - dock.offsetWidth, e.clientX - sx)) + "px";
    dock.style.top = Math.max(0, Math.min(window.innerHeight - dock.offsetHeight, e.clientY - sy)) + "px";
  });
  window.addEventListener("mouseup", () => { dragging = false; });
}

async function asCmd(cmd) {
  asSpeakKey(cmd);
  if (cmd === "pump_on") { try { await fetch(AS_API + "/actuator?pump=ON", { method: "POST" }); } catch(e){} }
  else if (cmd === "pump_off") { try { await fetch(AS_API + "/actuator?pump=OFF", { method: "POST" }); } catch(e){} }
  else if (cmd === "shield") { asShield = !asShield; try { await fetch(AS_API + "/actuator?rainShield=" + asShield, { method: "POST" }); } catch(e){} }
  else if (cmd === "alarm") {
    if (asSiren) { clearInterval(asSiren); asSiren = null; }
    else {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      asSiren = setInterval(() => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sawtooth"; o.frequency.setValueAtTime(880, ctx.currentTime);
        g.gain.setValueAtTime(0.35, ctx.currentTime);
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + 0.25);
      }, 450);
    }
  }
}

function initAgriHub() {
  if ("speechSynthesis" in window) { window.speechSynthesis.getVoices(); }
  const oldDock = document.getElementById("as-dock");
  if (oldDock) oldDock.remove();

  const dock = document.createElement("div");
  dock.id = "as-dock";
  dock.className = "notranslate";
  dock.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:9998;background:#0d2b1d;color:#ecfdf5;border:2px solid #34d399;border-radius:14px;padding:12px;width:395px;font-family:sans-serif;box-shadow:0 10px 25px rgba(0,0,0,.5);user-select:none";
  dock.innerHTML = `
    <div id="as-drag-handle" title="Drag anywhere" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;cursor:grab;padding-bottom:4px;border-bottom:1px solid rgba(52,211,153,0.3)">
      <b id="as-hub-title" style="color:#6ee7b7;font-size:13px">⠿ அக்ரிஷீல்ட் கட்டுப்பாட்டு மையம்</b>
      <select id="as-lang-sel" style="background:#064e3b;color:#ecfdf5;border:1px solid #34d399;border-radius:6px;padding:3px 6px;font-size:12px;cursor:pointer">
        <option value="Tamil" selected>🌐 தமிழ் (Tamil)</option>
        <option value="English">🌐 English (IN)</option>
        <option value="Hindi">🌐 हिन्दी (Hindi)</option>
        <option value="Telugu">🌐 తెలుగు (Telugu)</option>
        <option value="Malayalam">🌐 മലയാളം (Malayalam)</option>
      </select>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
      <div style="display:flex;gap:3px">
        <button id="as-btn-pump-on" onclick="asCmd('pump_on')" style="flex:1;padding:7px;border-radius:6px;background:#059669;color:#fff;font-weight:600;cursor:pointer;font-size:12px">💧 பம்ப் ஆன்</button>
        <button onclick="asSpeakKey('pump_on')" style="padding:0 8px;border-radius:6px;background:#047857;color:#fff;cursor:pointer">🔊</button>
      </div>
      <div style="display:flex;gap:3px">
        <button id="as-btn-pump-off" onclick="asCmd('pump_off')" style="flex:1;padding:7px;border-radius:6px;background:#dc2626;color:#fff;font-weight:600;cursor:pointer;font-size:12px">🛑 பம்ப் ஆஃப்</button>
        <button onclick="asSpeakKey('pump_off')" style="padding:0 8px;border-radius:6px;background:#b91c1c;color:#fff;cursor:pointer">🔊</button>
      </div>
      <div style="display:flex;gap:3px">
        <button id="as-btn-shield" onclick="asCmd('shield')" style="flex:1;padding:7px;border-radius:6px;background:#0284c7;color:#fff;font-weight:600;cursor:pointer;font-size:12px">☂️ மழைக் கூரை</button>
        <button onclick="asSpeakKey('shield')" style="padding:0 8px;border-radius:6px;background:#0369a1;color:#fff;cursor:pointer">🔊</button>
      </div>
      <div style="display:flex;gap:3px">
        <button id="as-btn-alarm" onclick="asCmd('alarm')" style="flex:1;padding:7px;border-radius:6px;background:#d97706;color:#fff;font-weight:600;cursor:pointer;font-size:12px">🚨 சைரன் அலாரம்</button>
        <button onclick="asSpeakKey('alarm')" style="padding:0 8px;border-radius:6px;background:#b45309;color:#fff;cursor:pointer">🔊</button>
      </div>
    </div>`;
  document.body.appendChild(dock);
  makeHubDraggable(dock);

  const sel = document.getElementById("as-lang-sel");
  translateEntirePageTo("Tamil");
  setupInlineVoiceButtons();
  setInterval(() => { translateEntirePageTo(asGetLang()); setupInlineVoiceButtons(); }, 800);

  sel.addEventListener("change", () => {
    translateEntirePageTo(sel.value);
    const greet = {
      Tamil: ["தமிழ் மொழி தேர்ந்தெடுக்கப்பட்டது.", "Tamil language selected."],
      English: ["English language selected.", "English language selected."],
      Hindi: ["हिन्दी भाषा चुनी गई है।", "Hindi language selected."],
      Telugu: ["తెలుగు భాష ఎంచుకోబడింది.", "Telugu language selected."],
      Malayalam: ["മലയാളം ഭാഷ തിരഞ്ഞെടുത്തു.", "Malayalam language selected."]
    };
    const pair = greet[sel.value] || greet.Tamil;
    asSpeak(pair[0], sel.value, pair[1]);
  });
}

if (document.readyState === "loading") { window.addEventListener("DOMContentLoaded", initAgriHub); }
else { initAgriHub(); }
