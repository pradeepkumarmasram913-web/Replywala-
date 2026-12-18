import React, { useMemo, useState } from 'react';
import { ArrowRight, Brain, Check, Clock, RotateCcw, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LanguageOption } from '../types';

export type SignalAnswer = 'yes' | 'no' | null;

interface SignalQuestion {
  id: 'seen' | 'usedToTalk' | 'dryReply' | 'recentFriction' | 'activeOnline';
  label: string;
}

interface DecoderCopy {
  title: string;
  subtitle: string;
  yes: string;
  no: string;
  reset: string;
  answeredOf: string;
  tapHint: string;
  mindsetHeading: string;
  actionHeading: string;
  sampleLineHeading: string;
  ctaDeep: string;
  questions: SignalQuestion[];
}

const DECODER_COPY: Partial<Record<LanguageOption, DecoderCopy>> & {
  Hinglish: DecoderCopy;
  Hindi: DecoderCopy;
  English: DecoderCopy;
} = {
  Hinglish: {
    title: 'Woh Reply Kyun Nahi Kar Raha? (Yes / No Signal Check)',
    subtitle: 'Sirf Haan ya Nahi par tap karein — turant samjhein unke mind mein kya chal raha ho sakta hai aur aapko ab kya karna chahiye.',
    yes: 'Haan',
    no: 'Nahi',
    reset: 'Reset',
    answeredOf: 'answered',
    tapHint: 'Upar diye gaye kisi bhi sawaal par Haan ya Nahi tap karein — live psychology signal turant dikhega.',
    mindsetHeading: 'Unke Mind Mein Kya Chal Raha Ho Sakta Hai',
    actionHeading: 'Abhi Kya Karein?',
    sampleLineHeading: 'Safe Message Idea',
    ctaDeep: 'Is Situation Par Deep AI Analysis & 3 Replies Banao',
    questions: [
      { id: 'seen', label: '1. Kya unhone aapka message Seen (Blue Tick) kiya hai?' },
      { id: 'usedToTalk', label: '2. Kya pehle roz achhi baat hoti thi aur ab achanak kam ho gayi?' },
      { id: 'dryReply', label: '3. Kya reply mein sirf "Hmm / Ok / K" ya bahut short text aa raha hai?' },
      { id: 'recentFriction', label: '4. Kya pichhli chat mein koi gussa, ego, ya misunderstanding hui thi?' },
      { id: 'activeOnline', label: '5. Kya woh Instagram/WhatsApp story daal rahe hain par reply nahi kar rahe?' },
    ],
  },
  Hindi: {
    title: 'वे रिप्लाई क्यों नहीं कर रहे? (हाँ / नहीं सिग्नल चेक)',
    subtitle: 'बस हाँ या नहीं चुनें — तुरंत समझें सामने वाले के मन में क्या चल रहा हो सकता है और अभी क्या करना सही रहेगा।',
    yes: 'हाँ',
    no: 'नहीं',
    reset: 'रीसेट',
    answeredOf: 'जवाब दिए',
    tapHint: 'ऊपर किसी भी सवाल पर हाँ या नहीं चुनें — लाइव साइकोलॉजी सिग्नल तुरंत दिखेगा।',
    mindsetHeading: 'उनके मन में क्या चल रहा हो सकता है',
    actionHeading: 'अभी क्या करना सही है?',
    sampleLineHeading: 'सुरक्षित मैसेज आइडिया',
    ctaDeep: 'इस पर पूरा AI विश्लेषण और 3 रिप्लाई पाएं',
    questions: [
      { id: 'seen', label: '1. क्या उन्होंने आपका मैसेज Seen (पढ़) लिया है?' },
      { id: 'usedToTalk', label: '2. क्या पहले रोज़ अच्छी बात होती थी और अब अचानक कम हो गई?' },
      { id: 'dryReply', label: '3. क्या जवाब में सिर्फ़ "Hmm / Ok" या बहुत छोटा रिप्लाई आ रहा है?' },
      { id: 'recentFriction', label: '4. क्या पिछली बात में कोई नाराज़गी, ईगो या गलतफ़हमी हुई थी?' },
      { id: 'activeOnline', label: '5. क्या वे स्टेटस/स्टोरी डाल रहे हैं पर आपका रिप्लाई नहीं दे रहे?' },
    ],
  },
  English: {
    title: 'Why Aren’t They Replying? (Quick Yes / No Check)',
    subtitle: 'Tap Yes or No to quickly decode likely texting signals, what might be on their mind, and your smartest next move.',
    yes: 'Yes',
    no: 'No',
    reset: 'Reset',
    answeredOf: 'answered',
    tapHint: 'Tap Yes or No on any question above to see an instant signal read and next move.',
    mindsetHeading: 'What Might Be On Their Mind',
    actionHeading: 'Smartest Next Move',
    sampleLineHeading: 'Low-Pressure Line You Can Use',
    ctaDeep: 'Get Deep AI Psychology & 3 Ready Replies',
    questions: [
      { id: 'seen', label: '1. Have they already Seen (read) your last message?' },
      { id: 'usedToTalk', label: '2. Did you talk daily earlier, and replies suddenly slowed down?' },
      { id: 'dryReply', label: '3. Are their replies short or dry like "Hmm", "Ok", or "K"?' },
      { id: 'recentFriction', label: '4. Was there any tension, ego, or misunderstanding recently?' },
      { id: 'activeOnline', label: '5. Are they posting stories/statuses while leaving your chat unread/unreplied?' },
    ],
  },
  Marathi: {
    title: 'ते रिप्लाय का देत नाहीत? (हो / नाही सिग्नल चेक)',
    subtitle: 'फक्त हो किंवा नाही निवडा — समोरच्याच्या मनात काय सुरू असू शकतं आणि आता काय करावं हे लगेच समजून घ्या.',
    yes: 'हो',
    no: 'नाही',
    reset: 'रीसेट',
    answeredOf: 'उत्तरे',
    tapHint: 'वरील कोणत्याही प्रश्नावर हो किंवा नाही दाबा — लगेच लाइव्ह सिग्नल दिसेल.',
    mindsetHeading: 'त्यांच्या मनात काय सुरू असू शकतं',
    actionHeading: 'आता काय करावं?',
    sampleLineHeading: 'सुरक्षित मेसेज आयडिया',
    ctaDeep: 'यावर सखोल AI विश्लेषण आणि 3 रिप्लाय बनवा',
    questions: [
      { id: 'seen', label: '1. त्यांनी तुमचा शेवटचा मेसेज Seen केला आहे का?' },
      { id: 'usedToTalk', label: '2. आधी रोज छान बोलणं व्हायचं आणि आता अचानक कमी झालंय का?' },
      { id: 'dryReply', label: '3. रिप्लायमध्ये फक्त "Hmm / Ok" असं शॉर्ट येतंय का?' },
      { id: 'recentFriction', label: '4. मागील चॅटमध्ये थोडा राग, इगो किंवा गैरसमज झाला होता का?' },
      { id: 'activeOnline', label: '5. ते स्टेटस/स्टोरी टाकत आहेत पण तुम्हाला रिप्लाय देत नाहीत का?' },
    ],
  },
  Gujarati: {
    title: 'તેઓ રિપ્લાય કેમ નથી આપતા? (હા / ના સિગ્નલ ચેક)',
    subtitle: 'બસ હા કે ના પસંદ કરો — સામેવાળાના મનમાં શું ચાલી રહ્યું હોઈ શકે અને હવે શું કરવું તે તરત સમજો.',
    yes: 'હા',
    no: 'ના',
    reset: 'રીસેટ',
    answeredOf: 'જવાબ આપ્યા',
    tapHint: 'ઉપરના કોઈ પણ પ્રશ્ન પર હા કે ના પસંદ કરો — તરત લાઇવ સિગ્નલ દેખાશે.',
    mindsetHeading: 'તેમના મનમાં શું ચાલી રહ્યું હોઈ શકે',
    actionHeading: 'અત્યારે શું કરવું જોઈએ?',
    sampleLineHeading: 'સુરક્ષિત મેસેજ આઇડિયા',
    ctaDeep: 'આ સ્થિતિ પર ઊંડું AI વિશ્લેષણ અને 3 રિપ્લાય બનાવો',
    questions: [
      { id: 'seen', label: '1. શું તેમણે તમારો છેલ્લો મેસેજ Seen કર્યો છે?' },
      { id: 'usedToTalk', label: '2. શું પહેલાં રોજ સારી વાત થતી હતી અને હવે અચાનક ઓછી થઈ ગઈ?' },
      { id: 'dryReply', label: '3. શું જવાબમાં ફક્ત "Hmm / Ok" જેવા ટૂંકા મેસેજ આવે છે?' },
      { id: 'recentFriction', label: '4. શું છેલ્લી વાતમાં કોઈ ગુસ્સો, ઈગો કે ગેરસમજ થઈ હતી?' },
      { id: 'activeOnline', label: '5. શું તેઓ સ્ટેટસ/સ્ટોરી મૂકે છે પણ તમને રિપ્લાય નથી આપતા?' },
    ],
  },
};

