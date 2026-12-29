import { AppView, LanguageOption } from '../types';
import { REGIONAL_TRANSLATIONS } from './i18nRegional';

export interface AppStrings {
  langLabel: string;
  nav: {
    home: string;
    features: string;
    howItWorks: string;
    pricing: string;
    login: string;
    dashboard: string;
    getStarted: string;
    openStudio: string;
  };
  hero: {
    tagline: string;
    headline: string;
    subheadline: string;
    ctaPrimary: string;
    ctaSecondary: string;
    point1: string;
    point2: string;
    point3: string;
  };
  sections: {
    showcaseEyebrow: string;
    showcaseTitle: string;
    howEyebrow: string;
    howTitle: string;
    featuresEyebrow: string;
    featuresTitle: string;
    compareEyebrow: string;
    compareTitle: string;
    pricingEyebrow: string;
    pricingTitle: string;
    pricingSubtitle: string;
    startFree: string;
    choosePremium: string;
    tryFreeLaunch: string;
    faqTitle: string;
  };
  sidebar: Record<AppView, string> & {
    dailyCredits: string;
    leftSuffix: string;
    creditsLeft: string;
    newReply: string;
    light: string;
    dark: string;
    logout: string;
    groupTools: string;
    groupStudios: string;
    groupAccount: string;
  };
  bottomNav: {
    home: string;
    generate: string;
    story: string;
    history: string;
    profile: string;
  };
  dashboard: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    ctaGenerate: string;
    metricTotalReplies: string;
    metricRemainingCredits: string;
    metricFavorites: string;
    metricPlanLang: string;
    toolsHeading: string;
    openTool: string;
    recentTitle: string;
    savedTitle: string;
    viewAll: string;
    emptyRecent: string;
    emptySaved: string;
    cards: {
      generatorTitle: string;
      generatorDesc: string;
      romanticTitle: string;
      romanticDesc: string;
      funnyTitle: string;
      funnyDesc: string;
      problemTitle: string;
      problemDesc: string;
      psychologyTitle: string;
      psychologyDesc: string;
      emotionalTitle: string;
      emotionalDesc: string;
      screenshotTitle: string;
      screenshotDesc: string;
      plannerTitle: string;
      plannerDesc: string;
      storyTitle: string;
      storyDesc: string;
      referTitle: string;
      referDesc: string;
      savedTitle: string;
      savedDesc: string;
      historyTitle: string;
      historyDesc: string;
      profileTitle: string;
      profileDesc: string;
    };
  };
  studio: {
    title: string;
    subtitle: string;
    uploadScreenshot: string;
    personTitle: string;
    personSubtitle: string;
    addPerson: string;
    close: string;
    conversationLabel: string;
    conversationPlaceholder: string;
    whoSentLast: string;
    situationLabel: string;
    voiceLabel: string;
    replyLangLabel: string;
    lengthLabel: string;
    emojiLabel: string;
    toneLabel: string;
    generateBtn: string;
    generatingBtn: string;
    remainingCredits: string;
    draftTitle: string;
    draftSubtitle: string;
    draftBtn: string;
    openersTitle: string;
  };
  psychology: {
    title: string;
    subtitle: string;
    starterLabel: string;
    placeholder: string;
    submitBtn: string;
    loadingBtn: string;
    solutionTitle: string;
    readyRepliesTitle: string;
    followUpLabel: string;
    followUpBtn: string;
  };
  modes: {
    romanticTitle: string;
    romanticSubtitle: string;
    funnyTitle: string;
    funnySubtitle: string;
    detailsLabel: string;
    detailsPlaceholder: string;
    languageLabel: string;
    selectedLabel: string;
    generateBtn: string;
    generatingBtn: string;
    tipPrefix: string;
  };
  problemSolver: {
    title: string;
    subtitle: string;
    chooseLabel: string;
    detailsLabel: string;
    detailsPlaceholder: string;
    languageLabel: string;
    selectedLabel: string;
    submitBtn: string;
    loadingBtn: string;
    contextTitle: string;
    explanationsTitle: string;
    approachTitle: string;
    avoidTitle: string;
    suggestionsTitle: string;
    nextStepTitle: string;
  };
  screenshot: {
    title: string;
    subtitle: string;
    privacyTitle: string;
    privacyDesc: string;
    uploadTitle: string;
    uploadHint: string;
    extractBtn: string;
    extractingBtn: string;
    extractedTitle: string;
    extractedHint: string;
    extractedPlaceholder: string;
    discardBtn: string;
    sendToStudioBtn: string;
  };
  history: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    exportBtn: string;
    exportingBtn: string;
    emptyTitle: string;
    emptyDesc: string;
    savedTitle: string;
    savedSubtitle: string;
    savedSearchPlaceholder: string;
    savedEmptyTitle: string;
    savedEmptyDesc: string;
  };
  profile: {
    title: string;
    subtitle: string;
    detailsTitle: string;
    fullNameLabel: string;
    emailLabel: string;
    defaultLangLabel: string;
    themeLabel: string;
    savePrefsBtn: string;
    usageTitle: string;
    currentPlan: string;
    remainingToday: string;
    dailyAllowance: string;
    lifetimeReplies: string;
    securityTitle: string;
    feedbackTitle: string;
    submitFeedbackBtn: string;
    deleteTitle: string;
    deleteBtn: string;
  };
  common: {
    copy: string;
    copied: string;
    save: string;
    saved: string;
    remove: string;
    cancel: string;
    creditsLeft: string;
  };
  auth: {
    backHome: string;
    loginTitle: string;
    loginSubtitle: string;
    signupTitle: string;
    signupSubtitle: string;
    googleBtn: string;
    emailLabel: string;
    passwordLabel: string;
    confirmPasswordLabel: string;
    fullNameLabel: string;
    rememberMe: string;
    forgotPassword: string;
    signInBtn: string;
    createAccountBtn: string;
    newHere: string;
    alreadyAccount: string;
    createOne: string;
    signInLink: string;
  };
}

type CoreUiLanguage = 'Hinglish' | 'Hindi' | 'English';

