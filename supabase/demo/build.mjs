// Builds supabase/demo/add.sql: 50 example profiles with answers, agrees,
// replies and follows, so a new site doesn't look empty. Run with
// `node supabase/demo/build.mjs` after editing the lists below.
//
// The SQL is written for Supabase's SQL Editor: no comments, no apostrophes
// or semicolons inside text (the editor's splitter trips on them).
import { writeFileSync } from "node:fs";

const OUT = new URL("./add.sql", import.meta.url);

// name, role, country, city, languages, bio
const PEOPLE = [
  ["Ka Yan", "Nurse or doctor", "HK", "Sha Tin", "Cantonese, English", "Night-shift nurse. I see what too little sleep does to people."],
  ["Wing", "Teacher", "HK", "Mong Kok", "Cantonese, English, Mandarin", "Secondary school maths teacher for 12 years."],
  ["Mei Ling", "Parent", "HK", "Tuen Mun", "Cantonese", "Mum of two, always looking for cheap healthy dinners."],
  ["Chun Kit", "Student", "HK", "Tseung Kwan O", "Cantonese, English", "Year 2 engineering student. Exams are my whole life right now."],
  ["Hoi Yan", "Worker", "HK", "Kwun Tong", "Cantonese, English", "Office admin. Learning to cook and save at the same time."],
  ["Siu Ming", "Grandparent", "HK", "Yuen Long", "Cantonese, Hakka", "Retired. I grow vegetables on my rooftop and walk every morning."],
  ["Wai Man", "Fisherman", "HK", "Sai Kung", "Cantonese", "Out on the water since I was fifteen."],
  ["Ka Ho", "Worker", "HK", "Tsuen Wan", "Cantonese, English", "Delivery rider. Lots of stairs, lots of rain."],
  ["Pui Shan", "Professor", "HK", "Pok Fu Lam", "Cantonese, English, Mandarin", "I teach public health. I like it when people ask for the evidence."],
  ["Tsz Ching", "Student", "HK", "Tai Po", "Cantonese, English, Japanese", "DSE survivor. Now learning Japanese for fun."],
  ["Man Yee", "Parent", "HK", "Kowloon City", "Cantonese, English", "Working mum. Bedtime is the hardest part of my day."],
  ["Ho Yin", "Teacher", "HK", "Ma On Shan", "Cantonese, English", "PE teacher and weekend hiker."],
  ["Lok Yi", "Student", "HK", "Wan Chai", "Cantonese, English, French", "University student who worries too much and is working on it."],
  ["Kwok Wai", "Farmer", "HK", "Kam Tin", "Cantonese, Hakka", "Third generation farmer in the New Territories."],
  ["Maricel", "Worker", "PH", "Causeway Bay", "Tagalog, English, some Cantonese", "Helper in Hong Kong for 9 years. I cook for a family of five."],
  ["Jocelyn", "Nurse or doctor", "PH", "Kowloon Tong", "Tagalog, English", "Caregiver and trained nurse. Sundays are for friends."],
  ["Rowena", "Parent", "PH", "Quezon City", "Tagalog, English", "Saving for my kids back home, one peso at a time."],
  ["Analyn", "Worker", "PH", "North Point", "Tagalog, Ilocano, English", "I learned Cantonese from the market aunties."],
  ["Jerome", "Student", "PH", "Manila", "Tagalog, English", "Nursing student. Coffee is my best friend."],
  ["Siti", "Worker", "ID", "Tai Koo", "Indonesian, Javanese, Cantonese", "Domestic worker and part-time online student."],
  ["Dewi", "Parent", "ID", "Surabaya", "Indonesian, English", "Teacher turned stay-at-home mum."],
  ["Agus", "Fisherman", "ID", "Makassar", "Indonesian", "Boat engine fixer and fisherman."],
  ["Arjun", "Professor", "IN", "Kowloon", "English, Hindi, Punjabi", "I research learning and memory. Ask me about spaced practice."],
  ["Priya", "Nurse or doctor", "IN", "Tsim Sha Tsui", "English, Hindi, Tamil", "Family doctor. I believe in small habits more than big promises."],
  ["Imran", "Worker", "PK", "Yau Ma Tei", "Urdu, English, Cantonese", "Security guard on night shifts, born in Hong Kong."],
  ["Harpreet", "Parent", "IN", "Jordan", "Punjabi, English, Cantonese", "Two teenagers, one dog, zero free time."],
  ["Aisha", "Student", "PK", "Sham Shui Po", "Urdu, English, Cantonese", "Studying social work. I like hearing everyone out."],
  ["Li Na", "Teacher", "CN", "Shenzhen", "Mandarin, English", "Primary teacher who crosses the border every week."],
  ["Zhang Wei", "Worker", "CN", "Guangzhou", "Mandarin, Cantonese", "Factory supervisor. I quit sugary tea last year."],
  ["Xiao Yu", "Student", "CN", "Shanghai", "Mandarin, English", "Master student, learning English the hard way."],
  ["Yu-Ting", "Nurse or doctor", "TW", "Taipei", "Mandarin, Taiwanese, English", "Physiotherapist. Warm up first, please."],
  ["Chia-Hao", "Worker", "TW", "Taichung", "Mandarin, English", "Software developer who sits too much."],
  ["Kenji", "Teacher", "JP", "Osaka", "Japanese, English", "English teacher in Japan, learning Cantonese now."],
  ["Min-jun", "Student", "KR", "Seoul", "Korean, English", "Exchange student in Hong Kong this year."],
  ["Thanh", "Farmer", "VN", "Da Lat", "Vietnamese", "We grow tomatoes and coffee in the highlands."],
  ["Nadia", "Parent", "MY", "Kuala Lumpur", "Malay, English", "Home cook, part-time baker, full-time mum."],
  ["Seun", "Professor", "NG", "Lagos", "English, Yoruba", "I teach economics. Saving is a habit, not a number."],
  ["Tom", "Worker", "GB", "Sai Ying Pun", "English, some Cantonese", "Chef in a busy kitchen. I eat standing up."],
  ["Sarah", "Teacher", "GB", "Discovery Bay", "English", "International school teacher and runner."],
  ["James", "Grandparent", "AU", "Stanley", "English", "Retired engineer. My doctor made me take up walking."],
  ["Emma", "Student", "US", "Kennedy Town", "English, Mandarin", "Gap year in Hong Kong, learning Mandarin."],
  ["Lucas", "Worker", "FR", "Central", "French, English", "Banker who is trying to sleep more than five hours."],
  ["Olivia", "Nurse or doctor", "CA", "Happy Valley", "English, French", "Dietitian. No food is magic, no food is poison."],
  ["Daniel", "Parent", "US", "Lantau", "English", "Dad of three, coach of none."],
  ["Sofia", "Student", "ES", "Mid-Levels", "Spanish, English", "PhD student in biology. I garden on my balcony."],
  ["Mateus", "Worker", "BR", "Tung Chung", "Portuguese, English", "Airport ground crew. Coffee keeps me going."],
  ["Hana", "Grandparent", "JP", "Kobe", "Japanese", "I have eaten an egg every morning for seventy years."],
  ["Nok", "Worker", "TH", "Chiang Mai", "Thai, English", "Massage therapist. Your neck is tight, I can tell."],
  ["Ah Fook", "Grandparent", "HK", "Cheung Chau", "Cantonese", "Island life, slow mornings, strong tea."],
  ["Yee Ting", "Other", "HK", "Aberdeen", "Cantonese, English", "Freelance designer and plant collector."],
];

