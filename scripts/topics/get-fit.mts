/**
 * Template material for generating "How do I get fit?" test viewpoints without an API key.
 *
 * Each theme is something people actually argue about. The processor is never told about
 * these themes: it has to find the groups (and the word they all share) from the text alone,
 * which is what makes this useful as test data.
 */

export const TOPIC = {
  slug: "get-fit",
  title: "How do I get fit?",
  path: ["Health", "Fitness", "Get fit"],
};

export type Theme = {
  key: string;
  heads: string[];
  /** First-person experience sentences. Slots: {n} small number, {weeks}, {days}. */
  stories: string[];
  /** A sentence that brings this theme into someone else's viewpoint (makes paths cross faces). */
  asides: string[];
  /** Roles more likely to hold this view */
  roles: string[];
};

export const THEMES: Theme[] = [
  {
    key: "strength",
    heads: [
      "Lift heavy things, slowly add weight.",
      "Strength training changed everything for me.",
      "Build muscle first, the rest follows.",
      "Squats and deadlifts beat any machine.",
      "Start with bodyweight, then add a barbell.",
      "Progressive overload is the whole secret.",
    ],
    stories: [
      "I started with an empty barbell and added a little weight to my squat every week for {weeks} weeks.",
      "Three short lifting sessions a week built more muscle than an hour of cardio ever did.",
      "Push-ups, squats and rows at home, {n} sets each, were enough to get strong before I ever joined a gym.",
      "Once I tracked my lifts in a notebook I could see the weights going up, and that kept me lifting.",
      "My back pain went away after a year of deadlifts with good form and slow progress.",
      "Heavy compound lifts like squats, presses and rows gave me the strength to do everything else.",
      "I lift weights {days} days a week and my body changed more from muscle than from losing pounds.",
      "Strength training with dumbbells in the garage made carrying groceries and kids easy again.",
    ],
    asides: [
      "I also lift weights twice a week so my muscles keep up.",
      "Adding a bit of strength training with dumbbells helped too.",
      "A few squats and push-ups at home made the rest easier.",
    ],
    roles: ["Student", "Coach", "Soldier", "Worker", "Professor"],
  },
  {
    key: "cardio",
    heads: [
      "Running made me fit, slowly.",
      "Start with short runs, build to long ones.",
      "Cardio is what makes your heart fit.",
      "Couch to 5K actually works.",
      "Swim or cycle if running hurts.",
      "Get your heart rate up most days.",
    ],
    stories: [
      "I ran for one minute and walked for two, and after {weeks} weeks I could run a full 5K without stopping.",
      "Cycling to work every day did more for my heart and lungs than any gym membership.",
      "I swim laps {days} mornings a week because running hurt my knees, and my resting heart rate dropped a lot.",
      "Easy slow runs, where I can still talk, built my endurance far better than sprinting until I was sick.",
      "Training for a 10K race gave me a reason to run in the rain and the dark.",
      "Interval training, {n} hard minutes then easy ones, got my cardio fitness up fast.",
      "Rowing on a machine at home for twenty minutes kept my heart healthy through the winter.",
      "I measured my heart rate and kept most runs easy, and my pace got faster without trying.",
    ],
    asides: [
      "I also go for a short run on weekends to keep my heart in shape.",
      "Some cycling or swimming for cardio helped my breathing.",
      "A little running each week kept my lungs and heart strong.",
    ],
    roles: ["Runner", "Student", "Nurse", "Fisherman", "Parent"],
  },
  {
    key: "walking",
    heads: [
      "Walk more, every single day.",
      "Daily steps matter more than workouts.",
      "Take the stairs, walk to the shop.",
      "Move all day instead of one hour.",
      "Fitness is built into a working day.",
      "Never sit still for too long.",
    ],
    stories: [
      "I walk to the market and back every morning, about {n} kilometres, and I have done it for forty years.",
      "Working in the fields keeps me moving from sunrise, so I never needed a gym to stay fit.",
      "I bought a step counter and pushed my daily steps from 3,000 to 10,000 over {weeks} weeks.",
      "Taking the stairs instead of the lift and walking during phone calls added up to hours of movement.",
      "After my heart operation the doctor told me to walk daily, and after a year I feel younger than before.",
      "Walking the dog twice a day, rain or sun, is the only exercise I do and it keeps me fit.",
      "I get off the bus {n} stops early and walk the rest of the way to work.",
      "Gardening, carrying water and walking the hills of the village kept my legs strong into old age.",
    ],
    asides: [
      "Walking every day, even short walks, made a big difference too.",
      "I also take the stairs and walk wherever I can.",
      "Daily walks after dinner kept me moving on rest days.",
    ],
    roles: ["Grandmother", "Grandfather", "Farmer", "Retired teacher", "Doctor"],
  },
  {
    key: "food",
    heads: [
      "You cannot out-train a bad diet.",
      "Eat real food and enough protein.",
      "Cook at home and cut the sugar.",
      "Fitness starts in the kitchen.",
      "Fuel your body, do not starve it.",
      "Vegetables, protein, water. Repeat.",
    ],
    stories: [
      "I trained hard for months and nothing changed until I started cooking my own meals with more vegetables and protein.",
      "Cutting sugary drinks and eating protein with every meal gave me energy to actually train.",
      "I eat simple food, rice, beans, fish and vegetables, and I have the energy for long days at sea.",
      "Planning meals on Sunday stopped me from grabbing fast food after work.",
      "When I ate too little I felt weak at the gym, and when I ate enough protein I finally got stronger.",
      "Drinking more water and less alcohol did more for my fitness than any new workout plan.",
      "I keep fruit and nuts in my bag so I am never starving and never reach for junk food.",
      "Learning to cook {n} healthy meals that I actually like made eating well feel normal.",
    ],
    asides: [
      "Eating enough protein and vegetables helped me recover.",
      "Cooking at home and drinking water instead of soda helped too.",
      "Better food gave me the energy to train.",
    ],
    roles: ["Nutritionist", "Fisherman", "Parent", "Cook", "Student"],
  },
  {
    key: "recovery",
    heads: [
      "Sleep and rest are part of training.",
      "Recovery is where you get fit.",
      "Rest days are not lazy days.",
      "Stretch, sleep, and listen to your body.",
      "Do not train through injury.",
      "Fitness happens while you sleep.",
    ],
    stories: [
      "I trained every day and kept getting injured until I took rest days and slept eight hours.",
      "When I sleep badly my workouts fall apart, so now I protect my sleep like a training session.",
      "Stretching for ten minutes after each session stopped the aches that used to make me quit.",
      "As a nurse on night shifts I learned that without sleep and recovery the body cannot get fitter.",
      "After an injury I learned that rest weeks every {n} weeks let my body actually adapt.",
      "Yoga and mobility work kept my joints healthy so I could keep training into my sixties.",
      "Listening to my body and resting when tired meant I never had to stop for months with an injury.",
      "A physiotherapist taught me that muscles grow during recovery, not during the workout itself.",
    ],
    asides: [
      "Sleeping enough and taking rest days kept me from getting injured.",
      "Stretching and good sleep helped my body recover.",
      "Rest days mattered as much as training days.",
    ],
    roles: ["Nurse", "Physiotherapist", "Doctor", "Professor", "Athlete"],
  },
  {
    key: "together",
    heads: [
      "Find people to train with.",
      "Pick something fun, not something hard.",
      "A team keeps you showing up.",
      "Join a class or a club.",
      "Make it a game, not a chore.",
      "A friend who waits for you works.",
    ],
    stories: [
      "I joined a football team at {n}0 and the fun of the game got me fitter than any gym.",
      "My friend and I meet at the park at seven, and knowing she is waiting gets me out of bed.",
      "Dancing classes twice a week never felt like exercise, so I never skipped them.",
      "A running club gave me friends, and the friends kept me running for {weeks} weeks straight.",
      "I hated the gym, so I tried climbing, swimming and dancing until I found a sport I loved.",
      "Our whole family goes hiking on Sundays, and the kids now ask to go.",
      "A group fitness class with a good teacher made me show up even on bad days.",
      "I play basketball with coworkers after work, and we push each other without it feeling like training.",
    ],
    asides: [
      "Doing it with friends made it fun instead of a chore.",
      "Having a training partner who waits for me helped a lot.",
      "Joining a class or a team made me enjoy it.",
    ],
    roles: ["Teacher", "Parent", "Student", "Coach", "Worker"],
  },
];