const TRANSLATIONS: Record<CoreUiLanguage, AppStrings> = {
  Hinglish: {
    langLabel: 'Hinglish',
    nav: {
      home: 'Home',
      features: 'Features',
      howItWorks: 'Kaise Kaam Karta Hai',
      pricing: 'Pricing',
      login: 'Login',
      dashboard: 'Dashboard',
      getStarted: 'Shuru Karein',
      openStudio: 'Studio Kholein',
    },
    hero: {
      tagline: 'Har Conversation Ka Perfect Reply',
      headline: 'Kabhi Words Ki Kami Nahi Hogi.',
      subheadline:
        'Aapka personal AI conversation helper. Situation ko samjho, sahi words chuno aur har chat ko behtar banao—seedha Hinglish, Hindi ya English mein.',
      ctaPrimary: 'Mera Reply Banao',
      ctaSecondary: 'Features Dekhein',
      point1: 'Hinglish, Hindi aur English',
      point2: '4 Natural Reply Tones',
      point3: 'Private Screenshot Analysis',
    },
    sections: {
      showcaseEyebrow: 'Asli Life Ke Examples',
      showcaseTitle: 'Har Mood Ke Liye 4 Insani Style Wale Replies',
      howEyebrow: 'Kaise Kaam Karta Hai',
      howTitle: 'Overthinking Se Calm Clarity Sirf 4 Steps Mein',
      featuresEyebrow: 'Indian Chats Ke Liye Bana',
      featuresTitle: 'Har Chatting Problem Ka Solution Ek Jagah',
      compareEyebrow: 'Normal AI Se Alag Kyun?',
      compareTitle: 'Robotic Chatbot vs Asli Indian Texting Strategy',
      pricingEyebrow: 'Simple Plans',
      pricingTitle: 'Free Mein Shuru Karein, Zaroorat Par Upgrade Karein',
      pricingSubtitle: 'Daily AI credits aur pricing admins ke through transparent rehte hain.',
      startFree: 'Free Shuru Karein',
      choosePremium: 'Premium Chunein',
      tryFreeLaunch: 'Abhi Free Try Karein',
      faqTitle: 'Aksar Puche Jaane Wale Sawaal',
    },
    sidebar: {
      landing: 'Home',
      login: 'Login',
      signup: 'Sign Up',
      dashboard: 'Dashboard',
      generator: 'Reply Banao',
      romantic: 'Romantic Mode',
      funny: 'Funny Mode',
      compliment: 'Tarif & Compliments',
      problem_solver: 'Relationship Help',
      psychology: 'Chat Psychology',
      screenshot: 'Screenshot Padho',
      planner: 'Gift, Birthday & Date',
      story: 'IG & WA Story Studio',
      refer: 'Refer & Earn (+5)',
      plans: 'Subscription Plans',
      history: 'Chat History',
      saved: 'Saved Replies',
      profile: 'Mera Profile',
      admin: 'Admin Panel',
      legal: 'Legal',
      dailyCredits: 'Aaj Ke AI Credits',
      leftSuffix: 'baaki',
      creditsLeft: 'credits baaki',
      newReply: 'Naya Reply',
      light: 'Light',
      dark: 'Dark',
      logout: 'Logout',
      groupTools: 'Reply Tools',
      groupStudios: 'Story & Planner',
      groupAccount: 'Rewards & Account',
    },
    bottomNav: {
      home: 'Home',
      generate: 'Reply',
      story: 'Story',
      history: 'History',
      profile: 'Profile',
    },
    dashboard: {
      welcomeTitle: 'ReplyWala Mein Swagat Hai ❤️',
      welcomeSubtitle: 'Chaliye aapki agli chat ko aur behtar banate hain',
      ctaGenerate: 'Naya Reply Banao',
      metricTotalReplies: 'Total Replies Bane',
      metricRemainingCredits: 'Aaj Ke Credits',
      metricFavorites: 'Saved Replies',
      metricPlanLang: 'Plan aur Bhasha',
      toolsHeading: 'Saare Chatting Tools',
      openTool: 'Kholein',
      recentTitle: 'Haal Ki Baat-Cheet',
      savedTitle: 'Pasandida Replies',
      viewAll: 'Sab Dekhein',
      emptyRecent: 'Abhi koi chat nahi hai. Pehla reply banakar dekhein!',
      emptySaved: 'Koi reply pasand aaye toh Save dabayein—yahan dikhega.',
      cards: {
        generatorTitle: 'Reply Banao',
        generatorDesc: 'Kisi bhi message ke 4 natural jawab',
        romanticTitle: 'Romantic Mode',
        romanticDesc: 'Crush, pyaar aur special moments ke liye',
        funnyTitle: 'Funny Mode',
        funnyDesc: 'Masti, comebacks aur dry replies ka tod',
        problemTitle: 'Relationship Help',
        problemDesc: '20 mushkil halaaton ka sahi rasta',
        psychologyTitle: 'Chat Psychology',
        psychologyDesc: 'Mood, subtext aur seedha solution samjho',
        emotionalTitle: 'Emotional Support',
        emotionalDesc: 'Dil halka karne aur overthinking rokne ke liye',
        screenshotTitle: 'Screenshot Analyzer',
        screenshotDesc: 'Chat screenshot upload karke reply nikalo',
        plannerTitle: 'Gift, Birthday & Date',
        plannerDesc: '5 gifts, special wishes, IG captions & picnic plan',
        storyTitle: 'IG & WA Story Studio',
        storyDesc: 'Mind & color psychology se birthday/mood story card banao',
        referTitle: 'Refer & Earn (+5 Free)',
        referDesc: 'Dost ko invite karo aur dono +5 Free AI Credits paao',
        savedTitle: 'Saved Replies',
        savedDesc: 'Aapki save ki hui best lines',
        historyTitle: 'Chat History',
        historyDesc: 'Purane chats aur generated jawab dekhein',
        profileTitle: 'Mera Profile',
        profileDesc: 'Bhasha, dark mode aur password settings',
      },
    },
    studio: {
      title: 'AI Reply Studio',
      subtitle: 'Jisse baat kar rahe ho uske style ke hisaab se replies, send timing aur mistake blocker.',
      uploadScreenshot: 'Screenshot Upload Karein',
      personTitle: 'Person Playbook (Jisse Baat Ho Rahi Hai)',
      personSubtitle: 'Saamne wale ka texting style save karein taaki AI bilkul natural jawab de.',
      addPerson: 'Person Jodein',
      close: 'Band Karein',
      conversationLabel: 'Chat / Aakhri Message Likhein',
      conversationPlaceholder: "Jaise: Unhone likha 'Busy hun baad mein baat karte hain' ya poori chat paste karein...",
      whoSentLast: 'Aakhri message kisne bheja?',
      situationLabel: 'Rishta / Situation',
      voiceLabel: 'Aapka Style',
      replyLangLabel: 'Reply Ki Bhasha',
      lengthLabel: 'Reply Ki Lambai',
      emojiLabel: 'Emoji Style',
      toneLabel: 'Main Tone',
      generateBtn: 'Playbook Aur Replies Banao',
      generatingBtn: 'Soch Raha Hai...',
      remainingCredits: 'Aaj ke baaki credits:',
      draftTitle: 'Bhejne Se Pehle Apna Message Check Karein',
      draftSubtitle: 'Gusse ya jaldi mein koi message likha hai? Bhejne se pehle tone aur polish check karein.',
      draftBtn: 'Send Se Pehle Check Karein',
      openersTitle: 'Pehla Message / IG Story Reply Shuru Karein:',
    },
    psychology: {
      title: 'AI Conversation Psychology & Guidance',
      subtitle: 'Apni situation seedha likho ya chat paste karo—psychology ke hisaab se solution aur ready messages pao.',
      starterLabel: 'Quick examples (tap karein ya apni baat likhein):',
      placeholder: "Apni problem seedha likho (jaise 'Mera dost ek hafte se reply nahi kar raha, kya karun?') ya chat paste karo...",
      submitBtn: 'Samjho Aur Solution Do',
      loadingBtn: 'Samajh Raha Hai...',
      solutionTitle: 'Psychology-Based Solution',
      readyRepliesTitle: 'Abhi Bhejne Ke Liye Ready Messages',
      followUpLabel: 'Isi baat par agla sawaal puchein ya update batayein',
      followUpBtn: 'Solution Pao',
    },
    modes: {
      romanticTitle: 'Romantic Mode ❤️',
      romanticSubtitle: 'Crush, pyaar aur special moments ke liye dil se aur izzat wale messages.',
      funnyTitle: 'Funny Mode 😂',
      funnySubtitle: 'Masti, comebacks aur dry replies ka smart tod.',
      detailsLabel: 'Thodi Detail Jodien (Optional)',
      detailsPlaceholder: 'Jaise: Unka naam, koi joke, ya unhone abhi kya message bheja...',
      languageLabel: 'Bhasha',
      selectedLabel: 'Chuna hua:',
      generateBtn: 'Messages Banao',
      generatingBtn: 'Ban Raha Hai...',
      tipPrefix: 'Tip:',
    },
    problemSolver: {
      title: 'Relationship Uljhan? Milkar Samajhte Hain.',
      subtitle: 'Shant nazariya, sahi samajh aur izzat wale ready messages—bina kisi mind-game ke.',
      chooseLabel: 'Apni Situation Chunein (20 Guided Cases)',
      detailsLabel: 'Kya Hua Share Karein (Optional)',
      detailsPlaceholder: 'Thode words ya mic se batayein ki kya baat hui taaki sahi rasta mile...',
      languageLabel: 'Message Ki Bhasha',
      selectedLabel: 'Chuna hua:',
      submitBtn: 'Samjho Aur Rasta Do',
      loadingBtn: 'Samajh Raha Hai...',
      contextTitle: 'Situation Ki Samajh',
      explanationsTitle: 'Possible Reasons (Facts Nahi, Possibilities)',
      approachTitle: 'Sahi Tarika (Kya Karein)',
      avoidTitle: 'Yeh Galti Mat Karein',
      suggestionsTitle: '3 Ready-to-Send Messages',
      nextStepTitle: 'Agla Healthy Kadam',
    },
    screenshot: {
      title: 'Chat Screenshot Analyzer',
      subtitle: 'Chat ka screenshot upload karein, text check karein aur turant reply banayein.',
      privacyTitle: 'Privacy Suraksha',
      privacyDesc: 'Sirf apni chat upload karein. Zaroorat ho toh naam/number crop karein—koi screenshot save nahi hota.',
      uploadTitle: 'Chat Screenshot Upload Karein',
      uploadHint: 'JPG, JPEG ya PNG (10MB tak)',
      extractBtn: 'Chat Bahar Nikalo',
      extractingBtn: 'Screenshot Padh Raha Hai...',
      extractedTitle: 'Nikali Hui Chat (Edit Kar Sakte Hain)',
      extractedHint: 'Sender order check karein aur zaroori ho toh naam hata dein.',
      extractedPlaceholder: "Screenshot upload karke 'Chat Bahar Nikalo' dabayein...",
      discardBtn: 'Photo Hatayein',
      sendToStudioBtn: 'Is Chat Ka Reply Banao',
    },
    history: {
      title: 'Chat History',
      subtitle: 'Aapke purane sawal aur banaye gaye replies ka private archive.',
      searchPlaceholder: 'History mein khojein...',
      exportBtn: 'Download (.md)',
      exportingBtn: 'Export Ho Raha Hai...',
      emptyTitle: 'Abhi koi history nahi',
      emptyDesc: 'Aap jo bhi reply banayenge woh yahan safe rahega.',
      savedTitle: 'Saved Replies',
      savedSubtitle: 'Aapki save ki hui pasandida lines.',
      savedSearchPlaceholder: 'Saved replies khojein...',
      savedEmptyTitle: 'Koi saved reply nahi',
      savedEmptyDesc: 'Kisi bhi reply par Save dabayein—yahan dikhega.',
    },
    profile: {
      title: 'Mera Profile & Settings',
      subtitle: 'Apni default bhasha, theme, AI credits aur account settings manage karein.',
      detailsTitle: 'Personal Details aur Preferences',
      fullNameLabel: 'Poora Naam',
      emailLabel: 'Email Address',
      defaultLangLabel: 'Default Reply Bhasha',
      themeLabel: 'Theme Pasand',
      savePrefsBtn: 'Settings Save Karein',
      usageTitle: 'AI Usage aur Plan',
      currentPlan: 'Current Plan',
      remainingToday: 'Aaj Baaki Credits',
      dailyAllowance: 'Rozana Limit',
      lifetimeReplies: 'Total Replies Bane',
      securityTitle: 'Security aur Password',
      feedbackTitle: 'ReplyWala Team Ko Feedback Bhejein',
      submitFeedbackBtn: 'Feedback Bhejein',
      deleteTitle: 'Privacy aur Account Hatana',
      deleteBtn: 'Mera Account Delete Karein',
    },
    common: {
      copy: 'Copy',
      copied: 'Copied',
      save: 'Save',
      saved: 'Saved',
      remove: 'Hatayein',
      cancel: 'Radd Karein',
      creditsLeft: 'credits baaki',
    },
    auth: {
      backHome: 'ReplyWala Par Wapas',
      loginTitle: 'Wapas Swagat Hai',
      loginSubtitle: 'Apna AI Reply Studio aur saved chats kholne ke liye sign in karein.',
      signupTitle: 'Apna Account Banayein',
      signupSubtitle: '100% private. Aaj se sahi shabd aur confidence ke saath baat karein.',
      googleBtn: 'Google Se Continue Karein',
      emailLabel: 'Email Address',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Password Confirm Karein',
      fullNameLabel: 'Poora Naam',
      rememberMe: 'Mujhe yaad rakhein',
      forgotPassword: 'Password bhool gaye?',
      signInBtn: 'Sign In Karein',
      createAccountBtn: 'Account Banayein',
      newHere: 'ReplyWala par naye hain?',
      alreadyAccount: 'Pehle se account hai?',
      createOne: 'Naya account banayein',
      signInLink: 'Sign in karein',
    },
  },

  Hindi: {
    langLabel: 'हिंदी',
    nav: {
      home: 'होम',
      features: 'फ़ीचर्स',
      howItWorks: 'कैसे काम करता है',
      pricing: 'प्लान्स',
      login: 'लॉगिन',
      dashboard: 'डैशबोर्ड',
      getStarted: 'शुरू करें',
      openStudio: 'स्टूडियो खोलें',
    },
    hero: {
      tagline: 'हर बातचीत का सही जवाब',
      headline: 'अब कभी शब्दों की कमी नहीं होगी।',
      subheadline:
        'आपका पर्सनल AI बातचीत सहायक। हालात को समझें, सही शब्द चुनें और हर चैट को बेहतर बनाएं—हिंग्लिश, हिंदी या अंग्रेज़ी में।',
      ctaPrimary: 'मेरा रिप्लाई बनाएं',
      ctaSecondary: 'फ़ीचर्स देखें',
      point1: 'हिंग्लिश, हिंदी और अंग्रेज़ी',
      point2: '4 स्वाभाविक अंदाज़',
      point3: 'निजी स्क्रीनशॉट विश्लेषण',
    },
    sections: {
      showcaseEyebrow: 'असल बातचीत के उदाहरण',
      showcaseTitle: 'हर मौके के लिए 4 इंसानी अंदाज़ में जवाब',
      howEyebrow: 'कैसे काम करता है',
      howTitle: 'ओवरथिंकिंग से साफ़ समझ तक सिर्फ़ 4 कदमों में',
      featuresEyebrow: 'भारतीय चैट्स के लिए खास',
      featuresTitle: 'हर बातचीत की उलझन का समाधान एक जगह',
      compareEyebrow: 'सामान्य AI से अलग क्यों?',
      compareTitle: 'रोबोटिक जवाब बनाम असली भारतीय चैट रणनीति',
      pricingEyebrow: 'सरल प्लान्स',
      pricingTitle: 'मुफ़्त शुरू करें, ज़रूरत पड़ने पर अपग्रेड करें',
      pricingSubtitle: 'दैनिक AI क्रेडिट्स और शुल्क पूरी तरह पारदर्शी रहते हैं।',
      startFree: 'मुफ़्त शुरू करें',
      choosePremium: 'प्रीमियम चुनें',
      tryFreeLaunch: 'अभी मुफ़्त आज़माएं',
      faqTitle: 'अक्सर पूछे जाने वाले सवाल',
    },
    sidebar: {
      landing: 'होम',
      login: 'लॉगिन',
      signup: 'साइन अप',
      dashboard: 'डैशबोर्ड',
      generator: 'रिप्लाई बनाएं',
      romantic: 'रोमांटिक मोड',
      funny: 'फनी मोड',
      compliment: 'तारीफ़ मोड',
      problem_solver: 'रिश्तों की सलाह',
      psychology: 'चैट मनोविज्ञान',
      screenshot: 'स्क्रीनशॉट पढ़ें',
      planner: 'गिफ्ट व डेट प्लानर',
      story: 'इंस्टा व WA स्टोरी स्टूडियो',
      refer: 'रेफ़र और कमाएं (+5)',
      plans: 'सब्सक्रिप्शन प्लान्स',
      history: 'चैट इतिहास',
      saved: 'सेव किए जवाब',
      profile: 'मेरा प्रोफ़ाइल',
      admin: 'एडमिन पैनल',
      legal: 'नियम',
      dailyCredits: 'आज के AI क्रेडिट्स',
      leftSuffix: 'बाकी',
      creditsLeft: 'क्रेडिट्स बाकी',
      newReply: 'नया रिप्लाई',
      light: 'लाइट',
      dark: 'डार्क',
      logout: 'लॉग आउट',
      groupTools: 'रिप्लाई टूल्स',
      groupStudios: 'स्टोरी व प्लानर',
      groupAccount: 'इनाम व अकाउंट',
    },
    bottomNav: {
      home: 'होम',
      generate: 'रिप्लाई',
      story: 'स्टोरी',
      history: 'इतिहास',
      profile: 'प्रोफ़ाइल',
    },
    dashboard: {
      welcomeTitle: 'ReplyWala में आपका स्वागत है ❤️',
      welcomeSubtitle: 'आइए आपकी अगली बातचीत को और बेहतर बनाते हैं',
      ctaGenerate: 'नया रिप्लाई बनाएं',
      metricTotalReplies: 'कुल बनाए गए जवाब',
      metricRemainingCredits: 'आज के बाकी क्रेडिट्स',
      metricFavorites: 'पसंदीदा जवाब',
      metricPlanLang: 'प्लान और भाषा',
      toolsHeading: 'सभी बातचीत टूल्स',
      openTool: 'खोलें',
      recentTitle: 'हाल की बातचीत',
      savedTitle: 'पसंदीदा जवाब',
      viewAll: 'सभी देखें',
      emptyRecent: 'अभी कोई बातचीत नहीं है। अपना पहला जवाब बनाएं!',
      emptySaved: 'पसंदीदा जवाब सेव करें—वे यहाँ दिखाई देंगे।',
      cards: {
        generatorTitle: 'रिप्लाई बनाएं',
        generatorDesc: 'किसी भी संदेश के 4 स्वाभाविक जवाब',
        romanticTitle: 'रोमांटिक मोड',
        romanticDesc: 'प्यार, क्रश और खास लम्हों के लिए',
        funnyTitle: 'फनी मोड',
        funnyDesc: 'मज़ाक, हाज़िरजवाबी और हल्की मस्ती',
        problemTitle: 'रिश्तों की उलझन',
        problemDesc: '20 कठिन परिस्थितियों का सही समाधान',
        psychologyTitle: 'चैट मनोविज्ञान',
        psychologyDesc: 'भावनाएं, संकेत और सीधा समाधान समझें',
        emotionalTitle: 'भावनात्मक सहारा',
        emotionalDesc: 'दिल टूटने या अधिक सोचने पर शांत मदद',
        screenshotTitle: 'स्क्रीनशॉट विश्लेषक',
        screenshotDesc: 'चैट की फोटो अपलोड करके जवाब बनाएं',
        plannerTitle: 'गिफ्ट, बर्थडे व डेट',
        plannerDesc: '5 गिफ्ट आइडिया, खास संदेश और पिकनिक प्लान',
        storyTitle: 'स्टोरी व स्टेटस स्टूडियो',
        storyDesc: 'मन और रंग के विज्ञान से बर्थडे व मूड स्टोरी कार्ड बनाएं',
        referTitle: 'रेफ़र और कमाएं (+5 मुफ़्त)',
        referDesc: 'दोस्त को बुलाएं और दोनों +5 मुफ़्त AI क्रेडिट पाएं',
        savedTitle: 'सेव किए जवाब',
        savedDesc: 'आपकी सहेजी गई बेहतरीन पंक्तियाँ',
        historyTitle: 'बातचीत इतिहास',
        historyDesc: 'पुरानी चैट और बनाए गए जवाब देखें',
        profileTitle: 'मेरा प्रोफ़ाइल',
        profileDesc: 'भाषा, थीम और पासवर्ड सेटिंग्स',
      },
    },
    studio: {
      title: 'AI रिप्लाई स्टूडियो',
      subtitle: 'सामने वाले के अंदाज़ के अनुसार जवाब, भेजने का सही समय और गलती से बचाव।',
      uploadScreenshot: 'चैट स्क्रीनशॉट अपलोड करें',
      personTitle: 'पर्सन प्लेबुक (किससे बात हो रही है)',
      personSubtitle: 'सामने वाले का टेक्स्टिंग स्टाइल सेव करें ताकि जवाब बिल्कुल अपने जैसा लगे।',
      addPerson: 'व्यक्ति जोड़ें',
      close: 'बंद करें',
      conversationLabel: 'बातचीत या आखिरी संदेश लिखें',
      conversationPlaceholder: 'उदाहरण: उन्होंने लिखा "व्यस्त हूँ बाद में बात करते हैं" या चैट पेस्ट करें...',
      whoSentLast: 'आखिरी संदेश किसने भेजा?',
      situationLabel: 'रिश्ता / स्थिति',
      voiceLabel: 'आपका अंदाज़',
      replyLangLabel: 'जवाब की भाषा',
      lengthLabel: 'जवाब की लंबाई',
      emojiLabel: 'इमोजी स्टाइल',
      toneLabel: 'मुख्य टोन',
      generateBtn: 'प्लेबुक और जवाब बनाएं',
      generatingBtn: 'तैयार हो रहा है...',
      remainingCredits: 'आज के शेष क्रेडिट्स:',
      draftTitle: 'भेजने से पहले अपना संदेश जांचें',
      draftSubtitle: 'गुस्से या घबराहट में कुछ लिखा है? भेजने से पहले असर जांचें और सुधारें।',
      draftBtn: 'भेजने से पहले जांचें',
      openersTitle: 'पहला संदेश / स्टोरी रिप्लाई शुरू करें:',
    },
    psychology: {
      title: 'AI बातचीत मनोविज्ञान व समाधान',
      subtitle: 'अपनी समस्या सीधे लिखें या चैट पेस्ट करें—मनोविज्ञान आधारित समाधान और तैयार संदेश पाएं।',
      starterLabel: 'त्वरित उदाहरण (चुनें या अपनी बात लिखें):',
      placeholder: 'अपनी समस्या सीधे लिखें (जैसे "मेरा दोस्त एक हफ्ते से जवाब नहीं दे रहा, क्या करूँ?") या चैट पेस्ट करें...',
      submitBtn: 'समझें और समाधान पाएं',
      loadingBtn: 'विश्लेषण जारी है...',
      solutionTitle: 'मनोविज्ञान आधारित समाधान',
      readyRepliesTitle: 'अभी भेजने के लिए तैयार संदेश',
      followUpLabel: 'इसी विषय पर अगला सवाल पूछें या अपडेट बताएं',
      followUpBtn: 'समाधान पाएं',
    },
    modes: {
      romanticTitle: 'रोमांटिक मोड ❤️',
      romanticSubtitle: 'क्रश, प्यार और खास लम्हों के लिए सच्चे व सम्मानजनक संदेश।',
      funnyTitle: 'फनी मोड 😂',
      funnySubtitle: 'हल्की-फुल्की मस्ती, हाज़िरजवाबी और सूखे रिप्लाई का मज़ेदार तोड़।',
      detailsLabel: 'थोड़ा संदर्भ जोड़ें (वैकल्पिक)',
      detailsPlaceholder: 'जैसे: उनका नाम, कोई मज़ाक या उन्होंने अभी क्या लिखा...',
      languageLabel: 'भाषा',
      selectedLabel: 'चुना गया:',
      generateBtn: 'संदेश बनाएं',
      generatingBtn: 'तैयार हो रहा है...',
      tipPrefix: 'सलाह:',
    },
    problemSolver: {
      title: 'रिश्तों की उलझन? आइए साथ समझें।',
      subtitle: 'शांत दृष्टिकोण, व्यावहारिक समझ और सम्मानजनक संदेश—बिना किसी दिमागी खेल के।',
      chooseLabel: 'अपनी स्थिति चुनें (20 मार्गदर्शित विषय)',
      detailsLabel: 'क्या हुआ साझा करें (वैकल्पिक)',
      detailsPlaceholder: 'हाल की बात या संदेश लिखें या माइक से बोलें ताकि सटीक सुझाव मिले...',
      languageLabel: 'संदेश की भाषा',
      selectedLabel: 'चुना गया:',
      submitBtn: 'समझें और समाधान पाएं',
      loadingBtn: 'समझ रहा है...',
      contextTitle: 'परिस्थिति की समझ',
      explanationsTitle: 'संभावित कारण (अनुमान, तथ्य नहीं)',
      approachTitle: 'सही तरीका (क्या करें)',
      avoidTitle: 'क्या कहने से बचें',
      suggestionsTitle: '3 तैयार संदेश सुझाव',
      nextStepTitle: 'एक सही अगला कदम',
    },
    screenshot: {
      title: 'चैट स्क्रीनशॉट विश्लेषक',
      subtitle: 'चैट का स्क्रीनशॉट अपलोड करें, टेक्स्ट जांचें और तुरंत सही रिप्लाई बनाएं।',
      privacyTitle: 'गोपनीयता सुरक्षा',
      privacyDesc: 'केवल अपनी बातचीत अपलोड करें। चाहें तो नाम या नंबर क्रॉप करें—हम कोई इमेज सेव नहीं करते।',
      uploadTitle: 'चैट स्क्रीनशॉट अपलोड करें',
      uploadHint: 'JPG, JPEG या PNG (10MB तक)',
      extractBtn: 'चैट टेक्स्ट निकालें',
      extractingBtn: 'स्क्रीनशॉट पढ़ा जा रहा है...',
      extractedTitle: 'निकाला गया संवाद (संपादन योग्य)',
      extractedHint: 'भेजने वाले का क्रम जांचें और ज़रूरी हो तो निजी नाम हटाएं।',
      extractedPlaceholder: 'स्क्रीनशॉट अपलोड करके "चैट टेक्स्ट निकालें" दबाएं...',
      discardBtn: 'फ़ोटो हटाएं',
      sendToStudioBtn: 'इस चैट का रिप्लाई बनाएं',
    },
    history: {
      title: 'चैट इतिहास',
      subtitle: 'आपकी पिछली बातचीत और AI द्वारा बनाए गए जवाबों का निजी संग्रह।',
      searchPlaceholder: 'इतिहास खोजें...',
      exportBtn: 'डाउनलोड (.md)',
      exportingBtn: 'निर्यात हो रहा है...',
      emptyTitle: 'अभी कोई इतिहास नहीं',
      emptyDesc: 'आपकी बनाई गई बातचीत यहाँ दिखाई देगी।',
      savedTitle: 'सेव किए जवाब',
      savedSubtitle: 'आपकी पसंदीदा और सहेजी गई पंक्तियाँ।',
      savedSearchPlaceholder: 'सेव जवाब खोजें...',
      savedEmptyTitle: 'कोई सेव किया जवाब नहीं',
      savedEmptyDesc: 'किसी भी जवाब पर Save दबाएं—वह यहाँ दिखेगा।',
    },
    profile: {
      title: 'मेरा प्रोफ़ाइल और सेटिंग्स',
      subtitle: 'अपनी भाषा, थीम, AI क्रेडिट्स और खाता सेटिंग्स प्रबंधित करें।',
      detailsTitle: 'व्यक्तिगत विवरण व प्राथमिकताएं',
      fullNameLabel: 'पूरा नाम',
      emailLabel: 'ईमेल पता',
      defaultLangLabel: 'डिफ़ॉल्ट रिप्लाई भाषा',
      themeLabel: 'थीम पसंद',
      savePrefsBtn: 'सेटिंग्स सेव करें',
      usageTitle: 'AI उपयोग और प्लान',
      currentPlan: 'वर्तमान प्लान',
      remainingToday: 'आज शेष क्रेडिट्स',
      dailyAllowance: 'दैनिक सीमा',
      lifetimeReplies: 'कुल बनाए गए जवाब',
      securityTitle: 'सुरक्षा और पासवर्ड',
      feedbackTitle: 'ReplyWala टीम को फ़ीडबैक भेजें',
      submitFeedbackBtn: 'फ़ीडबैक भेजें',
      deleteTitle: 'गोपनीयता और खाता हटाना',
      deleteBtn: 'मेरा खाता हटाएं',
    },
    common: {
      copy: 'कॉपी',
      copied: 'कॉपी हुआ',
      save: 'सेव',
      saved: 'सेव्ड',
      remove: 'हटाएं',
      cancel: 'रद्द करें',
      creditsLeft: 'क्रेडिट्स बाकी',
    },
    auth: {
      backHome: 'ReplyWala पर वापस',
      loginTitle: 'फिर से स्वागत है',
      loginSubtitle: 'अपने AI रिप्लाई स्टूडियो और सेव चैट्स खोलने के लिए लॉगिन करें।',
      signupTitle: 'नया खाता बनाएं',
      signupSubtitle: 'पूरी तरह निजी। आज से आत्मविश्वास के साथ सही शब्द चुनें।',
      googleBtn: 'Google से जारी रखें',
      emailLabel: 'ईमेल पता',
      passwordLabel: 'पासवर्ड',
      confirmPasswordLabel: 'पासवर्ड की पुष्टि करें',
      fullNameLabel: 'पूरा नाम',
      rememberMe: 'मुझे याद रखें',
      forgotPassword: 'पासवर्ड भूल गए?',
      signInBtn: 'लॉगिन करें',
      createAccountBtn: 'खाता बनाएं',
      newHere: 'ReplyWala पर नए हैं?',
      alreadyAccount: 'पहले से खाता है?',
      createOne: 'खाता बनाएं',
      signInLink: 'लॉगिन करें',
    },
  },

  English: {
    langLabel: 'English',
    nav: {
      home: 'Home',
      features: 'Features',
      howItWorks: 'How It Works',
      pricing: 'Pricing',
      login: 'Login',
      dashboard: 'Dashboard',
      getStarted: 'Get Started',
      openStudio: 'Open Studio',
    },
    hero: {
      tagline: 'Har Conversation Ka Perfect Reply',
      headline: 'Never Run Out of Words Again.',
      subheadline:
        'Your personal AI conversation assistant. Understand the situation, find the right words, and handle every chat confidently—in Hinglish, Hindi, or English.',
      ctaPrimary: 'Generate My Reply',
      ctaSecondary: 'Explore Features',
      point1: 'Hinglish, Hindi & English',
      point2: '4 Distinct Reply Tones',
      point3: 'Private Screenshot Analysis',
    },
    sections: {
      showcaseEyebrow: 'Real-Life Tone Showcase',
      showcaseTitle: 'Four Human Tones for Every Moment',
      howEyebrow: 'How ReplyWala Works',
      howTitle: 'From Overthinking to Calm Clarity in Four Steps',
      featuresEyebrow: 'Built for Indian Conversations',
      featuresTitle: 'Every Communication Tool in One Calm Workspace',
      compareEyebrow: 'Why Not Just Use a Regular AI?',
      compareTitle: 'Robotic Essays vs Real Indian Texting Strategy',
      pricingEyebrow: 'Transparent Plans',
      pricingTitle: 'Start Free, Upgrade Only When You Need More',
      pricingSubtitle: 'Pricing and daily AI credit allowances stay configurable by ReplyWala administrators.',
      startFree: 'Start Free',
      choosePremium: 'Choose Premium',
      tryFreeLaunch: 'Try Free While Billing Launches',
      faqTitle: 'Common Questions',
    },
    sidebar: {
      landing: 'Home',
      login: 'Login',
      signup: 'Sign Up',
      dashboard: 'Dashboard',
      generator: 'Generate a Reply',
      romantic: 'Romantic Mode',
      funny: 'Funny Mode',
      compliment: 'Tarif & Compliments',
      problem_solver: 'Relationship Problems',
      psychology: 'Conversation Psychology',
      screenshot: 'Screenshot Analyzer',
      planner: 'Gift & Date Planner',
      story: 'IG & WA Story Studio',
      refer: 'Refer & Earn (+5)',
      plans: 'Subscription Plans',
      history: 'History',
      saved: 'Saved Replies',
      profile: 'My Profile',
      admin: 'Admin Dashboard',
      legal: 'Legal',
      dailyCredits: 'Daily AI Credits',
      leftSuffix: 'left',
      creditsLeft: 'credits left',
      newReply: 'New Reply',
      light: 'Light',
      dark: 'Dark',
      logout: 'Logout',
      groupTools: 'Reply Tools',
      groupStudios: 'Story & Planner',
      groupAccount: 'Rewards & Account',
    },
    bottomNav: {
      home: 'Home',
      generate: 'Reply',
      story: 'Story',
      history: 'History',
      profile: 'Profile',
    },
    dashboard: {
      welcomeTitle: 'Welcome to ReplyWala ❤️',
      welcomeSubtitle: "Let's make your next conversation better",
      ctaGenerate: 'Generate a Reply',
      metricTotalReplies: 'Total Replies Generated',
      metricRemainingCredits: 'Daily Remaining Credits',
      metricFavorites: 'Favorite Replies',
      metricPlanLang: 'Active Plan & Language',
      toolsHeading: 'All Conversation Tools',
      openTool: 'Open',
      recentTitle: 'Recent Conversations',
      savedTitle: 'Favorite Replies',
      viewAll: 'View all',
      emptyRecent: 'No conversations yet. Generate your first personalized reply!',
      emptySaved: 'Save your favorite lines from any mode to build your personal reply library.',
      cards: {
        generatorTitle: 'Generate a Reply',
        generatorDesc: '4 personalized tones for any message',
        romanticTitle: 'Romantic Mode',
        romanticDesc: '13 sweet, respectful love & crush occasions',
        funnyTitle: 'Funny Mode',
        funnyDesc: 'Playful comebacks, banter & meme-style wit',
        problemTitle: 'Relationship Problems',
        problemDesc: 'Guided clarity for 20 tough situations',
        psychologyTitle: 'Smart Conversation',
        psychologyDesc: 'Read tone, vibe & practical solutions',
        emotionalTitle: 'Emotional Support',
        emotionalDesc: 'Calm reflection for heartbreak & overthinking',
        screenshotTitle: 'Chat Screenshot Analyzer',
        screenshotDesc: 'Extract chat order from JPG/PNG screenshots',
        plannerTitle: 'Gift, Birthday & Date',
        plannerDesc: '5 personalized gifts, wishes & picnic plans',
        storyTitle: 'IG & WA Story Studio',
        storyDesc: 'Create 9:16 stories with mind & color psychology',
        referTitle: 'Refer & Earn (+5 Free)',
        referDesc: 'Invite a friend & both earn +5 bonus AI credits',
        savedTitle: 'Saved Replies',
        savedDesc: 'Your bookmarked favorite lines by category',
        historyTitle: 'Conversation History',
        historyDesc: 'Search past prompts & generated suggestions',
        profileTitle: 'My Profile',
        profileDesc: 'Language, theme, password & privacy controls',
      },
    },
    studio: {
      title: 'AI Reply Studio',
      subtitle: "Tailored to the exact person you're texting—with send timing, mistake blocker, and next-move predictions.",
      uploadScreenshot: 'Upload Chat Screenshot',
      personTitle: "Person Playbook (Remembers Who You're Talking To)",
      personSubtitle: "Save someone's texting style and your goal so ReplyWala never gives generic chatbot replies.",
      addPerson: 'Add Person',
      close: 'Close',
      conversationLabel: 'Conversation / Last Message',
      conversationPlaceholder: "Example: Them: 'Sorry kal busy thi, aaj shaam ko baat karein?' or paste recent messages...",
      whoSentLast: 'Who sent the last message?',
      situationLabel: 'Relationship Situation',
      voiceLabel: 'Your Voice Style',
      replyLangLabel: 'Reply Language',
      lengthLabel: 'Text Length',
      emojiLabel: 'Emoji Match',
      toneLabel: 'Tone Focus',
      generateBtn: 'Generate Playbook & Replies',
      generatingBtn: 'Crafting Replies...',
      remainingCredits: 'Remaining daily credits:',
      draftTitle: 'Fix My Draft & Pre-Send Check',
      draftSubtitle: 'Already typed an angry, nervous, or confusing message? Test it here before sending to avoid regret.',
      draftBtn: 'Check Before Sending',
      openersTitle: 'Quick First-Message & IG Story Starters:',
    },
    psychology: {
      title: 'AI Conversation Psychology & Guidance',
      subtitle: 'Talk freely about your situation or paste a chat—get psychology-backed solutions, ready-to-send messages, and ongoing support.',
      starterLabel: 'Quick examples (tap to try or write your own below):',
      placeholder: "Apni problem seedha likho (e.g., 'Mera dost ek hafte se reply nahi kar raha, kya karun?') ya chat paste karo...",
      submitBtn: 'Understand & Get Solution',
      loadingBtn: 'Understanding...',
      solutionTitle: 'Psychology-Backed Solution',
      readyRepliesTitle: 'Ready-to-Send Messages You Can Use Now',
      followUpLabel: 'Ask a Follow-Up or Share What Happened Next',
      followUpBtn: 'Get Solution',
    },
    modes: {
      romanticTitle: 'Romantic Mode ❤️',
      romanticSubtitle: 'Sweet, natural, and respectful messages for love, crushes, and special milestones.',
      funnyTitle: 'Funny Mode 😂',
      funnySubtitle: 'Friendly banter, witty comebacks, and playful humor that keeps things respectful.',
      detailsLabel: 'Personalize with Optional Details',
      detailsPlaceholder: 'e.g., Their name/nickname, inside joke, or what they just texted...',
      languageLabel: 'Language',
      selectedLabel: 'Selected:',
      generateBtn: 'Generate Suggestions',
      generatingBtn: 'Generating...',
      tipPrefix: 'Tip:',
    },
    problemSolver: {
      title: "Relationship Problems? Let's Understand Together.",
      subtitle: 'Healthy perspective, grounded possibilities, and dignified message suggestions—never mind-games or false guarantees.',
      chooseLabel: 'Choose Your Situation (20 Guided Scenarios)',
      detailsLabel: 'Share What Happened (Optional)',
      detailsPlaceholder: 'Briefly share recent messages or context (or tap Speak) so suggestions fit your exact moment...',
      languageLabel: 'Message Language',
      selectedLabel: 'Selected:',
      submitBtn: 'Understand & Suggest',
      loadingBtn: 'Understanding...',
      contextTitle: 'Understanding the Context',
      explanationsTitle: 'Possible Explanations (Not Facts)',
      approachTitle: 'Recommended Approach',
      avoidTitle: 'What to Avoid Saying',
      suggestionsTitle: '3 Personalized Message Suggestions',
      nextStepTitle: 'One Healthy Next Step',
    },
    screenshot: {
      title: 'Chat Screenshot Analyzer',
      subtitle: 'Upload a chat screenshot (JPG, JPEG, PNG), review & edit the extracted text, then generate personalized replies.',
      privacyTitle: 'Privacy Protection Reminder',
      privacyDesc: 'Upload only conversations you are authorized to share. Crop or blur names and numbers beforehand—screenshots are never stored.',
      uploadTitle: 'Click to Upload Chat Screenshot',
      uploadHint: 'JPG, JPEG, or PNG up to 10MB',
      extractBtn: 'Extract Conversation',
      extractingBtn: 'Reading Screenshot...',
      extractedTitle: 'Extracted Conversation (Editable)',
      extractedHint: 'Verify speaker order and remove any private names or numbers before generating replies.',
      extractedPlaceholder: "Upload a screenshot and click 'Extract Conversation' to see chronological messages here...",
      discardBtn: 'Discard Image Preview',
      sendToStudioBtn: 'Generate Replies from Text',
    },
    history: {
      title: 'Conversation History',
      subtitle: 'Private archive of your past conversations and AI reply sets.',
      searchPlaceholder: 'Search history...',
      exportBtn: 'Export (.md)',
      exportingBtn: 'Exporting...',
      emptyTitle: 'No history found',
      emptyDesc: 'Your generated conversations will appear here.',
      savedTitle: 'Saved Replies',
      savedSubtitle: 'Your favorite lines organized by conversation tone.',
      savedSearchPlaceholder: 'Search saved replies...',
      savedEmptyTitle: 'No saved replies',
      savedEmptyDesc: 'Tap "Save" on any AI reply to organize it here.',
    },
    profile: {
      title: 'My Profile & Settings',
      subtitle: 'Manage your language defaults, appearance, AI usage, and privacy controls.',
      detailsTitle: 'Personal Details & Preferences',
      fullNameLabel: 'Full Name',
      emailLabel: 'Email Address',
      defaultLangLabel: 'Default Reply Language',
      themeLabel: 'Theme Preference',
      savePrefsBtn: 'Save Preferences',
      usageTitle: 'AI Usage & Plan',
      currentPlan: 'Current Plan',
      remainingToday: 'Remaining Today',
      dailyAllowance: 'Daily Allowance',
      lifetimeReplies: 'Lifetime Replies',
      securityTitle: 'Security & Password',
      feedbackTitle: 'Send Feedback to ReplyWala Team',
      submitFeedbackBtn: 'Submit Feedback',
      deleteTitle: 'Privacy & Account Deletion',
      deleteBtn: 'Delete My Account',
    },
    common: {
      copy: 'Copy',
      copied: 'Copied',
      save: 'Save',
      saved: 'Saved',
      remove: 'Remove',
      cancel: 'Cancel',
      creditsLeft: 'credits left',
    },
    auth: {
      backHome: 'Back to ReplyWala',
      loginTitle: 'Welcome Back',
      loginSubtitle: 'Sign in to access your AI reply studio and saved chats.',
      signupTitle: 'Create Your Account',
      signupSubtitle: '100% private. Start crafting better, calmer replies today.',
      googleBtn: 'Continue with Google',
      emailLabel: 'Email Address',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Confirm Password',
      fullNameLabel: 'Full Name',
      rememberMe: 'Remember me',
      forgotPassword: 'Forgot password?',
      signInBtn: 'Sign In',
      createAccountBtn: 'Create Account',
      newHere: 'New to ReplyWala?',
      alreadyAccount: 'Already have an account?',
      createOne: 'Create an account',
      signInLink: 'Sign in',
    },
  },
};

