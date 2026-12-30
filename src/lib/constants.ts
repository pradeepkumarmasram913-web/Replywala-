import { PricingConfig } from '../types';

export const DEFAULT_PRICING: PricingConfig = {
  freeDailyCredits: 10,
  premiumDailyCredits: 150,
  freePriceInr: 0,
  starter10PriceInr: 10,
  starter10DailyCredits: 25,
  mini49PriceInr: 49,
  mini49DailyCredits: 45,
  weeklyCampusPriceInr: 79,
  weeklyDailyCredits: 60,
  sprint99PriceInr: 99,
  sprint99DailyCredits: 80,
  premiumMonthlyPriceInr: 199,
  premiumYearlyPriceInr: 1499,
  paymentsEnabled: true,
  upiId: '',
  upiPayeeName: 'ReplyWala Pro',
};

export const PLAN_DURATION_DAYS = {
  starter10: 1,
  mini49: 3,
  weekly: 7,
  sprint99: 14,
  monthly: 30,
  yearly: 365,
} as const;

export const PLAN_LABELS = {
  starter10: 'Trial Pass (1 Day)',
  mini49: 'Weekend Pass (3 Days)',
  weekly: 'Campus Pass (7 Days)',
  sprint99: 'Power Pass (14 Days)',
  monthly: 'Pro Monthly',
  yearly: 'Pro Yearly Saver',
} as const;

export const ROMANTIC_CATEGORIES = [
  { id: 'First Love', label: 'First Love', desc: 'Gentle, heartfelt words for someone special' },
  { id: 'Flirting', label: 'Flirting', desc: 'Playful, respectful charm without overdoing it' },
  { id: 'Good Morning Message', label: 'Good Morning Message', desc: 'Warm texts to brighten their morning' },
  { id: 'Good Night Message', label: 'Good Night Message', desc: 'Soft, comforting thoughts before sleep' },
  { id: 'I Miss You', label: 'I Miss You', desc: 'Expressing absence without sounding needy' },
  { id: 'I Love You', label: 'I Love You', desc: 'Sincere ways to express deep affection' },
  { id: 'Birthday Wishes', label: 'Birthday Wishes', desc: 'Memorable, personal birthday notes' },
  { id: 'Anniversary Wishes', label: 'Anniversary Wishes', desc: 'Celebrating milestones together' },
  { id: 'Crush Conversation', label: 'Crush Conversation', desc: 'Natural sparks that keep the chat flowing' },
  { id: 'Cute Compliments', label: 'Cute Compliments', desc: 'Specific, genuine appreciation' },
  { id: 'Apology to Partner', label: 'Apology to Partner', desc: 'Accountable, loving ways to say sorry' },
  { id: 'Missing Someone', label: 'Missing Someone', desc: 'Tender messages when distance feels heavy' },
  { id: 'Long Distance Relationship', label: 'Long Distance Relationship', desc: 'Staying close across miles and time zones' },
];

export const FUNNY_CATEGORIES = [
  { id: 'Funny Comebacks', label: 'Funny Comebacks', desc: 'Clever, good-natured replies that land smoothly' },
  { id: 'Cute Teasing', label: 'Cute Teasing', desc: 'Lighthearted banter for partners and crushes' },
  { id: 'Flirty Jokes', label: 'Flirty Jokes', desc: 'Witty icebreakers with subtle charm' },
  { id: 'Savage but Respectful', label: 'Savage but Respectful', desc: 'Confident humor without crossing boundaries' },
  { id: 'Funny Responses to Hmm', label: 'Funny Responses to "Hmm"', desc: 'Turn dry one-word replies into real conversation' },
  { id: 'Funny Responses to Okay', label: 'Funny Responses to "Okay"', desc: 'Playfully revive a flat chat thread' },
  { id: 'Late Reply Jokes', label: 'Late Reply Jokes', desc: 'Address delayed replies without passive aggression' },
  { id: 'Friendship Banter', label: 'Friendship Banter', desc: 'Classic desi yaari masti for group or bestie chats' },
  { id: 'Meme-style Replies', label: 'Meme-style Replies', desc: 'Relatable pop-culture wit in Hinglish or English' },
  { id: 'Funny Birthday Wishes', label: 'Funny Birthday Wishes', desc: 'Roast-free laughs for their big day' },
];

export const COMPLIMENT_CATEGORIES = [
  { id: 'Crush / Ladki Ki Tarif', label: 'Crush / Ladki Ki Tarif', desc: 'Classy, respectful tarif jo face par smile le aaye' },
  { id: 'Smile & Eyes', label: 'Smile & Eyes', desc: 'Muskaan, aankhon aur positive aura ki pyari tarif' },
  { id: 'Outfit & Look', label: 'Outfit & Look', desc: 'Saree, kurta, dress ya casual style ki genuine tarif' },
  { id: 'Photo / IG Story', label: 'Photo / IG Story', desc: 'DP, reel ya Instagram story ke liye sweet comment' },
  { id: 'Nature & Personality', label: 'Nature & Personality', desc: 'Dil ki achhai, kindness aur calm vibe ki appreciation' },
  { id: 'Voice & Laugh', label: 'Voice & Laugh', desc: 'Awaaz, hasi ya baat karne ke andaaz ki tarif' },
  { id: 'Hard Work & Talent', label: 'Hard Work & Talent', desc: 'Mehnat, skill, cooking, art ya career achievement ki tarif' },
  { id: 'Girlfriend / Wife Special', label: 'Girlfriend / Wife Special', desc: 'Dil se nikli gehri warmth aur appreciation' },
  { id: 'Friend / Bestie Appreciation', label: 'Friend / Bestie Appreciation', desc: 'Sache dost ya bhai/behen ki dil se tarif' },
  { id: 'Parents / Family Respect', label: 'Parents / Family Respect', desc: 'Mummy, Papa, Didi ya Bhai ke liye izzat bhari tarif' },
];

