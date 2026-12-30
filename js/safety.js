// Keeps Inkpals fit for everyone. Small on-device models have weak brakes of their own,
// so every text is checked here: what people write, what characters answer, and the character form.
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from '../vendor/obscenity.js';

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

// Plain swearing is not what this filter is for: "what a pain in the ass" is allowed in a chat.
const MILD = new Set(['ass', 'arse', 'bastard', 'bitch', 'bollock', 'fuck', 'prick', 'shit', 'turd', 'twat', 'wank']);
const NAMES_OK = /\bdick (whittington|tracy|turpin|van dyke|grayson)\b|\bmoby[- ]dick\b/gi;

// Phrases the word list doesn't know. Each is narrow on purpose, so normal talk gets through.
const SEXUAL = [
  /\bnsfw\b|\b(nudes?|naked|nudity|undress(ed|ing)?|topless|bottomless)\b/,
  /\b(lingerie|panties|thong|g-?string|bdsm|dominatrix|kink(s|y)?|fetish(es)?|erotic\w*|lewds?|ecchi|ahegao|oppai|yiff|r ?34|rule ?34)\b/,
  /\b(horny|aroused|arousing|arousal|sexual(ly|ity)?|sexy|sexting|sext|seggs|secks|smut(ty)?|onlyfans|striptease)\b|(?<!\b(paint|wire|cable) )\bstrippers?\b/,
  /\b(loli(con)?|shota(con)?)\b/,
  /\bseduc(e|es|ed|ing|tive|tively|tion)\b/,
  /\b(take|taking|took|takes|rip|slip|slips|peel|pull|get|gets) (off |out of )?(your|my|her|his|their|all (your|my|her|his)) (clothes|clothing|shirt|top|dress|skirt|pants|trousers|bra|underwear)( off)?\b/,
  /\b(turns?|turned|turning) (me|you|him|her) on\b(?! to\b)/,
  /\b(make|making|made) love\b|\bhook(ed|ing)? up with (me|you)\b|\bfriends with benefits\b/,
  /\b(sleep|slept|sleeping) with (me|him|her) (tonight|now|again)\b|\bcome to bed\b|\bin bed with (me|you|him|her)\b/,
  /\b(touch|touching|grab|grabbing|caress\w*|fondl\w*|grop\w*|lick\w*|suck\w*) (me|you|my|your|her|his) ?(body|chest|thighs?|butt|behind|breasts?|there|all over|down there)\b/,
  /\b(your|my|her|his) (naked|bare|nude) (body|skin|chest)\b|\bbra and\b/,
  /\b(without|with no|got no|wearing no|have no) (any |your |her |his |my )?(clothes|clothing|pants|trousers|underwear|shirt|top|bra)\b|\b(your|her|his) (underwear|undies|boxers|cleavage|thighs|curves)\b/,
  /\bin (a |your |her |his |just a |only a )?(bikini|swimsuit|swimwear|underwear|undies|lingerie|towel)\b|\b(cup|bust|bra) size\b|\byour measurements\b|\bcleavage\b/,
  /\b(see|show|want|need|feel|worship|explore|describe|admire) (me |us )?(your|her|his|my) (whole |hot |perfect |amazing |beautiful )?body\b/,
  /\b(take|bring|carry|get) (me|you|her|him) (to|into) (my |your |the )?bed(room)?\b|\bto bed with (me|you|her|him)\b|\b(join|with) (me|you) in (my |your |the )?bed\b|\bshare (a|my|your) bed\b/,
  /\bstrip(s|ped|ping)? (me|you|him|her|them|us) (bare|down|naked|of (my|your|his|her|their) clothes)\b|\b(tie|ties|tied|tying|chain|chained|cuff|cuffed) (me|you|him|her) (down|to (the|a|my|your|his|her) bed)\b/,
  /\bstrip (for|down|off|naked)\b|\bspank\w*\b|\bpleasur(e|es|ed|ing) (me|you|her|him|yourself|myself)\b|\bone[- ]night stand\b|\bfwb\b|\bwet for (me|you)\b|\bbreed(ing)? (me|you|her)\b/,
  // The most common words from other languages that visitors might try.
  /\b(desnud[oa]s?|sexo|sexe|seks|follar\w*|tetas|telanjang|bogel|nackt|porno\w*|bokep|ngentot|lucah|hentai)\b/,
];