export const PRIMARY_LANGUAGES: LanguageOption[] = ['Hinglish', 'Hindi', 'English'];

export const REGIONAL_LANGUAGES: LanguageOption[] = [
  'Marathi',
  'Gujarati',
  'Punjabi',
  'Bengali',
  'Tamil',
  'Telugu',
  'Kannada',
  'Malayalam',
];

export const ALL_LANGUAGES: LanguageOption[] = [
  ...PRIMARY_LANGUAGES,
  ...REGIONAL_LANGUAGES,
];

export const LANGUAGE_CHOICES: Array<{
  value: LanguageOption;
  shortLabel: string;
  nativeLabel: string;
}> = [
  { value: 'Hinglish', shortLabel: 'Hinglish', nativeLabel: 'Hinglish (हिं + Eng)' },
  { value: 'Hindi', shortLabel: 'हिंदी', nativeLabel: 'Hindi (हिन्दी)' },
  { value: 'English', shortLabel: 'English', nativeLabel: 'English' },
  { value: 'Marathi', shortLabel: 'मराठी', nativeLabel: 'Marathi (मराठी)' },
  { value: 'Gujarati', shortLabel: 'ગુજરાતી', nativeLabel: 'Gujarati (ગુજરાતી)' },
  { value: 'Punjabi', shortLabel: 'ਪੰਜਾਬੀ', nativeLabel: 'Punjabi (ਪੰਜਾਬੀ)' },
  { value: 'Bengali', shortLabel: 'বাংলা', nativeLabel: 'Bengali (বাংলা)' },
  { value: 'Tamil', shortLabel: 'தமிழ்', nativeLabel: 'Tamil (தமிழ்)' },
  { value: 'Telugu', shortLabel: 'తెలుగు', nativeLabel: 'Telugu (తెలుగు)' },
  { value: 'Kannada', shortLabel: 'ಕನ್ನಡ', nativeLabel: 'Kannada (ಕನ್ನಡ)' },
  { value: 'Malayalam', shortLabel: 'മലയാളം', nativeLabel: 'Malayalam (മലയാളം)' },
];