export const COMPLIMENT_FOR_OPTIONS = [
  'Girl / Crush',
  'Girlfriend / Wife',
  'Friend / Bestie',
  'Boyfriend / Husband',
  'Family / Parents',
  'Colleague / Senior',
  'Anyone Special',
];

export const COMPLIMENT_VIBE_OPTIONS = [
  'Sweet & Genuine',
  'Shayari / Poetic',
  'Playful & Cute',
  'Respectful & Classy',
  'Short 1-Liner',
];

export const RELATIONSHIP_SITUATIONS = [
  'Partner is not replying',
  'Seen but no reply',
  'Online but ignoring me',
  'Late replies',
  'Partner is angry',
  'Frequent arguments',
  'Trust issues',
  'Misunderstandings',
  'Jealousy',
  'Long-distance relationship problems',
  'Feeling ignored',
  'Partner says "You have changed."',
  'Partner says "We need to talk."',
  'Breakup situation',
  'Heartbreak',
  'One-sided feelings',
  'Crush is not interested',
  'Difficulty starting a conversation',
  'Feeling emotionally disconnected',
  'Saying sorry after a mistake',
];

export const REPLY_SITUATIONS = [
  'Talking to my crush',
  'Partner is upset',
  'First date follow-up',
  'Friend banter',
  'Awkward silence / dry reply',
  'Long-distance check-in',
  'Making plans to meet',
  'Saying sorry sincerely',
  'Reconnecting after a gap',
  'Casual everyday chat',
];

export const LANDING_EXAMPLES = [
  {
    category: 'Romantic Reply',
    incoming: 'Aaj ka din bahut tiring tha yaar, bas ghar pahunchi hoon.',
    reply: 'Chalo finally ghar toh aa gayi. Ab phone side mein rakho, paani piyo aur thoda rest karo. Raat ko call pe din bhar ki saari thakan sununga.',
    language: 'Hinglish',
  },
  {
    category: 'Funny Reply',
    incoming: 'Hmm',
    reply: 'Itna lamba essay padhne mein mujhe 2 minute lag gaye, thoda chhota likha karo please.',
    language: 'Hinglish',
  },
  {
    category: 'Emotional Reply',
    incoming: 'Mujhe lagta hai hum pehle jaise baat nahi karte ab.',
    reply: 'Tumne yeh share kiya, that really matters to me. Shayad schedule ke chakkar mein gap aa gaya hai, par mere liye humari baat utni hi important hai. Aaj shaam bina distraction ke baat karein?',
    language: 'Hinglish',
  },
  {
    category: 'Smart Reply',
    incoming: 'Sorry kal busy thi, isliye reply nahi kar paayi.',
    reply: 'Bilkul koi baat nahi, work aur life hectic ho jaate hain. Jab free ho tab aaram se batana, we can catch up properly.',
    language: 'Hinglish',
  },
];

export const SAMPLE_TESTIMONIALS = [
  {
    name: 'Ananya Sharma',
    role: 'Product Designer, Bengaluru · Sample User Story',
    avatar: '/src/assets/images/avatar_ananya_1797226921305.jpg',
    quote: 'When my partner and I were in a long-distance phase, I used to freeze whenever texts got tense. ReplyWala helped me slow down and express care clearly in natural Hinglish instead of overthinking for an hour.',
  },
  {
    name: 'Rohan Kulkarni',
    role: 'Software Engineer, Pune · Sample User Story',
    avatar: '/src/assets/images/avatar_rohan_1797226921808.jpg',
    quote: 'I always struggled with dry "hmm" and "okay" replies. Having four different tones side by side makes it easy to pick something that still sounds like me, just calmer and wittier.',
  },
  {
    name: 'Kabir Mehta',
    role: 'MBA Student, Delhi · Sample User Story',
    avatar: '/src/assets/images/avatar_kabir_1797226921937.jpg',
    quote: 'The Conversation Psychology view reminded me not to jump to conclusions from a short reply. It gives grounded options without weird mind games.',
  },
];

export const FAQ_ITEMS = [
  {
    q: 'Does ReplyWala sound natural in Hinglish and Hindi?',
    a: 'Yes. You can switch between Hinglish, simple Hindi in Devanagari script, and natural English anytime—either inside the generator or as your default in Profile settings.',
  },
  {
    q: 'Is my chat screenshot or conversation stored publicly?',
    a: 'Never. Uploaded screenshots are processed immediately to extract text and are never saved on disk or shared with other users. Your saved history and favorites are strictly private to your account.',
  },
  {
    q: 'Can AI read my partner’s mind or guarantee a reply?',
    a: 'No AI can read minds or guarantee how another person will respond. ReplyWala highlights communication possibilities and helps you express yourself respectfully and clearly.',
  },
  {
    q: 'How do daily AI credits work on the Free and Premium plans?',
    a: 'Free accounts receive daily AI credits that reset automatically every day. Premium unlocks higher daily allowances, full screenshot analysis, and expanded saved replies once billing is enabled by administrators.',
  },
];