// For each topic: [side, viewpoint, explanation]
const ANSWERS = {
  sleep: [
    [0, "Same wake-up time, even on Sunday", "I wake at 6:30 every day now. Within two weeks I was falling asleep faster without trying."],
    [1, "Phone stays in the kitchen", "I charge it outside the bedroom and read a paper book instead. I sleep about an hour more."],
    [2, "Blackout curtains changed everything", "Our flat faces a neon sign. Since the curtains went up I stopped waking at 4am."],
    [3, "No milk tea after lunch", "I loved my afternoon milk tea but it kept me awake. Now I have it only in the morning."],
    [4, "Write tomorrow down before bed", "I make a short list of what I need to do tomorrow, so my head stops going over it."],
    [5, "A walk in the morning light", "Twenty minutes outside before work. As a nurse I see this help patients too."],
    [0, "Night shifts need a fixed routine too", "Even on night shifts I keep the same sleep hours on my days off as much as I can."],
    [2, "Cool room, light blanket", "Our flat gets hot. Setting the air con to 25 and using a thin blanket helped me sleep through."],
    [4, "Slow breathing for five minutes", "I breathe in for four and out for six. It sounds silly but it calms me down."],
  ],
  coffee: [
    [0, "Two cups before noon", "I have two cups in the morning and none after. I feel fine and my blood pressure is normal."],
    [1, "Coffee after 3pm keeps me up", "I tested it for a month. Any coffee after three and I lie awake until one."],
    [2, "It helps me focus on long shifts", "One coffee before a long shift makes me sharper. More than two makes me shaky."],
    [4, "The sugar is the problem, not the coffee", "My canned coffee had more sugar than a soft drink. I switched to black and lost weight."],
    [5, "Quitting fixed my headaches", "I quit for a month and the daily headaches stopped after the first week."],
    [0, "Most people are fine with a few cups", "As a dietitian I tell people up to about four cups a day is fine for most healthy adults."],
    [3, "My dad was told to cut down", "His doctor told him to have less because of his heart rhythm. Ask your own doctor."],
    [2, "Good for my mood in the morning", "One cup with my wife in the morning is the best part of the day."],
  ],
  water: [
    [1, "I drink when I am thirsty", "I never counted glasses and I am fine. My pee is pale, that is my check."],
    [2, "Soup and tea count too", "We have soup with dinner and tea all day. That is a lot of water already."],
    [3, "Much more on hot delivery days", "In summer I finish three big bottles on my bike. In winter I barely need one."],
    [0, "Eight glasses keeps me on track", "I use a marked bottle. It is a simple rule that works for me even if it is not exact."],
    [1, "Thirst is a good guide for healthy people", "For most healthy people thirst works well. Older people and athletes need to pay more attention."],
    [3, "Hiking needs extra water", "On a long hike in Hong Kong summer I bring at least two litres and still finish them."],
    [2, "Fruit has water in it too", "I eat a lot of watermelon and oranges. Doctors told me that counts."],
  ],
  breakfast: [
    [3, "I eat when I am hungry", "Some days I eat at 7, some days at 11. I feel the same either way."],
    [4, "My kids need breakfast for school", "When my children skip breakfast they are cranky by ten. A simple congee fixes that."],
    [0, "Never skip it, my grandmother said", "I have eaten breakfast every day of my life. It gives me energy for the farm."],
    [5, "What you eat matters more than when", "A pineapple bun every morning was worse for me than skipping breakfast."],
    [2, "Skipping breakfast works for me", "I eat between noon and 8pm. It helped me stop snacking at night."],
    [3, "Breakfast is fine either way", "Studies do not show a big difference for most adults. Eat in a way you can keep up."],
    [4, "Teenagers need fuel for exams", "My students who eat something before a test focus better. I keep bananas in my desk."],
  ],
  eggs: [
    [3, "An egg a day for seventy years", "I eat one boiled egg every morning. My cholesterol is fine at 84."],
    [4, "It is the bacon, not the egg", "My doctor said the sausages and fried bread were the problem, not the eggs."],
    [5, "Ask if you have diabetes", "My husband has diabetes and his doctor gave him a limit. Healthy people may not need one."],
    [0, "My cholesterol went up with too many", "I ate four eggs a day at the gym. My cholesterol went up so I cut down."],
    [1, "I only eat the whites now", "I switched to egg whites for the protein. Honestly I miss the yolk."],
    [3, "Eggs are cheap good protein", "For most healthy people an egg a day is fine. They are cheap and filling."],
    [2, "Three eggs a day, no problem", "I train hard and eat three eggs a day. Blood tests are all normal."],
  ],
  "cold-weather": [
    [1, "Colds come from viruses", "You catch a cold from a virus, not from the weather. Being cold does not give you one."],
    [2, "Everyone is indoors with windows shut", "In winter we sit together in crowded rooms and on buses. That is when colds spread."],
    [0, "Wet hair outside makes me sick", "Every time I go out with wet hair in winter I get a cold. My mother was right."],
    [3, "A chill might lower your defences", "I read that cold noses may fight viruses less well. Wrap up and wash your hands."],
    [4, "Vitamin C every winter", "I take vitamin C all winter. I still get colds but they feel shorter."],
    [1, "Hand washing beats a jacket", "In the hospital we wash hands all the time. That stops colds more than warm clothes."],
    [2, "School starts and everyone gets sick", "Every September and January my kids bring a cold home from school."],
  ],
  knuckles: [
    [1, "The pop is just gas", "It is a gas bubble in the joint fluid. Studies found no link with arthritis."],
    [4, "It is just annoying to others", "My wife hates it. That is the only damage I have seen."],
    [0, "My grandmother warned me", "She always said it would give me arthritis. I still crack them."],
    [2, "Stop if it hurts or swells", "Cracking without pain is harmless. Pain or swelling is something to get checked."],
    [1, "A doctor cracked one hand for years", "There is a famous story of a doctor who cracked one hand for sixty years. No arthritis in either."],
    [3, "My knuckles look bigger", "I think my knuckles got thicker after years of cracking them. Maybe that is just age."],
  ],
  stretching: [
    [1, "Jog slowly first, then speed up", "I start every run with five minutes of easy jogging and leg swings. No more pulled muscles."],
    [2, "Long stretches after the run", "I do my long stretches after running when the muscles are warm."],
    [0, "I always stretch before running", "Old habit from school PE. I touch my toes and hold it before every run."],
    [4, "Build up your distance slowly", "I got hurt doing too much too soon. Adding a little each week fixed it."],
    [1, "Moving warm-ups work better", "As a physio I tell runners to warm up with movement. Long holds before running can slow you down."],
    [3, "Stretching did not stop my soreness", "I stretched for ages and was still sore for two days. Sleep and time helped more."],
  ],
  "get-fit": [
    [0, "Take the stairs every day", "I live on the 18th floor and walk up once a day. It took a month to stop being out of breath."],
    [1, "Two strength sessions a week", "Simple squats and push-ups twice a week. My back pain is mostly gone."],
    [5, "Start with ten minutes", "I started with ten minutes a day. Small enough that I never skipped it."],
    [2, "Hiking on weekends", "The Dragon Back trail on Saturday mornings. Good for the heart and the mind."],
    [4, "Rest days matter", "I trained every day and got worse. With two rest days a week I got stronger."],
    [3, "Eat enough protein", "When I started eating enough, my workouts got easier."],
    [0, "Walk instead of the minibus", "I get off two stops early. That is half an hour of walking a day without trying."],
    [5, "Find something you enjoy", "I hated the gym. I love badminton. Now I play three times a week."],
  ],
  "lose-weight": [
    [0, "No more sugary lemon tea", "I drank two a day. Cutting them out lost me 4 kilos in three months."],
    [1, "Smaller bowls and walking after dinner", "We use smaller rice bowls and walk around the estate after dinner."],
    [2, "Dinner before eight", "I stopped late night supper with colleagues. It made a real difference."],
    [3, "No snacks on the desk", "If there are no biscuits in reach I do not eat them."],
    [4, "A small deficit you can keep", "Losing slowly kept the weight off. Every fast diet I tried came back."],
    [5, "I sleep more and snack less", "When I sleep five hours I crave sweets all day. Seven hours and the cravings go."],
    [0, "Water instead of soft drinks", "Swapping my soft drinks for water was the easiest change I ever made."],
    [4, "There is no magic food", "As a dietitian I see it again and again. Eating a little less over time works."],
  ],
  "budget-food": [
    [0, "Plan the week, shop once", "I plan five dinners on Sunday and shop once. Less waste and fewer takeaways."],
    [1, "Cook big, eat twice", "I cook a big pot of soup or curry and eat it for two days."],
    [2, "Eggs, tofu and beans", "Cheap protein that my whole family likes. Tofu is so cheap at the wet market."],
    [3, "Frozen vegetables are fine", "Frozen vegetables are cheap and just as healthy. No waste either."],
    [4, "Skip the drinks and snacks", "Most of our supermarket bill was snacks and drinks. Cutting them saved a lot."],
    [5, "Grow herbs on the windowsill", "Spring onion, coriander and chilli from my window. Small but it adds up."],
    [2, "Rice, vegetables, something protein", "Simple plates like I had growing up. Cheap and healthy."],
    [0, "Go to the wet market late", "Prices drop near closing time. I get vegetables for half price."],
  ],
  money: [
    [0, "Save on payday, before spending", "Ten percent goes to savings the day I get paid. I never see it, so I never miss it."],
    [1, "Write down every dollar for a month", "I was shocked how much went on drinks and taxis. That month changed my habits."],
    [2, "Small daily spending adds up", "One milk tea a day is over 10,000 a year. I make tea at home now."],
    [3, "Emergency money first", "When I lost my job, three months of savings saved me. Build that first."],
    [4, "Pay off credit cards first", "No investment beats the interest on credit card debt."],
    [5, "Earning more helped most", "I learned a second skill and took weekend work. Cutting costs only goes so far."],
    [0, "Send home first, then spend", "I send money home on payday and live on what is left."],
    [1, "Use an app to track it", "A simple budget app showed me where my money really goes."],
  ],
  language: [
    [0, "Speak badly from day one", "I learned Cantonese at the market by making mistakes. The aunties corrected me kindly."],
    [1, "Ten minutes a day", "Ten minutes every day beats two hours on Sunday. I have a 300 day streak."],
    [2, "TV shows with subtitles", "I watch Korean dramas with Korean subtitles. My listening improved a lot."],
    [3, "Learn the basics of grammar", "Grammar helped me understand why sentences work. Then speaking got easier."],
    [4, "Learn the words you need", "I learned food and work words first. They are what I use every day."],
    [5, "It takes years, enjoy it", "I have studied Japanese for four years. Be patient, it does get easier."],
    [1, "Spaced review works", "Reviewing new words after one day, then three, then a week. That is how memory works."],
  ],
  exams: [
    [0, "A little every day from the start", "I study an hour each evening all term. No more all-nighters before exams."],
    [1, "Past papers, again and again", "Doing past papers under time pressure helped more than reading notes."],
    [2, "Sleep is part of studying", "My grades went up when I stopped staying up until 3am."],
    [3, "Rewrite notes in your own words", "If I can explain it in my own words, I know it."],
    [4, "Study group on Fridays", "Explaining things to friends shows me what I do not understand yet."],
    [5, "Cramming works for one day only", "I crammed and passed, but I forgot everything a week later."],
    [1, "Test yourself, do not just reread", "Rereading feels good but testing yourself is what makes it stick."],
    [0, "Short sessions with breaks", "25 minutes of study, 5 minutes break. I get more done."],
  ],
  friends: [
    [0, "Join a weekly club", "I joined a Sunday hiking group. Seeing the same faces every week turned them into friends."],
    [1, "Ask first, people are shy too", "I invited a colleague for lunch. Now she is my best friend in Hong Kong."],
    [2, "Ask questions and listen", "People like being listened to. I ask about their family and their home town."],
    [3, "Say hello to neighbours", "I started greeting my neighbours in the lift. Now we share food at festivals."],
    [4, "Online groups for my hobby", "I met people through an online plant group, then we met in person."],
    [5, "It takes time, keep going", "My first year here was lonely. It got better slowly."],
    [0, "Volunteering together", "Volunteering at the food bank every month. You work side by side and talk."],
  ],
  worry: [
    [0, "Talk to a friend", "When I say my worry out loud to a friend, it gets smaller."],
    [1, "Write it down at night", "I write my worries in a notebook before bed and close it."],
    [2, "Do one small thing about it", "If I can do something, I do one small step. If I cannot, I try to let it go."],
    [3, "Breathe slowly first", "When my heart races I breathe out slowly. Then I can think again."],
    [4, "Less news before bed", "I stopped reading news in bed. I worry less and sleep better."],
    [5, "Telling myself to stop never works", "Trying not to think about it made me think about it more."],
    [0, "See a counsellor if it does not stop", "I saw a counsellor for a few months. It helped more than I expected."],
  ],
  tomatoes: [
    [0, "Sunniest spot you have", "My rooftop tomatoes in full sun did great. The ones in shade gave almost nothing."],
    [1, "Water deeply, not a little every day", "Deep watering twice a week stopped my tomatoes from cracking."],
    [2, "Good soil and compost", "I mix kitchen compost into the soil. Much bigger plants this year."],
    [3, "Tie them to a stick", "Without support the stems broke in the typhoon. Now I tie them every week."],
    [4, "Buy strong seedlings", "Strong seedlings from the farm shop grew much better than my seeds."],
    [5, "Remove spotted leaves early", "I pick off yellow and spotted leaves early. It stops the disease spreading."],
    [0, "They love the heat", "In the highlands we grow them in the warmest months. Cold nights slow them down."],
  ],
};