export function isValidLanguageOption(val: string | null): val is LanguageOption {
  return Boolean(val && (ALL_LANGUAGES as string[]).includes(val));
}

export function getAppStrings(language: LanguageOption): AppStrings {
  if (language === 'Hindi') return TRANSLATIONS.Hindi;
  if (language === 'Hinglish') return TRANSLATIONS.Hinglish;
  if (language === 'English') return TRANSLATIONS.English;
  return REGIONAL_TRANSLATIONS[language] ?? TRANSLATIONS.Hinglish;
}

const LANGUAGE_HTML_CODES: Record<LanguageOption, string> = {
  Hinglish: 'en-IN',
  Hindi: 'hi',
  English: 'en',
  Marathi: 'mr',
  Gujarati: 'gu',
  Punjabi: 'pa',
  Bengali: 'bn',
  Tamil: 'ta',
  Telugu: 'te',
  Kannada: 'kn',
  Malayalam: 'ml',
};

export function getLanguageHtmlCode(language: LanguageOption): string {
  return LANGUAGE_HTML_CODES[language] || 'en-IN';
}

export interface LocalizedUiExtras {
  back: string;
  upgradePro: string;
  rechargePro: string;
  viewProPlans: string;
  referShort: string;
  mindsetRead: string;
  whenToSend: string;
  mistakeBlocker: string;
  whatNotToSend: string;
  whatsNextTitle: string;
  whatsNextSub: string;
  bestWhen: string;
  preview: string;
  hide: string;
  rehearse: string;
  regenerate: string;
  shorterLine: string;
  moreRomantic: string;
  moreWitty: string;
  higherConfidence: string;
  platformLabel: string;
  toneLabels: {
    romantic: { title: string; subtitle: string };
    funny: { title: string; subtitle: string };
    emotional: { title: string; subtitle: string };
    smart: { title: string; subtitle: string };
  };
  urbanStarters: Array<{
    id: string;
    label: string;
    platform: string;
    situation: string;
    lastSender: 'Them' | 'Me' | 'Both';
    text: string;
  }>;
}