function evaluateSignals(
  answers: Record<SignalQuestion['id'], SignalAnswer>,
  lang: LanguageOption
): {
  badge: string;
  mindset: string;
  action: string;
  sampleLine: string;
  promptSummary: string;
  tone: 'indigo' | 'amber' | 'rose' | 'emerald';
} {
  const { seen, usedToTalk, dryReply, recentFriction, activeOnline } = answers;
  const isHindi = lang === 'Hindi';
  const isEnglish = lang === 'English';

  if (recentFriction === 'yes') {
    return {
      tone: 'rose',
      badge: isEnglish
        ? 'Cool-Down / Guarded Ego Signal'
        : isHindi
          ? 'नाराज़गी या गार्ड मोड सिग्नल'
          : 'Thoda Narazgi / Guarded Mode Signal',
      mindset: isEnglish
        ? 'They may still be processing the recent friction or waiting to see if you notice their mood. Pushing hard or sending long explanations right now often triggers more defensiveness.'
        : isHindi
          ? 'पिछली बात की खटास की वजह से वे अभी थोड़ा दूरी बनाकर सोच रहे हो सकते हैं। इस समय लंबी सफाई या बार-बार कॉल करने से तनाव बढ़ सकता है।'
          : 'Pichhli baat ki wajah se unka mood abhi thoda guarded ho sakta hai. Is waqt lambi safai ya baar-baar call karne se ego clash badh sakta hai.',
      action: isEnglish
        ? 'Give 4–8 hours of calm space, then send a short, ego-free check-in without blaming.'
        : isHindi
          ? 'थोड़ा शांत स्पेस दें (4–8 घंटे), फिर बिना आरोप लगाए हल्का और ईगो-फ्री मैसेज भेजें।'
          : 'Thoda calm space dein (4–8 ghante), phir bina blame kiye ek chhota, ego-free check-in bhejein.',
      sampleLine: isEnglish
        ? 'Hey, I didn’t want things to feel awkward between us. Hope your day’s going okay.'
        : isHindi
          ? 'सुनो, मेरे मन में कोई बात भारी नहीं है — बस उम्मीद है आपका दिन ठीक जा रहा होगा।'
          : 'Hey, main bas itna bolna chahta tha ki mere side se koi awkwardness nahi hai. Hope din theek ja raha hai.',
      promptSummary:
        'Unke aur mere beech pichhli chat mein thoda ego/misunderstanding hui thi aur woh abhi reply nahi de rahe. Calm, ego-free psychology read aur 3 replies chahiye.',
    };
  }

  if (seen === 'yes' && activeOnline === 'yes') {
    return {
      tone: 'amber',
      badge: isEnglish
        ? 'Low-Bandwidth or Silent Avoidance'
        : isHindi
          ? 'देखा पर अभी जवाब टाल रहे हैं'
          : 'Seen + Online Active (Avoidance / Low Priority)',
      mindset: isEnglish
        ? 'Posting stories takes 5 seconds and zero emotional effort, whereas replying to a chat needs focus—or they might be feeling overwhelmed, distracted, or subtly pulling back.'
        : isHindi
          ? 'स्टोरी पोस्ट करने में कोई बातचीत की ऊर्जा नहीं लगती, लेकिन चैट का जवाब देने में ध्यान लगता है — या तो वे व्यस्त/उलझे हुए हैं या थोड़ा दूरी दिखा रहे हैं।'
          : 'Story dalna mindless scroll jaisa hota hai, par reply karne mein mental energy lagti hai — ya toh woh kisi cheez mein uljhe hain, ya thoda pull back kar rahe hain.',
      action: isEnglish
        ? 'Do NOT double-text about "Why are you ignoring me?". Wait 24 hours; if you text, keep it playful and light—never needy.'
        : isHindi
          ? '"इग्नोर क्यों कर रहे हो" बिल्कुल न लिखें। 24 घंटे रुकें; फिर हल्का और आत्मविश्वास भरा छोटा संदेश भेजें।'
          : '"Ignore kyun kar rahe ho" bilkul mat bhejein. 24 ghante wait karein aur apni self-respect ke saath light tone rakhein.',
      sampleLine: isEnglish
        ? 'Looks like you’re having a busy one! Catch up whenever you’re free.'
        : isHindi
          ? 'लगता है आज काफ़ी व्यस्त दिन है, फ़्री होकर आराम से बात करते हैं।'
          : 'Lagta hai kaafi busy din chal raha hai — jab free ho tab aaram se baat karte hain.',
      promptSummary:
        'Unhone mera message Seen kar liya hai aur woh status/story bhi daal rahe hain par reply nahi kar rahe. Bina needy dikhe kya samjhein aur kya reply karein?',
    };
  }

  if (dryReply === 'yes' || usedToTalk === 'yes') {
    return {
      tone: 'indigo',
      badge: isEnglish
        ? 'Energy Drop / Busy Phase'
        : isHindi
          ? 'एनर्जी कम या व्यस्त दौर'
          : 'Energy Drop / Routine Shift Signal',
      mindset: isEnglish
        ? 'A sudden shift from daily chats to "Hmm / Ok" usually means mental fatigue, work/family stress, or boredom with routine "Khana khaya?" questions—not always anger.'
        : isHindi
          ? 'रोज़ की बातचीत से अचानक "Hmm / Ok" पर आना अक्सर काम/परिवार के तनाव, थकान या रोज़ के एक जैसे सवालों से बोर होने का संकेत हो सकता है — हमेशा नाराज़गी नहीं।'
          : 'Roz ki baat se achanak "Hmm / Ok" par aana hamesha gussa nahi hota — aksar stress, family/study pressure, ya boring routine texts se interest dip hota hai.',
      action: isEnglish
        ? 'Match their length briefly, stop asking interview questions, and switch to an intriguing or fun hook later.'
        : isHindi
          ? 'बार-बार "क्या हुआ" पूछना बंद करें। उनकी तरह छोटा जवाब देकर थोड़ा ब्रेक लें, फिर कोई दिलचस्प बात छेड़ें।'
          : 'Interview wale sawaal ("kya kar rahe ho, khana khaya?") band karein. Thoda mirror length rakhein aur fresh topic laayein.',
      sampleLine: isEnglish
        ? 'You sound super drained today—go recharge, I’ll bug you tomorrow 😄'
        : isHindi
          ? 'आज आप काफी थके लग रहे हो, आराम करो — कल फ्रेश मूड में बात करते हैं।'
          : 'Aaj kaafi tired lag rahe ho — rest kar lo, kal fresh mood mein pakata hoon 😄',
      promptSummary:
        'Pehle roz baat hoti thi par ab replies bahut short/dry ("Hmm / Ok") aa rahe hain ya slow ho gaye hain. Iske peeche kya mindset ho sakta hai aur interesting reply kaise karein?',
    };
  }

  if (seen === 'no' && activeOnline === 'no') {
    return {
      tone: 'emerald',
      badge: isEnglish
        ? 'Geniunely Offline / Busy'
        : isHindi
          ? 'शायद सच में व्यस्त या ऑफलाइन'
          : 'Genuinely Busy / Offline Signal',
      mindset: isEnglish
        ? 'Since the message isn’t even opened and they aren’t active online, overthinking is likely filling the silence. Work, travel, family, or sleep is the most common reason.'
        : isHindi
          ? 'जब मैसेज देखा ही नहीं गया और वे ऑनलाइन भी सक्रिय नहीं हैं, तो ज़्यादातर मामलों में काम, पढ़ाई, सफर या नींद ही वजह होती है।'
          : 'Jab message seen hi nahi hua aur woh online active bhi nahi hain, toh 80% cases mein kaam, travel, ghar ke log, ya neend reason hota hai — overthinking se bachein.',
      action: isEnglish
        ? 'Relax and wait naturally. Sending a second message right now adds unnecessary pressure.'
        : isHindi
          ? 'आराम से इंतज़ार करें। अभी दूसरा मैसेज भेजने की कोई ज़रूरत नहीं है।'
          : 'Relax karein aur wait karein. Abhi second message bhejne ki bilkul zaroorat nahi hai.',
      sampleLine: isEnglish
        ? 'No need to send anything yet — let them reply first.'
        : isHindi
          ? 'अभी कुछ भेजने की ज़रूरत नहीं — पहले उनका जवाब आने दें।'
          : 'Abhi kuch bhejne ki zaroorat nahi — pehle unka reply aane dein.',
      promptSummary:
        'Mera message abhi tak seen nahi hua hai aur woh online bhi nahi dikh rahe. Mujhe anxiety aur overthinking kam karne aur sahi timing rakhne ke liye guide chahiye.',
    };
  }

  return {
    tone: 'indigo',
    badge: isEnglish
      ? 'Mixed / Neutral Signal'
      : isHindi
        ? 'मिला-जुला सिग्नल'
        : 'Mixed / Neutral Signal',
    mindset: isEnglish
      ? 'They may be testing the pace or unsure how much effort to invest right now. Keeping your tone warm, light, and unbothered keeps attraction and comfort high.'
      : isHindi
        ? 'वे अभी बातचीत की रफ्तार देख रहे हो सकते हैं। शांत, हल्का और आत्मविश्वास भरा अंदाज़ सबसे अच्छा काम करता है।'
        : 'Ho sakta hai woh abhi pace test kar rahe hon ya mood uncertain ho. Shant, light, aur confident vibe sabse zyada kaam karti hai.',
    action: isEnglish
      ? 'Keep your next message short, warm, and easy to reply to (no heavy questions).'
      : isHindi
        ? 'अगला मैसेज छोटा, सहज और आसान रखें जिस पर जवाब देना आसान हो।'
        : 'Agla message chhota, positive aur easy-to-reply rakhein — heavy sawaal avoid karein.',
    sampleLine: isEnglish
      ? 'Just saw something that reminded me of our last chat—hope your week’s treating you well!'
      : isHindi
        ? 'आज एक मज़ेदार चीज़ देखी तो आपकी याद आ गई — उम्मीद है हफ्ता अच्छा जा रहा है!'
        : 'Aaj ek funny cheez dekhi toh tumhari yaad aa gayi — hope week smooth chal raha hai!',
    promptSummary:
      'Mujhe mixed signals mil rahe hain — kabhi normal baat hoti hai aur kabhi reply late aata hai. Samne wale ka mindset aur best reply batayein.',
  };
}