// Short replies that fit under most answers.
const REPLIES = [
  "Same here, it worked for my family too.",
  "Thanks, I will try this next week.",
  "How long did it take before you noticed a difference?",
  "My doctor said something similar.",
  "I tried this and it did not work for me, but I see why it works for some people.",
  "This is so true.",
  "Good tip, simple and cheap.",
  "My mum always said this.",
  "I needed to read this today.",
  "Did you find it hard at the start?",
  "Interesting. Is there any research on this?",
  "I do the same and I agree.",
];

// ---------------------------------------------------------------- generate
let seed = 20261015;
const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const shuffle = (arr) => arr.map((x) => [rand(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const COVERS = ["harvesters", "starry-night", "icarus", "babel", "herring-net", "sower", "gleaners", "astronomer", "geographer", "philosopher", "sun"];
const id = (i) => `d0000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
/** A quoted SQL string. Refuses the characters the SQL Editor can't take. */
const q = (s) => {
  const t = String(s);
  if (/[';$\\]/.test(t)) throw new Error(`Rewrite without apostrophes, semicolons, dollar signs or backslashes: ${t}`);
  return `'${t}'`;
};
const ago = (h) => `now() - interval ${q(`${Math.round(h)} hours`)}`;

const joinedH = PEOPLE.map(() => 24 * (25 + Math.floor(rand() * 35)));

const users = PEOPLE.map((p, i) => {
  const n = String(i + 1).padStart(2, "0");
  return `(${q("00000000-0000-0000-0000-000000000000")}, ${q(id(i))}, 'authenticated', 'authenticated', ${q(`demo${n}@sunward.invalid`)}, '', ${ago(joinedH[i])}, ${q(`{"provider":"email","providers":["email"]}`)}::jsonb, ${q(`{"display_name":"${p[0]}"}`)}::jsonb, ${ago(joinedH[i])}, now(), '', '', '', '')`;
});

const profiles = PEOPLE.map((p, i) => {
  const n = String(i + 1).padStart(2, "0");
  return `(${q(id(i))}, ${q(p[1])}, ${q(p[2])}, ${q(p[3])}, ${q(p[4])}, ${q(p[5])}, ${q(COVERS[i % COVERS.length])}, ${q(`demo/${n}.svg`)}, ${ago(joinedH[i])})`;
});

// Spread each topic's answers over different people (one answer per person per topic).
const answers = [];
const used = new Map();
for (const [slug, list] of Object.entries(ANSWERS)) {
  const writers = shuffle(PEOPLE.map((_, i) => i));
  list.forEach(([side, vp, ex], k) => {
    const who = writers[k];
    const hours = 2 + rand() * 24 * 21;
    answers.push({ slug, who, side, vp, ex, hours });
    used.set(who, (used.get(who) ?? 0) + 1);
  });
}
const answerRows = answers.map((a) => `(${q(a.slug)}, ${q(id(a.who))}, ${a.side}, ${q(a.vp)}, ${q(a.ex)}, ${Math.round(a.hours)})`);

// Agrees from other example profiles (more for the earlier, more "useful" answers).
const agreeRows = [];
for (const a of answers) {
  const n = Math.floor(rand() * rand() * 14);
  for (const fan of shuffle(PEOPLE.map((_, i) => i)).filter((i) => i !== a.who).slice(0, n)) agreeRows.push(`(${q(a.slug)}, ${q(id(a.who))}, ${q(id(fan))}, ${Math.round(a.hours * rand())})`);
}

// A few replies.
const replyRows = [];
for (const a of shuffle(answers).slice(0, 45)) {
  const who = shuffle(PEOPLE.map((_, i) => i)).find((i) => i !== a.who);
  replyRows.push(`(${q(a.slug)}, ${q(id(a.who))}, ${q(id(who))}, ${q(REPLIES[Math.floor(rand() * REPLIES.length)])}, ${Math.round(a.hours * rand())})`);
}

// Everyone follows a few others.
const followRows = [];
PEOPLE.forEach((_, i) => {
  for (const j of shuffle(PEOPLE.map((_, k) => k)).filter((k) => k !== i).slice(0, 2 + Math.floor(rand() * 6))) followRows.push(`(${q(id(i))}, ${q(id(j))})`);
});

const sql = `begin;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
values
${users.join(",\n")}
on conflict (id) do nothing;

update public.profiles p
set role = d.role, country = d.country, city = d.city, languages = d.languages, bio = d.bio, cover = d.cover, avatar_path = d.avatar, is_demo = true, created_at = d.joined
from (values
${profiles.join(",\n")}
) as d (id, role, country, city, languages, bio, cover, avatar, joined)
where p.id = d.id::uuid;

insert into public.answers (topic_slug, topic_title, user_id, side, viewpoint, explanation, created_at, updated_at)
select v.slug, t.title, v.uid::uuid, v.side, v.vp, v.ex, now() - make_interval(hours => v.h), now() - make_interval(hours => v.h)
from (values
${answerRows.join(",\n")}
) as v (slug, uid, side, vp, ex, h)
join public.topics t on t.slug = v.slug
on conflict (topic_slug, user_id) do nothing;

insert into public.agrees (answer_id, user_id, created_at)
select a.id, v.fan::uuid, now() - make_interval(hours => v.h)
from (values
${agreeRows.join(",\n")}
) as v (slug, author, fan, h)
join public.answers a on a.topic_slug = v.slug and a.user_id = v.author::uuid
on conflict do nothing;

insert into public.replies (answer_id, user_id, body, created_at, updated_at)
select a.id, v.uid::uuid, v.body, now() - make_interval(hours => v.h), now() - make_interval(hours => v.h)
from (values
${replyRows.join(",\n")}
) as v (slug, author, uid, body, h)
join public.answers a on a.topic_slug = v.slug and a.user_id = v.author::uuid
where not exists (select 1 from public.replies r where r.answer_id = a.id and r.user_id = v.uid::uuid);

insert into public.follows (follower, followee)
values
${followRows.join(",\n")}
on conflict do nothing;

commit;
`;
writeFileSync(OUT, sql);
console.log(`${PEOPLE.length} people, ${answers.length} answers, ${agreeRows.length} agrees, ${replyRows.length} replies, ${followRows.length} follows -> ${OUT.pathname}`);