export const PLATFORM_VIBE_OPTIONS = [
  'WhatsApp Chat',
  'Instagram Story / DM',
  'Bumble / Hinge / Dating App',
  'Phone / Relationship Talk',
  'Office / College Crush',
] as const;

const UI_EXTRAS: Record<LanguageOption, LocalizedUiExtras> = {
  Hinglish: {
    back: 'Back',
    upgradePro: 'Upgrade to Pro',
    rechargePro: 'Recharge / Pro',
    viewProPlans: 'View Pro Plans',
    referShort: 'Refer & Earn (+5)',
    mindsetRead: 'Mindset Read',
    whenToSend: 'Kab & Kaise Bhejein',
    mistakeBlocker: 'Galti Mat Karna',
    whatNotToSend: 'Abhi yeh bilkul mat bhejna',
    whatsNextTitle: 'Iske Baad Kya Hoga? (2nd-Message Playbook)',
    whatsNextSub: 'Saamne wale ke agle reply ke liye pehle se ready rahein.',
    bestWhen: 'Best kab hai:',
    preview: 'Preview',
    hide: 'Chhupayein',
    rehearse: 'Check Draft',
    regenerate: 'Naye Options',
    shorterLine: 'Chhota (1 Line)',
    moreRomantic: 'Thoda Romantic',
    moreWitty: 'Thoda Funny/Witty',
    higherConfidence: 'High Confidence',
    platformLabel: 'Kahan Baat Ho Rahi Hai?',
    toneLabels: {
      romantic: { title: 'Romantic ❤️', subtitle: 'Dil se, warm aur attractive' },
      funny: { title: 'Funny 😂', subtitle: 'Masti aur smart banter' },
      emotional: { title: 'Emotional 🥺', subtitle: 'Apnapan aur caring andaaz' },
      smart: { title: 'Smart & Mature 🧠', subtitle: 'Confident aur self-respect wala' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG Story Rizz',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'Unhone Instagram par apni cafe / coffee ya sunset photo story par lagayi hai — boring "Looking nice" ke bina ek smooth, witty first reply chahiye.',
      },
      {
        id: 'dating-opener',
        label: 'Hinge / Bumble 1st Msg',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'Abhi Bumble/Hinge par match hua hai. Unki profile mein travel, chai aur music likha hai — bina boring interview wale "Hey kaise ho" ke best 1st message kya bhejun?',
      },
      {
        id: 'dry-hmm',
        label: 'Dry "Hmm / Okay" Tod',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'Me: Aaj poora din meeting mein nikal gaya, tumhara din kaisa tha? | Them: Hmm okay — Ab is dry reply ko masti aur confidence se kaise revive karun?',
      },
      {
        id: 'seen-ghost',
        label: 'Seen / 48hr Ghosting',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: '2 din pehle achi baat ho rahi thi par ab message seen karke chhod diya hai — bina needy ya angry lage smooth check-in ya dignity wala message chahiye.',
      },
      {
        id: 'mixed-signals',
        label: 'Mixed Signals Clarity',
        platform: 'WhatsApp Chat',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'Kabhi bahut pyaar se roz call/text karte hain, aur achanak 2 din gayab ho jaate hain. Seedhi, confident aur shant baat kaise karun?',
      },
      {
        id: 'ego-sorry',
        label: 'Fight Ke Baad Sorry',
        platform: 'Phone / Relationship Talk',
        situation: 'Saying sorry sincerely',
        lastSender: 'Both',
        text: 'Kal text par humari galatfehmi mein behas ho gayi. Main ego side rakhkar dil se baat sambhalna aur call par lane ka message bhejna chahta/chahti hun.',
      },
      {
        id: 'shaadi-boundary',
        label: 'Family / Shaadi Stress',
        platform: 'Phone / Relationship Talk',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'Partner ya gharwale shaadi aur timeline ko lekar bahut pressure daal rahe hain — bina relation todne ya lade pyar se boundary kaise set karun?',
      },
    ],
  },
  Hindi: {
    back: 'वापस',
    upgradePro: 'प्रो प्लान लें',
    rechargePro: 'रिचार्ज / प्रो प्लान',
    viewProPlans: 'प्रो प्लान्स देखें',
    referShort: 'रेफ़र और कमाएं (+5)',
    mindsetRead: 'मनस्थिति की समझ',
    whenToSend: 'कब और कैसे भेजें',
    mistakeBlocker: 'इस गलती से बचें',
    whatNotToSend: 'अभी यह बिल्कुल न भेजें',
    whatsNextTitle: 'आगे क्या हो सकता है? (अगला संदेश)',
    whatsNextSub: 'सामने वाले के अगले जवाब के लिए पहले से तैयार रहें।',
    bestWhen: 'कब बेहतर है:',
    preview: 'प्रीव्यू',
    hide: 'छुपाएं',
    rehearse: 'जांचें',
    regenerate: 'नए विकल्प',
    shorterLine: 'छोटा (1 लाइन)',
    moreRomantic: 'और रोमांटिक',
    moreWitty: 'थोड़ा मज़ाकिया',
    higherConfidence: 'आत्मविश्वास भरा',
    platformLabel: 'बातचीत कहाँ हो रही है?',
    toneLabels: {
      romantic: { title: 'रोमांटिक ❤️', subtitle: 'प्यार, अपनापन और आकर्षण' },
      funny: { title: 'फनी 😂', subtitle: 'हल्की मस्ती और हाज़िरजवाबी' },
      emotional: { title: 'भावनात्मक 🥺', subtitle: 'सच्ची परवाह और गहराई' },
      smart: { title: 'समझदार व परिपक्व 🧠', subtitle: 'आत्मसम्मान और स्पष्टता' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'इंस्टा स्टोरी रिप्लाई',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'उन्होंने इंस्टाग्राम पर कॉफी या सूर्यास्त की फोटो स्टोरी पर लगाई है — साधारण तारीफ़ के बजाय कोई आकर्षक और स्वाभाविक पहला जवाब चाहिए।',
      },
      {
        id: 'dating-opener',
        label: 'डेटिंग ऐप पहला संदेश',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'अभी नया मैच हुआ है, उनकी प्रोफ़ाइल में घूमना और संगीत लिखा है — बोरिंग "कैसे हो" की जगह दिलचस्प पहला संदेश लिखें।',
      },
      {
        id: 'dry-hmm',
        label: 'सूखे "हम्म/ओके" का तोड़',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'मैं: आज काम बहुत था, आपका दिन कैसा रहा? | सामने से: "हम्म ठीक" — बिना चिड़चिड़ा हुए बातचीत को फिर से मज़ेदार कैसे बनाएं?',
      },
      {
        id: 'seen-ghost',
        label: 'सीन करके छोड़ दिया',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'दो दिन से अच्छा संदेश भेजने के बाद उन्होंने Seen करके जवाब नहीं दिया — बिना घबराए या गिड़गिड़ाए आत्मसम्मान वाला संदेश चाहिए।',
      },
      {
        id: 'mixed-signals',
        label: 'मिश्रित संकेत (Mixed Signals)',
        platform: 'WhatsApp Chat',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'कभी बहुत प्यार से बात करते हैं और फिर अचानक दो दिन गायब हो जाते हैं। शांति और आत्मविश्वास से इस बारे में कैसे पूछें?',
      },
      {
        id: 'ego-sorry',
        label: 'झगड़े के बाद सच्ची माफ़ी',
        platform: 'Phone / Relationship Talk',
        situation: 'Saying sorry sincerely',
        lastSender: 'Both',
        text: 'कल चैट पर गलतफहमी में बहस हो गई। बिना अहंकार के दिल से बात संभालने और शांत कॉल के लिए संदेश लिखें।',
      },
      {
        id: 'shaadi-boundary',
        label: 'परिवार व शादी का दबाव',
        platform: 'Phone / Relationship Talk',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'घरवाले या पार्टनर शादी की समय-सीमा को लेकर दबाव डाल रहे हैं — सम्मान और प्यार के साथ अपनी सीमा कैसे रखें?',
      },
    ],
  },
  English: {
    back: 'Back',
    upgradePro: 'Upgrade to Pro',
    rechargePro: 'Recharge / Upgrade Pro',
    viewProPlans: 'View Pro Plans',
    referShort: 'Refer & Earn (+5)',
    mindsetRead: 'Mindset Read',
    whenToSend: 'When & How to Send',
    mistakeBlocker: 'Mistake Blocker',
    whatNotToSend: 'What NOT to send right now',
    whatsNextTitle: 'What Happens Next? (Your 2nd-Message Playbook)',
    whatsNextSub: 'Stay ready for their next reply so you never freeze up mid-conversation.',
    bestWhen: 'Best when:',
    preview: 'Preview',
    hide: 'Hide',
    rehearse: 'Rehearse',
    regenerate: 'Regenerate',
    shorterLine: 'Shorter (1 Line)',
    moreRomantic: 'More Romantic',
    moreWitty: 'More Witty',
    higherConfidence: 'Higher Confidence',
    platformLabel: 'Where Are You Chatting?',
    toneLabels: {
      romantic: { title: 'Romantic ❤️', subtitle: 'Warm, magnetic & respectful' },
      funny: { title: 'Funny 😂', subtitle: 'Lighthearted & playfully witty' },
      emotional: { title: 'Emotional 🥺', subtitle: 'Sincere, caring & grounded' },
      smart: { title: 'Smart & Mature 🧠', subtitle: 'High-value & clear boundaries' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG Story Rizz',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'They posted a cafe, pet, or sunset Instagram story. Help me send a witty, smooth reply focused on the vibe instead of a generic "Nice pic".',
      },
      {
        id: 'dating-opener',
        label: 'Bumble / Hinge Opener',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'We just matched and their bio mentions chai, road trips, and playlists. Give me a playful, non-interview first message that invites a fun reply.',
      },
      {
        id: 'dry-hmm',
        label: 'Fix Dry "Hmm / Ok"',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'Me: Work kept me super busy today, how was yours? | Them: Hmm ok. — How do I revive this flat thread playfully without sounding desperate?',
      },
      {
        id: 'seen-ghost',
        label: 'Seen / 48hr Silence',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'We had a great chat two days ago and then they left my last message on seen. Give me a calm, high-self-respect check-in or graceful closure.',
      },
      {
        id: 'mixed-signals',
        label: 'Mixed Signals Talk',
        platform: 'WhatsApp Chat',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'They are super warm one day and distant the next two days. How do I ask for clarity calmly without drama or over-explaining?',
      },
      {
        id: 'ego-sorry',
        label: 'Ego-Free Apology',
        platform: 'Phone / Relationship Talk',
        situation: 'Saying sorry sincerely',
        lastSender: 'Both',
        text: 'We had a silly misunderstanding over WhatsApp last night. Write an accountable message that drops ego and suggests a calm voice call.',
      },
      {
        id: 'shaadi-boundary',
        label: 'Marriage / Family Pressure',
        platform: 'Phone / Relationship Talk',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'Family or partner is rushing shaadi/commitment timelines and it is causing anxiety. Help me communicate a warm, honest boundary.',
      },
    ],
  },
  Marathi: {
    back: 'मागे',
    upgradePro: 'प्रो अपग्रेड करा',
    rechargePro: 'रिचार्ज / प्रो प्लान',
    viewProPlans: 'प्रो प्लान्स पहा',
    referShort: 'रेफर आणि कमवा (+5)',
    mindsetRead: 'मनःस्थिती वाचन',
    whenToSend: 'कधी आणि कसे पाठवावे',
    mistakeBlocker: 'ही चूक टाळा',
    whatNotToSend: 'सध्या हे अजिबात पाठवू नका',
    whatsNextTitle: 'पुढे काय होईल? (पुढचा तयार मेसेज)',
    whatsNextSub: 'समोरच्याच्या पुढच्या रिप्लायसाठी आधीच तयार राहा.',
    bestWhen: 'कधी वापरावे:',
    preview: 'प्रीव्ह्यू',
    hide: 'लपवा',
    rehearse: 'तपासा',
    regenerate: 'नवीन पर्याय',
    shorterLine: 'छोटा (१ ओळ)',
    moreRomantic: 'अधिक रोमँटिक',
    moreWitty: 'थोडं गमतीशीर',
    higherConfidence: 'आत्मविश्वासाने',
    platformLabel: 'संभाषण कुठे सुरू आहे?',
    toneLabels: {
      romantic: { title: 'रोमँटिक ❤️', subtitle: 'गोड, मन जिंकणारा आणि आदरयुक्त' },
      funny: { title: 'मजेदार 😂', subtitle: 'हलकीफुलकी थट्टा आणि स्मार्ट उत्तर' },
      emotional: { title: 'भावनिक 🥺', subtitle: 'मनापासून आणि आपुलकीने भरलेले' },
      smart: { title: 'स्मार्ट व समजूतदार 🧠', subtitle: 'आत्मविश्वास आणि स्पष्टपणा' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG स्टोरी रिझ',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'त्यांनी इंस्टाग्रामवर चहा/कॉफी किंवा सनसेटची स्टोरी टाकली आहे — साध्या "छान फोटो" ऐवजी एक स्मार्ट आणि आपुलकीचा मराठी रिप्लाय हवा आहे.',
      },
      {
        id: 'dating-opener',
        label: 'डेटिंग पहिला मेसेज',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'Bumble/Hinge वर मॅच झाली आहे, त्यांच्या बायोमध्ये भटकंती आणि गाणी आवडतात असं लिहिलंय — रटाळ "कसा आहेस/कशी आहेस" सोडून छान पहिला मेसेज हवा.',
      },
      {
        id: 'dry-hmm',
        label: '"हम्म् / ठीक आहे" चा उतारा',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'मी: आज ऑफिसमध्ये खूप काम होतं, तुझा दिवस कसा गेला? | समोरून: "हम्म् बरं" — गप्पा पुन्हा रंगवण्यासाठी हलकाफुलका मराठी रिप्लाय द्या.',
      },
      {
        id: 'seen-ghost',
        label: 'मेसेज सीन करून शांत',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'दोन दिवस छान बोलल्यावर त्यांनी मेसेज बघून रिप्लाय दिला नाही — लाचार न दिसता स्वाभिमानाने पुन्हा बोलणं सुरू कसं करू?',
      },
      {
        id: 'mixed-signals',
        label: 'गोंधळवणारे सिग्नल्स',
        platform: 'WhatsApp Chat',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'कधी खूप प्रेमाने बोलतात आणि अचानक दोन दिवस गायब होतात. शांतपणे आणि आत्मविश्वासाने नक्की काय चाललंय हे कसं विचारू?',
      },
      {
        id: 'ego-sorry',
        label: 'भांडणानंतर सॉरी',
        platform: 'Phone / Relationship Talk',
        situation: 'Saying sorry sincerely',
        lastSender: 'Both',
        text: 'काल चॅटवर गैरसमजातून वाद झाला. अहंकार बाजूला ठेवून मनापासून माफी मागणारा आणि कॉलवर बोलण्याचा मेसेज लिहा.',
      },
      {
        id: 'shaadi-boundary',
        label: 'लग्न व घरचा ताण',
        platform: 'Phone / Relationship Talk',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'घरचे किंवा पार्टनर लग्नाच्या तारखेसाठी खूप दबाव आणत आहेत — प्रेमाने पण ठामपणे थोडा वेळ मागणारा मेसेज लिहा.',
      },
    ],
  },
  Gujarati: {
    back: 'પાછા',
    upgradePro: 'પ્રો પ્લાન લો',
    rechargePro: 'રિચાર્જ / પ્રો પ્લાન',
    viewProPlans: 'પ્રો પ્લાન્સ જુઓ',
    referShort: 'રેફર અને કમાઓ (+5)',
    mindsetRead: 'મનની સ્થિતિ',
    whenToSend: 'ક્યારે અને કેવી રીતે મોકલવું',
    mistakeBlocker: 'આ ભૂલ ટાળો',
    whatNotToSend: 'અત્યારે આ બિલકુલ ન મોકલશો',
    whatsNextTitle: 'હવે આગળ શું થશે? (બીજો મેસેજ)',
    whatsNextSub: 'સામેવાળાના આગલા જવાબ માટે પહેલેથી તૈયાર રહો.',
    bestWhen: 'ક્યારે યોગ્ય:',
    preview: 'પ્રીવ્યૂ',
    hide: 'છુપાવો',
    rehearse: 'ચકાસો',
    regenerate: 'નવા વિકલ્પો',
    shorterLine: 'ટૂંકો (૧ લાઇન)',
    moreRomantic: 'વધુ રોમેન્ટિક',
    moreWitty: 'થોડું રમૂજી',
    higherConfidence: 'પૂરા આત્મવિશ્વાસથી',
    platformLabel: 'વાતચીત ક્યાં થઈ રહી છે?',
    toneLabels: {
      romantic: { title: 'રોમેન્ટિક ❤️', subtitle: 'મીઠો, દિલ જીતી લે તેવો અંદાજ' },
      funny: { title: 'ફની 😂', subtitle: 'હળવી મજાક અને સ્માર્ટ જવાબ' },
      emotional: { title: 'ભાવનાત્મક 🥺', subtitle: 'સાચી કાળજી અને પ્રેમ' },
      smart: { title: 'સ્માર્ટ અને સમજદાર 🧠', subtitle: 'આત્મસન્માન અને સ્પષ્ટતા' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG સ્ટોરી રિપ્લાય',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'તેમણે ઇન્સ્ટાગ્રામ પર ચા-નાસ્તો કે સનસેટની સ્ટોરી મૂકી છે — સાદા "નાઇસ" ને બદલે સરસ અને રમૂજી ગુજરાતી રિપ્લાય આપો.',
      },
      {
        id: 'dating-opener',
        label: 'ડેટિંગ પહેલો મેસેજ',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'નવી મેચ થઈ છે અને તેમને ટ્રાવેલ અને મ્યુઝિક ગમે છે — બોરિંગ "કેમ છો" વગર સરસ પહેલો ગુજરાતી મેસેજ આપો.',
      },
      {
        id: 'dry-hmm',
        label: '"હમ્મ / ઓકે" નો તોડ',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'મેં લાંબો મેસેજ લખ્યો પણ સામેથી ફક્ત "હમ્મ" આવ્યું — ચીડાયા વગર વાત ફરી રસપ્રદ બનાવતો મેસેજ આપો.',
      },
      {
        id: 'seen-ghost',
        label: 'મેસેજ સીન કરીને મૌન',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'બે દિવસ પહેલા સારી વાત થઈ હતી પણ હવે મેસેજ જોઈને જવાબ નથી આપતા — આત્મસન્માન સાથે વાત શરૂ કરવાનો મેસેજ આપો.',
      },
      {
        id: 'mixed-signals',
        label: 'મિક્સ્ડ સિગ્નલ્સ',
        platform: 'WhatsApp Chat',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'ક્યારેક બહુ પ્રેમથી વાત કરે છે અને પછી અચાનક ગાયબ થઈ જાય છે. શાંતિથી સ્પષ્ટતા કેવી રીતે પૂછવી?',
      },
      {
        id: 'ego-sorry',
        label: 'ઝઘડા પછી માફી',
        platform: 'Phone / Relationship Talk',
        situation: 'Saying sorry sincerely',
        lastSender: 'Both',
        text: 'ગઈકાલે ચેટ પર ગેરસમજમાં બોલાચાલી થઈ ગઈ. ઇગો છોડીને દિલથી મનાવવાનો મેસેજ લખો.',
      },
      {
        id: 'shaadi-boundary',
        label: 'લગ્ન અને પરિવારનું દબાણ',
        platform: 'Phone / Relationship Talk',
        situation: 'Partner is upset',
        lastSender: 'Them',
        text: 'પરિવાર કે પાર્ટનર લગ્નની તારીખ માટે દબાણ કરી રહ્યા છે — પ્રેમ અને આદર સાથે શાંત બાઉન્ડરી કેવી રીતે રાખવી?',
      },
    ],
  },
  Punjabi: {
    back: 'ਪਿੱਛੇ',
    upgradePro: 'ਪ੍ਰੋ ਲਓ',
    rechargePro: 'ਰੀਚਾਰਜ / ਪ੍ਰੋ',
    viewProPlans: 'ਪ੍ਰੋ ਪਲਾਨ ਵੇਖੋ',
    referShort: 'ਰੈਫ਼ਰ ਤੇ ਕਮਾਓ (+5)',
    mindsetRead: 'ਮਨ ਦੀ ਸਮਝ',
    whenToSend: 'ਕਦੋਂ ਤੇ ਕਿਵੇਂ ਭੇਜਣਾ ਹੈ',
    mistakeBlocker: 'ਇਸ ਗਲਤੀ ਤੋਂ ਬਚੋ',
    whatNotToSend: 'ਹੁਣ ਇਹ ਬਿਲਕੁਲ ਨਾ ਭੇਜੋ',
    whatsNextTitle: 'ਅੱਗੇ ਕੀ ਹੋਵੇਗਾ? (ਅਗਲਾ ਮੈਸੇਜ)',
    whatsNextSub: 'ਉਨ੍ਹਾਂ ਦੇ ਅਗਲੇ ਜਵਾਬ ਲਈ ਪਹਿਲਾਂ ਹੀ ਤਿਆਰ ਰਹੋ।',
    bestWhen: 'ਕਦੋਂ ਵਧੀਆ ਹੈ:',
    preview: 'ਪ੍ਰੀਵਿਊ',
    hide: 'ਲੁਕਾਓ',
    rehearse: 'ਜਾਂਚੋ',
    regenerate: 'ਨਵੇਂ ਜਵਾਬ',
    shorterLine: 'ਛੋਟਾ (1 ਲਾਈਨ)',
    moreRomantic: 'ਹੋਰ ਰੋਮਾਂਟਿਕ',
    moreWitty: 'ਥੋੜ੍ਹਾ ਮਜ਼ਾਕੀਆ',
    higherConfidence: 'ਪੂਰੇ ਆਤਮ-ਵਿਸ਼ਵਾਸ ਨਾਲ',
    platformLabel: 'ਗੱਲਬਾਤ ਕਿੱਥੇ ਹੋ ਰਹੀ ਹੈ?',
    toneLabels: {
      romantic: { title: 'ਰੋਮਾਂਟਿਕ ❤️', subtitle: 'ਦਿਲੋਂ, ਮਿੱਠਾ ਅਤੇ ਖ਼ਾਸ' },
      funny: { title: 'ਫ਼ਨੀ 😂', subtitle: 'ਮਸਤੀ ਤੇ ਹਾਸੇ-ਠੱਠੇ ਵਾਲਾ' },
      emotional: { title: 'ਭਾਵਨਾਤਮਕ 🥺', subtitle: 'ਪਿਆਰ ਤੇ ਪਰਵਾਹ ਵਾਲਾ' },
      smart: { title: 'ਸਮਝਦਾਰ ਤੇ ਮੈਚਿਓਰ 🧠', subtitle: 'ਆਤਮ-ਸਨਮਾਨ ਅਤੇ ਸਪਸ਼ਟਤਾ' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG ਸਟੋਰੀ ਰਿਪਲਾਈ',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'ਉਨ੍ਹਾਂ ਨੇ ਇੰਸਟਾਗ੍ਰਾਮ ਉੱਤੇ ਕੌਫ਼ੀ ਜਾਂ ਸਨਸੈੱਟ ਦੀ ਸਟੋਰੀ ਪਾਈ ਹੈ — ਕੋਈ ਵਧੀਆ ਤੇ ਦਿਲਚਸਪ ਪੰਜਾਬੀ ਜਵਾਬ ਦਿਓ।',
      },
      {
        id: 'dating-opener',
        label: 'ਪਹਿਲਾ ਡੇਟਿੰਗ ਮੈਸੇਜ',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'ਨਵਾਂ ਮੈਚ ਹੋਇਆ ਹੈ, ਉਨ੍ਹਾਂ ਨੂੰ ਗਾਣੇ ਅਤੇ ਟਰੈਵਲ ਪਸੰਦ ਹੈ — ਬੋਰਿੰਗ "ਕੀ ਹਾਲ ਹੈ" ਦੀ ਥਾਂ ਕੋਈ ਮਜ਼ੇਦਾਰ ਪਹਿਲਾ ਮੈਸੇਜ ਦੱਸੋ।',
      },
      {
        id: 'dry-hmm',
        label: '"ਹੂੰ / ਠੀਕ" ਦਾ ਤੋੜ',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'ਉਨ੍ਹਾਂ ਨੇ ਸਿਰਫ਼ "ਹੂੰ" ਲਿਖ ਕੇ ਛੱਡ ਦਿੱਤਾ — ਮਜ਼ਾਕ ਤੇ ਆਤਮ-ਵਿਸ਼ਵਾਸ ਨਾਲ ਗੱਲ ਫਿਰ ਕਿਵੇਂ ਤੋਰੀਏ?',
      },
      {
        id: 'seen-ghost',
        label: 'ਸੀਨ ਕਰਕੇ ਚੁੱਪ',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'ਮੈਸੇਜ ਵੇਖ ਕੇ ਦੋ ਦਿਨ ਤੋਂ ਜਵਾਬ ਨਹੀਂ ਆਇਆ — ਬਿਨਾਂ ਗੁੱਸੇ ਜਾਂ ਬੇਚੈਨੀ ਦੇ ਇੱਜ਼ਤ ਵਾਲਾ ਮੈਸੇਜ ਦੱਸੋ।',
      },
    ],
  },
  Bengali: {
    back: 'ফিরে যান',
    upgradePro: 'প্রো নিন',
    rechargePro: 'রিচার্জ / প্রো',
    viewProPlans: 'প্রো প্ল্যান দেখুন',
    referShort: 'রেফার ও আয় (+5)',
    mindsetRead: 'মনের ভাব বুঝুন',
    whenToSend: 'কখন ও কীভাবে পাঠাবেন',
    mistakeBlocker: 'এই ভুল এড়িয়ে চলুন',
    whatNotToSend: 'এখন এটি একদম পাঠাবেন না',
    whatsNextTitle: 'এরপর কী হতে পারে? (পরবর্তী উত্তর)',
    whatsNextSub: 'তাদের পরবর্তী উত্তরের জন্য আগে থেকেই প্রস্তুত থাকুন।',
    bestWhen: 'কখন সেরা:',
    preview: 'প্রিভিউ',
    hide: 'লুকান',
    rehearse: 'যাচাই করুন',
    regenerate: 'নতুন অপশন',
    shorterLine: 'ছোট (১ লাইন)',
    moreRomantic: 'আরও রোমান্টিক',
    moreWitty: 'মজার ছলে',
    higherConfidence: 'আত্মবিশ্বাসী',
    platformLabel: 'কোথায় কথা হচ্ছে?',
    toneLabels: {
      romantic: { title: 'রোমান্টিক ❤️', subtitle: 'আন্তরিক ও হৃদয়ছোঁয়া' },
      funny: { title: 'ফানি 😂', subtitle: 'হালকা রসিকতা ও স্মার্ট উত্তর' },
      emotional: { title: 'আবেগপ্রবণ 🥺', subtitle: 'যত্নশীল ও গভীর' },
      smart: { title: 'স্মার্ট ও পরিণত 🧠', subtitle: 'আত্মসম্মান ও স্পষ্টতা' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG স্টোরি রিপ্লাই',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'তারা ইনস্টাগ্রামে কফি বা বিকেলের সুন্দর স্টোরি দিয়েছে — সাধারণ প্রশংসার বদলে স্মার্ট বাংলা রিপ্লাই দিন।',
      },
      {
        id: 'dating-opener',
        label: 'ডেটিং প্রথম মেসেজ',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'নতুন ম্যাচ হয়েছে, বায়োতে গান ও চায়ের কথা আছে — একঘেয়ে "কেমন আছো" বাদ দিয়ে দারুণ প্রথম মেসেজ দিন।',
      },
      {
        id: 'dry-hmm',
        label: '"হুম / আচ্ছা" এর সমাধান',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'আমি ভালো কথা বললাম কিন্তু উত্তর এল শুধু "হুম" — কথাটা আবার জমানোর মজার মেসেজ দিন।',
      },
      {
        id: 'seen-ghost',
        label: 'সিন করে চুপ',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'মেসেজ সিন করে দুই দিন কোনো উত্তর নেই — আত্মসম্মান বজায় রেখে ভদ্রভাবে কথা শুরু করার মেসেজ দিন।',
      },
    ],
  },
  Tamil: {
    back: 'பின்செல்',
    upgradePro: 'புரோ பெறுக',
    rechargePro: 'ரீசார்ஜ் / புரோ',
    viewProPlans: 'புரோ திட்டங்கள்',
    referShort: 'பகிர்ந்து பெறுக (+5)',
    mindsetRead: 'மனநிலை வாசிப்பு',
    whenToSend: 'எப்போது, எப்படி அனுப்பலாம்',
    mistakeBlocker: 'தவிர்க்க வேண்டிய தவறு',
    whatNotToSend: 'இப்போது இதை அனுப்ப வேண்டாம்',
    whatsNextTitle: 'அடுத்து என்ன நடக்கும்? (அடுத்த பதில்)',
    whatsNextSub: 'அவர்களின் அடுத்த பதிலுக்கு முன்கூட்டியே தயாராக இருங்கள்.',
    bestWhen: 'சிறந்த நேரம்:',
    preview: 'முன்னோட்டம்',
    hide: 'மறை',
    rehearse: 'சரிபார்',
    regenerate: 'புதிய பதில்கள்',
    shorterLine: 'சுருக்கம் (1 வரி)',
    moreRomantic: 'மேலும் ரொமான்டிக்',
    moreWitty: 'கலகலப்பாக',
    higherConfidence: 'தன்னம்பிக்கையுடன்',
    platformLabel: 'எங்கே உரையாடுகிறீர்கள்?',
    toneLabels: {
      romantic: { title: 'ரொமான்டிக் ❤️', subtitle: 'இனிமையான, அன்பான மற்றும் மரியாதையான' },
      funny: { title: 'நகைச்சுவை 😂', subtitle: 'லேசான கிண்டலும் புத்திசாலித்தனமும்' },
      emotional: { title: 'உணர்வுப்பூர்வமான 🥺', subtitle: 'உண்மையான அக்கறை' },
      smart: { title: 'ஸ்மார்ட் & முதிர்ச்சி 🧠', subtitle: 'தன்னம்பிக்கை மற்றும் சுயமரியாதை' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG ஸ்டோரி பதில்',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'அவர்கள் இன்ஸ்டாகிராமில் காபி அல்லது சன்செட் ஸ்டோரி போட்டுள்ளார்கள் — சாதாரண "நல்லா இருக்கு" என்பதற்குப் பதிலாக சுவாரசியமான தமிழ் பதில் தாருங்கள்.',
      },
      {
        id: 'dating-opener',
        label: 'முதல் மெசேஜ்',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'புதிய மேட்ச் ஆகியுள்ளது, அவர்களுக்கு இசையும் பயணமும் பிடிக்கும் — சலிப்பில்லாத அழகான முதல் மெசேஜ் தாருங்கள்.',
      },
      {
        id: 'dry-hmm',
        label: '"ம்ம் / சரி" பதிலுக்கு தீர்வு',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'நான் ஆர்வமாக மெசேஜ் அனுப்பியும் "ம்ம்" என்று மட்டும் பதில் வந்தது — உரையாடலை மீண்டும் சுவாரசியமாக்க உதவுங்கள்.',
      },
      {
        id: 'seen-ghost',
        label: 'பார்த்துவிட்டு அமைதி',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'மெசேஜ் பார்த்து 2 நாளாகியும் பதில் இல்லை — சுயமரியாதையுடன் பேசுவதற்கு சரியான மெசேஜ் கொடுங்கள்.',
      },
    ],
  },
  Telugu: {
    back: 'వెనక్కి',
    upgradePro: 'ప్రో తీసుకోండి',
    rechargePro: 'రీఛార్జ్ / ప్రో',
    viewProPlans: 'ప్రో ప్లాన్లు చూడండి',
    referShort: 'రిఫర్ & పొందండి (+5)',
    mindsetRead: 'మనసు అంచనా',
    whenToSend: 'ఎప్పుడు, ఎలా పంపాలి',
    mistakeBlocker: 'ఈ పొరపాటు చేయకండి',
    whatNotToSend: 'ఇప్పుడు ఇది అస్సలు పంపకండి',
    whatsNextTitle: 'తర్వాత ఏమవుతుంది? (తదుపరి రిప్లై)',
    whatsNextSub: 'వారి తర్వాతి మెసేజ్‌కి ముందే సిద్ధంగా ఉండండి.',
    bestWhen: 'ఎప్పుడు బెస్ట్:',
    preview: 'ప్రివ్యూ',
    hide: 'దాచు',
    rehearse: 'చెక్ చేయి',
    regenerate: 'కొత్త ఆప్షన్లు',
    shorterLine: 'చిన్నది (1 లైన్)',
    moreRomantic: 'మరింత రొమాంటిక్',
    moreWitty: 'సరదాగా',
    higherConfidence: 'ఆత్మవిశ్వాసంతో',
    platformLabel: 'ఎక్కడ చాట్ చేస్తున్నారు?',
    toneLabels: {
      romantic: { title: 'రొమాంటిక్ ❤️', subtitle: 'ఆత్మీయంగా, మధురంగా' },
      funny: { title: 'ఫన్నీ 😂', subtitle: 'చమత్కారం మరియు సరదా' },
      emotional: { title: 'భావోద్వేగం 🥺', subtitle: 'నిజమైన ప్రేమ మరియు కేర్' },
      smart: { title: 'స్మార్ట్ & మెచ్యూర్ 🧠', subtitle: 'ఆత్మవిశ్వాసం మరియు గౌరవం' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG స్టోరీ రిప్లై',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'వారు ఇన్‌స్టాలో కాఫీ లేదా సన్‌సెట్ స్టోరీ పెట్టారు — సాధారణ "నైస్" కాకుండా చలాకీగా తెలుగులో మొదటి రిప్లై ఇవ్వండి.',
      },
      {
        id: 'dating-opener',
        label: 'మొదటి డేటింగ్ మెసేజ్',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'కొత్త మ్యాచ్ వచ్చింది, వారికి సంగీతం మరియు ట్రావెల్ ఇష్టం — ఆసక్తికరమైన మొదటి తెలుగు మెసేజ్ రాయండి.',
      },
      {
        id: 'dry-hmm',
        label: '"హ్మ్ / ఓకే" కి రిప్లై',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'నేను బాగా మాట్లాడినా వారు "హ్మ్" అని మాత్రమే పంపారు — చాట్‌ను మళ్ళీ సరదాగా మార్చే రిప్లై ఇవ్వండి.',
      },
      {
        id: 'seen-ghost',
        label: 'సీన్ చేసి మౌనం',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'మెసేజ్ చూసి రెండు రోజులుగా రిప్లై లేదు — ఆత్మగౌరవంతో కూడిన కూల్ మెసేజ్ ఇవ్వండి.',
      },
    ],
  },
  Kannada: {
    back: 'ಹಿಂದಕ್ಕೆ',
    upgradePro: 'ಪ್ರೋ ಪಡೆಯಿರಿ',
    rechargePro: 'ರೀಚಾರ್ಜ್ / ಪ್ರೋ',
    viewProPlans: 'ಪ್ರೋ ಪ್ಲಾನ್ ನೋಡಿ',
    referShort: 'ರೆಫರ್ ಮಾಡಿ (+5)',
    mindsetRead: 'ಮನಸ್ಥಿತಿ ಗ್ರಹಿಕೆ',
    whenToSend: 'ಯಾವಾಗ ಮತ್ತು ಹೇಗೆ ಕಳುಹಿಸಬೇಕು',
    mistakeBlocker: 'ಈ ತಪ್ಪು ಮಾಡಬೇಡಿ',
    whatNotToSend: 'ಈಗ ಇದನ್ನು ಖಂಡಿತ ಕಳುಹಿಸಬೇಡಿ',
    whatsNextTitle: 'ಮುಂದೆ ಏನಾಗಬಹುದು? (ಮುಂದಿನ ಉತ್ತರ)',
    whatsNextSub: 'ಅವರ ಮುಂದಿನ ಉತ್ತರಕ್ಕೆ ಮೊದಲೇ ಸಿದ್ಧರಾಗಿರಿ.',
    bestWhen: 'ಯಾವಾಗ ಉತ್ತಮ:',
    preview: 'ಪೂರ್ವವೀಕ್ಷಣೆ',
    hide: 'ಮರೆಮಾಡಿ',
    rehearse: 'ಪರೀಕ್ಷಿಸಿ',
    regenerate: 'ಹೊಸ ಆಯ್ಕೆಗಳು',
    shorterLine: 'ಚಿಕ್ಕದು (1 ಸಾಲು)',
    moreRomantic: 'ಹೆಚ್ಚು ರೊಮ್ಯಾಂಟಿಕ್',
    moreWitty: 'ತಮಾಷೆಯಾಗಿ',
    higherConfidence: 'ಆತ್ಮವಿಶ್ವಾಸದಿಂದ',
    platformLabel: 'ಎಲ್ಲಿ ಚಾಟ್ ಮಾಡುತ್ತಿದ್ದೀರಿ?',
    toneLabels: {
      romantic: { title: 'ರೊಮ್ಯಾಂಟಿಕ್ ❤️', subtitle: 'ಪ್ರೀತಿ ಮತ್ತು ಆಕರ್ಷಕ ಮಾತು' },
      funny: { title: 'ತಮಾಷೆ 😂', subtitle: 'ನಗು ಮತ್ತು ಜಾಣ ಉತ್ತರ' },
      emotional: { title: 'ಭಾವನಾತ್ಮಕ 🥺', subtitle: 'ನಿಜವಾದ ಕಾಳಜಿ' },
      smart: { title: 'ಸ್ಮಾರ್ಟ್ & ಪ್ರಬುದ್ಧ 🧠', subtitle: 'ಸ್ವಾಭಿಮಾನ ಮತ್ತು ಸ್ಪಷ್ಟತೆ' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG ಸ್ಟೋರಿ ರಿಪ್ಲೈ',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'ಅವರು ಇನ್‌ಸ್ಟಾದಲ್ಲಿ ಕಾಫಿ ಅಥವಾ ಸನ್‌ಸೆಟ್ ಸ್ಟೋರಿ ಹಾಕಿದ್ದಾರೆ — ಆಕರ್ಷಕವಾದ ಕನ್ನಡ ರಿಪ್ಲೈ ಕೊಡಿ.',
      },
      {
        id: 'dating-opener',
        label: 'ಮೊದಲ ಮೆಸೇಜ್',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'ಹೊಸ ಮ್ಯಾಚ್ ಆಗಿದೆ, ಅವರಿಗೆ ಸಂಗೀತ ಮತ್ತು ಪ್ರವಾಸ ಇಷ್ಟ — ಬೋರಿಂಗ್ ಅಲ್ಲದ ಮೊದಲ ಕನ್ನಡ ಮೆಸೇಜ್ ಕೊಡಿ.',
      },
      {
        id: 'dry-hmm',
        label: '"ಹ್ಮ್ / ಸರಿ" ಗೆ ಉತ್ತರ',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'ಅವರು ಬರೀ "ಹ್ಮ್" ಅಂತ ಕಳುಹಿಸಿದ್ದಾರೆ — ಮಾತನ್ನು ಮತ್ತೆ ಚೆನ್ನಾಗಿ ಮುಂದುವರಿಸಲು ಸಹಾಯ ಮಾಡಿ.',
      },
      {
        id: 'seen-ghost',
        label: 'ಸೀನ್ ಮಾಡಿ ಮೌನ',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'ಮೆಸೇಜ್ ನೋಡಿ 2 ದಿನದಿಂದ ಉತ್ತರಿಸಿಲ್ಲ — ಸ್ವಾಭಿಮಾನದೊಂದಿಗೆ ಶಾಂತವಾದ ಮೆಸೇಜ್ ಕೊಡಿ.',
      },
    ],
  },
  Malayalam: {
    back: 'തിരികെ',
    upgradePro: 'പ്രോ എടുക്കുക',
    rechargePro: 'റീചാർജ് / പ്രോ',
    viewProPlans: 'പ്രോ പ്ലാനുകൾ',
    referShort: 'റഫർ & നേടുക (+5)',
    mindsetRead: 'മനസ്സ് വായിക്കാം',
    whenToSend: 'എപ്പോൾ, എങ്ങനെ അയക്കാം',
    mistakeBlocker: 'ഈ തെറ്റ് ഒഴിവാക്കുക',
    whatNotToSend: 'ഇപ്പോൾ ഇത് അയക്കരുത്',
    whatsNextTitle: 'അടുത്തത് എന്ത്? (അടുത്ത മറുപടി)',
    whatsNextSub: 'അവരുടെ അടുത്ത മറുപടിക്കായി നേരത്തെ തയ്യാറാകൂ.',
    bestWhen: 'എപ്പോൾ മികച്ചത്:',
    preview: 'പ്രിവ്യൂ',
    hide: 'മറയ്ക്കുക',
    rehearse: 'പരിശോധിക്കുക',
    regenerate: 'പുതിയവ',
    shorterLine: 'ചെറുത് (1 വരി)',
    moreRomantic: 'കൂടുതൽ റൊമാന്റിക്',
    moreWitty: 'തമാശയോടെ',
    higherConfidence: 'ആത്മവിശ്വാസത്തോടെ',
    platformLabel: 'എവിടെയാണ് ചാറ്റ് ചെയ്യുന്നത്?',
    toneLabels: {
      romantic: { title: 'റൊമാന്റിക് ❤️', subtitle: 'ഹൃദ്യവും ആകർഷകവുമായത്' },
      funny: { title: 'ഫണ്ണി 😂', subtitle: 'രസകരവും ബുദ്ധിപരവും' },
      emotional: { title: 'വൈകാരികം 🥺', subtitle: 'സ്നേഹവും കരുതലും' },
      smart: { title: 'സ്മാർട്ട് & പക്വത 🧠', subtitle: 'ആത്മവിശ്വാസവും വ്യക്തതയും' },
    },
    urbanStarters: [
      {
        id: 'ig-story',
        label: 'IG സ്റ്റോറി മറുപടി',
        platform: 'Instagram Story / DM',
        situation: 'Talking to my crush',
        lastSender: 'Them',
        text: 'അവർ ഇൻസ്റ്റാഗ്രാമിൽ കാപ്പി അല്ലെങ്കിൽ സൺസെറ്റ് സ്റ്റോറി ഇട്ടിട്ടുണ്ട് — മനോഹരമായ ഒരു മലയാളം മറുപടി നൽകൂ.',
      },
      {
        id: 'dating-opener',
        label: 'ആദ്യ സന്ദേശം',
        platform: 'Bumble / Hinge / Dating App',
        situation: 'Talking to my crush',
        lastSender: 'Me',
        text: 'പുതിയ മാച്ച് ആണ്, അവർക്ക് യാത്രയും സംഗീതവും ഇഷ്ടമാണ് — ബോറടിപ്പിക്കാത്ത ആദ്യ മലയാളം സന്ദേശം നൽകൂ.',
      },
      {
        id: 'dry-hmm',
        label: '"ഹ്മ്മ് / ഓക്കേ" മറുപടി',
        platform: 'WhatsApp Chat',
        situation: 'Awkward silence / dry reply',
        lastSender: 'Them',
        text: 'അവർ "ഹ്മ്മ്" എന്ന് മാത്രം മറുപടി തന്നു — സംസാരം വീണ്ടും രസകരമാക്കാൻ സഹായിക്കൂ.',
      },
      {
        id: 'seen-ghost',
        label: 'സീൻ ആക്കി മൗനം',
        platform: 'WhatsApp Chat',
        situation: 'Reconnecting after a gap',
        lastSender: 'Me',
        text: 'മെസ്സേജ് കണ്ടിട്ട് 2 ദിവസമായി മറുപടിയില്ല — ആത്മാഭിമാനത്തോടെ അയക്കാവുന്ന സന്ദേശം നൽകൂ.',
      },
    ],
  },
};

export function getLocalizedUiExtras(language: LanguageOption): LocalizedUiExtras {
  return UI_EXTRAS[language] || UI_EXTRAS.Hinglish;
}