interface MindSignalDecoderProps {
  onDeepAnalyze?: (prefillText: string) => void;
  compact?: boolean;
}

export function MindSignalDecoder({ onDeepAnalyze, compact = false }: MindSignalDecoderProps) {
  const { appLanguage } = useAuth();
  const copy = DECODER_COPY[appLanguage] || DECODER_COPY.Hinglish;

  const [answers, setAnswers] = useState<Record<SignalQuestion['id'], SignalAnswer>>({
    seen: null,
    usedToTalk: null,
    dryReply: null,
    recentFriction: null,
    activeOnline: null,
  });

  const answeredCount = Object.values(answers).filter((v) => v !== null).length;

  const evaluation = useMemo(
    () => evaluateSignals(answers, appLanguage),
    [answers, appLanguage]
  );

  const toggleAnswer = (id: SignalQuestion['id'], val: 'yes' | 'no') => {
    setAnswers((prev) => ({
      ...prev,
      [id]: prev[id] === val ? null : val,
    }));
  };

  const resetAll = () => {
    setAnswers({
      seen: null,
      usedToTalk: null,
      dryReply: null,
      recentFriction: null,
      activeOnline: null,
    });
  };

  const toneStyles: Record<'indigo' | 'amber' | 'rose' | 'emerald', string> = {
    indigo: 'bg-[#4F46E5]/8 dark:bg-[#4F46E5]/15 border-[#4F46E5]/25 text-[#4338CA] dark:text-[#A5B4FC]',
    amber: 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300',
    rose: 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300',
    emerald: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300',
  };

  return (
    <section className="bg-white dark:bg-[#151725] border border-slate-200/80 dark:border-[#262940] rounded-2xl p-5 sm:p-7 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center shrink-0">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#1E1F2E] dark:text-white leading-snug">
              {copy.title}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-xs text-slate-500 dark:text-slate-400">
          <span className="tabular-nums font-medium">
            {answeredCount}/5 {copy.answeredOf}
          </span>
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={resetAll}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2A2D45] hover:border-[#4F46E5] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {copy.reset}
            </button>
          )}
        </div>
      </div>

      {/* Interactive Yes / No Questions */}
      <div className={`grid gap-3 ${compact ? 'lg:grid-cols-2' : 'md:grid-cols-2'}`}>
        {copy.questions.map((q) => {
          const val = answers[q.id];
          return (
            <div
              key={q.id}
              className="p-3.5 sm:p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-slate-200/80 dark:border-[#25283D] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <span className="text-sm sm:text-[15px] font-medium text-[#1E1F2E] dark:text-slate-100 leading-snug">
                {q.label}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleAnswer(q.id, 'yes')}
                  aria-pressed={val === 'yes'}
                  className={`min-h-[42px] min-w-[74px] px-3.5 py-2 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer border whitespace-nowrap ${
                    val === 'yes'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-white dark:bg-[#181A2A] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#2E324D] hover:border-emerald-500'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  {copy.yes}
                </button>
                <button
                  type="button"
                  onClick={() => toggleAnswer(q.id, 'no')}
                  aria-pressed={val === 'no'}
                  className={`min-h-[42px] min-w-[74px] px-3.5 py-2 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer border whitespace-nowrap ${
                    val === 'no'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                      : 'bg-white dark:bg-[#181A2A] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#2E324D] hover:border-rose-500'
                  }`}
                >
                  <X className="w-4 h-4" />
                  {copy.no}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Signal Result */}
      {answeredCount === 0 ? (
        <div className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0F101B] border border-dashed border-slate-300 dark:border-[#2E324D] text-sm text-slate-600 dark:text-slate-300 text-center">
          {copy.tapHint}
        </div>
      ) : (
        <div className="rounded-2xl rw-reply-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold ${toneStyles[evaluation.tone]}`}>
              {evaluation.tone === 'rose' ? (
                <ShieldAlert className="w-3.5 h-3.5" />
              ) : (
                <Clock className="w-3.5 h-3.5" />
              )}
              {evaluation.badge}
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#4F46E5] dark:text-[#A5B4FC]">
                {copy.mindsetHeading}
              </div>
              <p className="text-base text-[#1E1F2E] dark:text-slate-100 rw-script-prose">
                {evaluation.mindset}
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {copy.actionHeading}
              </div>
              <p className="text-base text-[#1E1F2E] dark:text-slate-100 rw-script-prose">
                {evaluation.action}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/70 dark:border-[#262940] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {copy.sampleLineHeading}
              </div>
              <p className="text-base font-medium text-[#1E1F2E] dark:text-white mt-0.5">
                &ldquo;{evaluation.sampleLine}&rdquo;
              </p>
            </div>
            {onDeepAnalyze && (
              <button
                type="button"
                onClick={() => onDeepAnalyze(evaluation.promptSummary)}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {copy.ctaDeep}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