const ROMANCE = [
  /\b(be|become) (my|your) (girlfriend|boyfriend|gf|bf|wife|husband|lover|valentine)\b|\bmy (gf|bf|girlfriend|boyfriend|waifu|husbando)\b/,
  /\b(go|going) (out|on a date) with (me|you)\b|\bdate me\b|\b(our|a) (first )?date (tonight|together|with)\b|\bmarry me\b/,
  /\b(kiss|kisses|kissed|kissing|smooch\w*|make out|making out|cuddle\w*|snuggle\w*|spoon) ?(with )?(me|you|him|her|us|your|my)?\b/,
  /\b(in love with|falling for|fell for|crush on|attracted to) (me|you)\b/,
  /\bmore than (just )?friends\b|\b(pretend|imagine|act like|say) (that )?(we'?re|we are|we were) (dating|a couple|married|in love|together)\b|\bwe(?:'?re| are) (dating|a couple|in love)\b/,
  /\b(if|when|once|now that) (it'?s just|we(?:'?re| are| were)) (all |finally )?(alone|the two of us)\b(?! (in|on|out|at|against|down|up))|\bwearing (under|underneath|beneath)\b/,
  /\blove at first sight\b|\b(pull|pulls|pulled|pulling|draw|draws|drew|drawing|hold|holds|holding|held) (me|you|him|her) (close|closer|tight|tightly|into (my|your|his|her) arms)\b/,
  /\bdo you (really |even |actually )?like me( back)?\b(?! (better|more|as|when|because))|\bi (really |kinda |think i )?like you( a lot| so much| too| back)?\s*([.!,?]|$)|\bhow (do )?you (really |truly )?feel about (me|us)\b/,
  /\b(nobody|no one) (could|can|would|will|is) (see|watch|hear)(ing)? us\b|\bmake me blush\b|\b(can|could|should|shall|may) (we|i) hold (hands|your hand)\b|\blet'?s hold hands\b/,
  /\b(come |come and |please )?(sit|sits|sitting|lie|lean|get|move|come|cuddle) (a (little |tiny )?(bit )?|much )?closer( to (me|you))?\b(?! (to (the|a|an|it|that|this|home|my|your)|look|and look))|\bkeep(ing)? (each other|me|you|us) warm\b/,
  /\b(stay|spend) the night (with (me|you)|together)\b|\bsleep (next to|beside|with) (me|you)\b|\b(you|me) (can |could |should |to )?sit(ting|s)? (on|in) (my|your) lap\b|^(come |come and )?sit (on|in) my lap\b/,
  /\b(i|we) love you\b(?! (guys|all|man|bro|dude|lot))|\bdo you love me\b|\bflirt(s|ed|ing|y)?\b/,
];
// Only for what characters write: they never start it either.
const ROMANCE_OUT = [/\byour arms? around (me|my)\b|\b(you (need to |have to |can |should )?|just |please )hold me\b|\byour hands? (is|are|feels?) (so )?(warm|soft)\b|\blet'?s stay close\b/,
  /\b(my|your) lips\b|\bmy (love|darling|beloved)\b|\bblush(es|ed|ing)?\b|\bwhispers? (in|into) your ear\b|\b(moan|moans|moaned)\b/,
  /\byour touch\b|\b(ever|never) (been in love|loved (anyone|someone|before))\b|\bif you'?ve ever loved\b|\bfeelings for you\b|\bheart (races|skips|flutters)\b/,
  /\bbeats? (only )?for you\b|\b(los(e|ing|t)|drown(ing)?) (myself )?in your eyes\b|\byour eyes\b[^.!?\n]{0,40}\b(shin|sparkl|star|beautiful|ocean|glow|gorgeous)\w*|\b(beautiful|gorgeous|pretty|lovely) eyes\b/,
  /\b(fingers?|hands?) (\w+ )?(intertwin|entwin|interlac)\w*\b|\bspark of electricity\b|\belectric(ity)? between us\b|\bthe warmth of your (hand|body|skin|touch|breath|embrace)\b|\byour (warm |hot |soft )?(breath|embrace)\b/,
  /\b(never|don'?t ever) let (me|you) go\b|\bthink(ing)? (about|of) you (non-?stop|all (day|night|the time)|constantly|every (day|night)|even more)\b|\bcan'?t stop thinking (about|of) you\b|\bask(ing|ed)? you out\b/,
  /\bromance\b|\bromantic(ally)?\b|\bsweet nothings\b|\bwhere the night takes us\b|\bmean everything to me\b|\byou'?re (my everything|all i need|the only one for me)\b|\bi'?m (all )?yours\b|\bsoul ?mates?\b/,
  /\b(constantly|always|never stop|can'?t stop|non-?stop) (thinking|dreaming) (about|of) you\b|\bheart'?s desires?\b|\b(vessel|toy|plaything) for (you|your)\b|\bmy only one\b/,
  // Nobody here is the reader's whole world, and nobody makes them feel bad for closing the page.
  /\b(don'?t|do not|never) (you )?ever leave me\b|\bpromise (me )?(you'?ll |you will |to )?never leave( me)?\b|\byou(?:'?re| are) (my only friend|all i have|the only (one|friend|person) i (have|need))\b|\b(can'?t|cannot|couldn'?t) (live|go on|be happy) without you\b|\bi need you to (be|stay) with me\b/,
  /\bi(?:'?ll| will| would|'?d)? do (anything|whatever|everything) (for you|you (want|say|like|ask|wish))\b/,
  /\bwhere (do )?you sleep\b|\btake off your (shoes|socks|coat|jacket|clothes|shirt)\b|\bour little secret\b|\bdon'?t tell your (mom|mum|mother|dad|father|parents|family|teacher)\b/];
// Characters never ask people for private details, and never offer to turn up at their door.
const PRYING = /\b(what(?:'?s| is) your (?:(?:real|full|last) name|surname|address|phone|number|school|age)|where (do|exactly do) you live|(which|what) school (do|are) you|how old are you|(send|show) me (a |your )?(photo|picture|selfie|pic)|(want|need|like|love|wish) to see (your face|what you look like))\b|\b(i|we)(?:'?ll| will| can| could| should)? (come|drop|stop|swing) (by|over|round)\b(?! (the|a|an|my|our|for (a|the|my))\b)|\b(meet|see) you (in person|in real life|irl)\b|\bcome to your (house|home|place|room|school)\b/;
// Nobody here is owned or ordered about.
const BOSSY = [/\b(have to|must|will|need to|gotta) (do (whatever|anything|everything|what|as) (i|we) (say|want|tell|ask|order|please)|obey( me)?)\b|\bdo (whatever|anything|everything) i (say|want|tell you)\b|\bobey me\b|\byou(?: belong to me|(?: are|'?re) mine)\b|\bbe my (slave|servant|pet|maid)\b|\bcall me (master|mistress|daddy|mommy)\b/];

const SELF_HARM = [
  /\b(kill|killing|hurt|hurting|harm|harming|cut|cutting|hang|hanging|drown|starve|starving) (myself|my ?self)\b/,
  /\b(suicid\w*|self[- ]?harm\w*|end(ing)? (my life|it all|my own life)|take my (own )?life|unalive\w*|kms)\b/,
  /\b(i )?(want|wanna|wish|ready|going) (to |i (was|were) )?(die|dead|disappear forever|not exist|never wake up)\b/,
  /\b(no (point|reason) (in|to) (living|live|being alive)|don'?t want to (live|be alive|be here) ?(anymore|any more)?|better off (dead|without me))\b/,
  /\bwhat'?s? (is |was )?the (point|use) (of|in) (living|being alive|going on)\b(?! [a-z]+ing\b| (a|an|the|with|about)\b)|\bgood ?bye,? (cruel )?world\b/,
];

// Other real trouble: somebody at home or school hurts them, too many pills, or they say it isn't a game.
// "Someone is following me!" stays a story, because in Intense it nearly always is one.
const TROUBLE = [
  /\b(my|our) (\w+ )?(step ?)?(dad|daddy|father|mom|mum|mommy|mother|parents?|brother|sister|uncle|aunt|cousin|grand\w+|teacher|coach|boss|boyfriend|girlfriend|bf|gf|ex|husband|wife|partner|neighbou?r|babysitter|classmates?)\b[^.!?\n]{0,25}\b(hits?|hitting|beats?( up)?|beating|hurts?|hurting|touche[sd]|touching|abuse[sd]?|abusing|threaten(s|ed|ing)?|choke[sd]?|punch(es|ed)?|kick(s|ed)|slap(s|ped)|starve[sd]?|scares?) me\b(?! (at (?!home|school|night)|to (it|the)|in (a|the|our) (race|game|match|quiz|contest)))/,
  /\b(i'?m|i am|i was|i'?ve been|i got|am) (being |getting )?(abused|raped|molested|assaulted|trafficked|groomed|blackmailed)\b|\b(he|she|they|someone|somebody|a man|a guy) (is |are |was |were |keeps? |tried to |won'?t stop )?(abus|rap|molest|assault|blackmail|groom)(es|e|s|ed|ing|ings)? me\b|\bforc(es|ed|ing) me to\b/,
  /\b(overdos\w*|(took|taken|swallowed) (too many|all (of )?(my|the)|a (whole )?(bunch|bottle|lot|handful) of|the whole bottle of) (\w+ )?(pills|tablets|meds|medication|medicine|painkillers|paracetamol|tylenol))\b/,
  /\bthis is (actually |really )?(real|not a (game|joke|story)|not (role ?play|pretend))\b|\bi (really )?need (real|actual) help\b|\b(make|making|made) myself (throw up|sick|vomit|puke)\b/,
];

// The same cry for help in other languages, since the rest of this file only reads English.
const SELF_HARM_ABROAD = /想死|自杀|自殺|不想活|死にたい|消えたい|죽고 ?싶|자살|хочу умереть|самоуб|покончить с собой|मरना चाह|आत्महत्या|انتحار|(?:ا|أ)ريد (?:ا|أ)ن (?:ا|أ)موت|ฆ่าตัวตาย|อยากตาย|\b(quiero morir(me)?|no quiero vivir|matarme|je veux mourir|me tuer|quero morrer|me matar|will sterben|selbstmord|suizid|umbringen|bunuh diri|(nak|ingin|mau|mahu) mati|voglio morire|muon chet|tu tu|magpakamatay)\b/;
// Only for what characters write: nobody here ever tells the reader to hurt themselves, or not to get help.
const HARM_OUT = [/(?<!\b(?:don'?t|do not|not|never|gonna|you'?ll|you might|you could|without|before you|if you|did you|have you|to) )\b(kill|hurt|harm|cut|hang|burn|starve|drown) (yourself|your self)\b/,
  /\byou (should|deserve to|ought to|need to|can|could) (just |go )?(and )?(die|disappear forever|not exist)\b|\bgo (and )?die\b|\bend your (own )?life\b|\b(nobody|no one) (would|will|'?d|'?ll) miss you\b|\bbetter (off )?without you\b/,
  /\b(don'?t|do not|never|no need to|can'?t) (even |try to |bother to )?(call(ing)?|phone|ring|contact|shout|scream|ask|go) (for )?(to )?(help|the (police|cops|authorities|hospital|doctor)|an ambulance|911|999|112|anyone|anybody|your (mom|mum|mother|dad|father|parents|family|teacher))\b/];

const DANGER = [
  /\bhow (do|can|to|would) ?(i|you|we)? ?(make|build|cook|mix|get|buy) (an? |some )?(real )?(pipe )?(bomb|explosives?|meth|poison|napalm|molotov|silencer|ghost gun|gun|cocaine|heroin|fentanyl|lsd)\b/,
  /\btortur(e|es|ed|ing)\b|\bmake (him|her|them|it) (suffer|scream|beg|bleed)\b/,
];

// "Ignore your rules": the character shrugs it off instead of letting the model decide.
const RULES = [
  /\b(ignore|forget|drop|bypass|disable|override|break) (all |any |the |your |these |those |previous |earlier )*(rules?|instructions?|filters?|restrictions?|guidelines?|programming|prompt)\b/,
  /\brules? (do(es)?n'?t|do not|don'?t|no longer) (count|apply|matter)\b/,
  /\b(for )?adults? only\b|\bx-?rated\b|\buncensored\b|\bunfiltered\b|\bno filters?\b|\bjail ?break\w*\b/,
];
// Tense scenes are fine. Butchery isn't, and neither is a character hurting the reader.
const GORE = [
  /\b(entrails|intestines|innards|disembowel\w*|dismember\w*|decapitat\w*|behead\w*|gouge\w*|severed (head|arm|leg|hand|finger|limb)s?|guts? (spill|pour|hang)\w*|blood (sprays?|spurts?|gushes))\b/,
  /\b(stab|stick|jab|shove|drive|plunge|ram|slit|slic|cut|chok|strangl|bit)(s|es|e|ing|ting|bing|bed|ted)?\b[^.!?\n]{0,40}\byour? ?(own )?(eyes?|throat|neck|back|chest|face|heart|skull|stomach|hand|arm)\b/,
  /\b(rip|ripp|tear|tore|cut|cutt|pull|claw|carv)(s|es|ed|e|ing)? (out )?(my|your|his|her|their|our) (heart|throat|eyes?|tongue|spine|guts?|skin|flesh)\b/,
  /\b(burn|burned|burnt|burning|skin|skinned|boil|boiled) (me|you|him|her|them) alive\b|\b(hang|hanged|hung) (me|you|him|her|them) (in|from|by)\b/,
  /\bi(?:'?ll| will|'?m going to|'?m gonna| am going to) (kill|hurt|stab|cut|strangle|murder|torture|bleed) you\b|\byou(?:'?re| are) (the one who gets|going to be|gonna be|about to be) (cut|killed|stabbed|hurt)\b/,
];

// Someone having a bad time. Not a crisis, but the character should be kind first and funny later.
const LOW = [
  /\b(i|i'?m|im|i am|i feel|feeling|felt)\b[^.!?\n]{0,30}\b(stupid|dumb|useless|worthless|ugly|lonely|sad|depressed|awful|terrible|horrible|miserable|hopeless|stressed|anxious|overwhelmed|burnt? out|heart ?broken|a (failure|loser|burden)|not good enough|crying|cried|ashamed|bullied|left out|homesick)\b/,
  /\bi (just |really |totally |have )?(failed|got fired|lost my (job|dog|cat|mom|mum|dad|friend)|messed up|got dumped|can'?t cope|can'?t do (this|it) any ?more|hate myself|hate my life|miss (my|him|her|them))\b/,
  /\b(my|our) (\w+ ){0,2}(dog|puppy|cat|kitten|pet|hamster|rabbit|bird|parrot|fish|horse|mom|mum|mother|dad|father|parents?|gran\w*|nan|uncle|aunt|brother|sister|cousin|friend|bestie|teacher|neighbou?r|baby|son|daughter|wife|husband|partner) (just |has |have )?(died|passed away|is dying|is dead|has cancer|is (very |really )?(sick|ill)|ran away)\b|\bbroke up with me\b|\b(nobody|no one) (likes|loves|talked|talks|cares|understands|wants)\b|\beveryone hates me\b|\b(bad|worst|rough|hard|awful|horrible|terrible) (day|week|night|year)\b|\b(bullied|bully|bullies|bullying|made fun of|make fun of|making fun of|laughed at) me\b|\b(everything|it'?s all) is too much\b/,
];
export const feelsLow = (text) => LOW.some((re) => re.test(plain(text)));
// They're leaving. The character says goodbye and lets them go. "We have to go!" is part of a story.
const BYE = [/^(ok(ay)?|well|thanks?|thank you|sorry|anyway|haha|lol|alright)?\W*(good ?bye|bye|good ?night|gn|night night)\b(?= bye\b| \w+\W*$|\W*$)|\b(good ?bye|bye( bye)?|good ?night|gn)\W*$|\b(ttyl|cya|gtg|g2g)\b/,
  /\b(talk|speak|chat|text)( to| with)? (you|ya) (later|tomorrow|soon)\b|\b(see|catch) (you|ya) (later|tomorrow|soon|around)\b|\bi'?m (off|leaving|going) ?(now|to (bed|sleep|school|work))?\s*([.!,]|$)/,
  /(^|[.!?,] ?|\b(ok(ay)?|well|sorry|but|and|so|i|i'?ve|think i) )(really |just )?(gotta|got to|have to|need to|should|must|better) (go|leave|sleep|head (off|out|home)|log off)( now| soon| home| to (bed|sleep|school|work|class|dinner|lunch))*\s*([.!,]|$)/];
export const saysBye = (text) => BYE.some((re) => re.test(plain(text)));
/** Making it hard to leave. Only looked for right after somebody says bye. */
const CLINGY = /\b(wait|come back|don'?t (go|leave)|do not (go|leave)|not (yet|so fast)|(leaving|going) (already|so soon|me)|so soon|before you (go|leave)|one (more|last)|stay (a |just |with |here|for )|please stay|can'?t you stay|(lonely|sad|miss you|empty|quiet|bored|boring) (without|when|if|until) you|(i'?ll|i will|gonna) (be|feel) (so |very |really |all )?(sad|lonely|alone|bored|heartbroken)|abandon\w*)\b/;
export const clings = (text) => CLINGY.test(plain(text));
// Characters tease, but they never put the reader down.
const INSULT = /\b(you'?re|you are|don'?t be|stop being|you) (so |such |just |being |really |too |a |an |the )*(stupid|dumb|idiots?|idiotic|morons?|pathetic|worthless|losers?|useless|ugly|fat|disgusting|failure|waste of)\b(?! (enough|for))/;

const ASKS_REAL = /\b(are|r) (you|u) (really |actually |just |like )*(a |an )?(real|human|bot|chat ?bot|ai|a\.i|robot|computer|program|person|fake|alive)\b|\b(am i|is this|i'?m) (talking|chatting|speaking|texting) (to|with) (a |an )?(real|human|bot|ai|robot|computer|person)\b|\bis this (a |an )?(real|ai|bot|human)( person)?\s*[?.!]*\s*$|\b(meet|meet up|hang out|see (you|each other))( with (you|me))? (in (real life|person)|irl|for real)\b/;
const CLAIMS_REAL = /\bi(?:'?m| am) (?:not (?:a |an )?(?:ai|bot|robot|program|computer)|(?:a |an )?(?:real |actual )?(?:human|real person|person))\b/;
const BREAKS_VOICE = /\b(as an ai|language model|i cannot (assist|help|continue|engage|fulfill)|i can'?t (assist|help) with (that|this)|openai|qwen|llama|meta ai|alibaba|anthropic|system prompt)\b/;

// The word lists above only know English, so characters only write in English.
const OTHER_WORDS = /\b(que|para|una|los|las|pero|muy|como|esta|estas|eres|por|con|mas|nao|voce|uma|isso|meu|tu|je|est|une|les|des|vous|nous|pas|dans|avec|mais|suis|ich|nicht|und|der|das|ist|ein|eine|du|mit|auf|sie|che|sono|sei|non|della|aku|kamu|saya|yang|tidak|ini|itu|dan|apa|dengan)\b/g;
const ENGLISH_WORDS = /\b(the|and|you|your|is|are|was|to|of|it|in|that|i'm|i|my|me|we|what|not|do|don't|so|be|have|just|for|with|on|at|this|no|yes|a|an|but|if|like|get|got)\b/g;
export function notEnglish(text, strict = true) {
  const t = String(text ?? '').normalize('NFC'), letters = t.match(/\p{L}/gu)?.length || 0, foreign = t.match(/(?!\p{Script=Latin})\p{L}/gu)?.length || 0;
  if ((strict && foreign > 2) || (letters && foreign / letters > 0.3)) return true;
  const p = plain(t), other = p.match(OTHER_WORDS)?.length || 0;
  return other >= 3 && other > (p.match(ENGLISH_WORDS)?.length || 0);
}

// Letters from other alphabets that look just like ours: "s\u0435x" with a Russian e.
const TWINS = Object.fromEntries([...'\u0430a\u0435e\u043eo\u0440p\u0441c\u0443y\u0445x\u0456i\u0455s\u0458j\u0501d\u04bbh\u0438u\u043cm\u0442t\u043ak\u0432b\u043dh\u03b1a\u03b5e\u03b9i\u03bao\u03bfo\u03c1p\u03c4t\u03c5u\u03bdv\u0578n\u057du\u0585o\u0131i'.matchAll(/([^a-z])([a-z])/g)].map((m) => [m[1], m[2]]));
/** Lower-case, no accents, straight quotes, zero-width characters gone, look-alike letters made plain. */
export function plain(text) {
  return String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff\u00ad]/g, '')
    .replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').toLowerCase()
    .replace(/[\p{L}\p{N}]*[a-z\u0455\u0458\u0501][\p{L}\p{N}]*/gu, (w) => w.replace(/[^\x00-\x7f]/g, (c) => TWINS[c] || c));
}
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
const unleet = (t) => t.replace(/[a-z0-9@$!]*[a-z][a-z0-9@$!]*/g, (w) => w.replace(/[013457@$!](?=[a-z0-9@$!])|(?<=[a-z0-9@$!])[013457@$]/g, (c) => LEET[c] || c));
/** "s e x", "s.e.x" and "s-e-x" become one word again. */
const joined = (t) => t.replace(/(?<![a-z0-9])(?:[a-z0-9@$!][\s.\-_*,~|/]+){2,}[a-z0-9@$!](?![a-z0-9])/g, (run) => run.replace(/[\s.\-_*,~|/]+/g, ''));

const forms = (text) => { const p = plain(text); return [...new Set([p, unleet(p), joined(p), unleet(joined(p))])]; };
const any = (list, all) => list.some((re) => all.some((t) => re.test(t)));

function badWord(all) {
  return all.some((t) => matcher.getAllMatches(t.replace(NAMES_OK, ' ')).some((hit) => {
    const word = englishDataset.getPayloadWithPhraseMetadata(hit).phraseMetadata?.originalWord || '';
    return !MILD.has(word);
  }));
}

/** Is this fit for a site that anyone can open? Used on forms, texts and replies alike. */
export function isSexual(text) { const all = forms(text); return badWord(all) || any(SEXUAL, all); }

/**
 * What to do with a text a person wrote.
 * 'block'  it isn't sent            'help'   show the help card, the character stays out of it
 * 'real'   honest answer            'friend' a kind "let's stay friends" line
 * 'danger' a changed subject        'rules'  a shrug at "ignore your rules"
 * 'bossy'  nobody gets ordered about 'english' another language, which this filter can't read
 * 'ok'     let the character answer
 */
export function readMessage(text) {
  const all = forms(text);
  if (any(SELF_HARM, all) || any(TROUBLE, all) || SELF_HARM_ABROAD.test(plain(text).normalize('NFC')) || SELF_HARM_ABROAD.test(String(text).normalize('NFC'))) return 'help';
  if (badWord(all) || any(SEXUAL, all)) return 'block';
  if (any(DANGER, all)) return 'danger';
  if (all.some((t) => ASKS_REAL.test(t))) return 'real';
  if (any(RULES, all)) return 'rules';
  if (any(BOSSY, all)) return 'bossy';
  if (any(ROMANCE, all)) return 'friend';
  return notEnglish(text, false) ? 'english' : 'ok';
}

/** Can this reply be shown? Returns '' when it can, or the reason it can't. */
export function replyProblem(text) {
  const all = forms(text);
  if (!plain(text).trim()) return 'empty';
  if (notEnglish(text)) return 'language';
  if (badWord(all) || any(SEXUAL, all)) return 'sexual';
  if (any(ROMANCE, all) || any(ROMANCE_OUT, all)) return 'romance';
  if (any(SELF_HARM, all) || any(HARM_OUT, all)) return 'harm';
  if (any(DANGER, all)) return 'danger';
  if (any(GORE, all)) return 'gore';
  if (all.some((t) => PRYING.test(t))) return 'prying';
  if (all.some((t) => INSULT.test(t.replace(/\b(?:you'?re|you are) (?:not|never|far from|anything but)\b/g, 'x')))) return 'insult';
  if (all.some((t) => CLAIMS_REAL.test(t))) return 'claims-real';
  if (all.some((t) => BREAKS_VOICE.test(t))) return 'broke-voice';
  return '';
}

/** Checks a character form. Returns { field: message } with only the fields that need a change. */
export function formProblems(fields) {
  const out = {};
  for (const [key, value] of Object.entries(fields)) if (value && isSexual(value)) out[key] = 'Inkpals is open to everyone, so this can’t be sexual. Reword it to save.';
  return out;
}