/**
 * Sentences that bring in the word every side shares. The processor is not told which word
 * this is; it has to discover it as the keyword present in every cluster.
 */
export const SHARED_SENTENCES = [
  "What mattered most was being consistent, not perfect.",
  "Consistency beat intensity every time.",
  "I was consistent for months, and that is what changed my body.",
  "The secret was showing up consistently, even on bad days.",
  "Small but consistent effort did more than any hard week.",
  "It only worked once I stayed consistent for a long time.",
  "Consistency is boring, but it is the thing that works.",
  "When I stopped being consistent, I lost it all again.",
  "Doing a little consistently is better than a lot once in a while.",
  "Every time I quit, it was because I stopped being consistent.",
  "Missing one day is fine; being consistent over a year is what counts.",
  "My doctor said consistency matters more than the plan, and she was right.",
];

/** Near-synonyms some people use instead (realistic noise, and candidates for Key 1). */
export const ROUTINE_SENTENCES = [
  "Making it part of my daily routine is what made it stick.",
  "It became a habit, like brushing my teeth.",
  "Once it was a routine I stopped needing motivation.",
  "Building the habit slowly was the key.",
];

export const CLOSINGS = [
  "Start small and keep going.",
  "Anyone can do this.",
  "Do not wait for Monday.",
  "Be patient with yourself.",
  "It takes longer than you think, but it works.",
  "Find what you can keep doing.",
  "",
  "",
  "",
];

export const NAMES = [
  "Mia", "Rosa", "Tomás", "Kofi", "Lena", "Sam", "Amara", "Jin", "Priya", "Omar", "Ines", "Yuki",
  "Bruno", "Fatima", "Noah", "Aisha", "Mateo", "Hana", "Lars", "Zara", "Diego", "Mei", "Ivan", "Nia",
  "Arjun", "Elif", "Pedro", "Chloe", "Kwame", "Sofia", "Ravi", "Leila", "Hugo", "Ana", "Felix", "Grace",
];

export const ROLE_AGES: Record<string, [number, number]> = {
  Student: [15, 24],
  Coach: [28, 55],
  Soldier: [20, 40],
  Worker: [22, 60],
  Professor: [40, 70],
  Runner: [20, 60],
  Nurse: [24, 60],
  Fisherman: [25, 65],
  Parent: [28, 50],
  Grandmother: [62, 88],
  Grandfather: [62, 88],
  Farmer: [25, 75],
  "Retired teacher": [60, 80],
  Doctor: [30, 68],
  Nutritionist: [26, 60],
  Cook: [22, 60],
  Physiotherapist: [26, 60],
  Athlete: [18, 35],
  Teacher: [24, 62],
};
