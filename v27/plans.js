// Ready-made plans shown under "Plans by Goal". Soungui reviewed them on December 27, 2026.
// To change a plan, edit the text between the quotes. Each goal has workouts and nutrition tips.
const GOAL_PLANS = {
  "lose-fat": {
    label: "Lose fat",
    schedule: "3 days a week, with a rest day between workouts",
    workouts: [
      { day: "Day 1: Full body", exercises: ["Goblet squat: 3 sets of 10 to 12", "Dumbbell bench press: 3 sets of 10 to 12", "Seated cable row: 3 sets of 10 to 12", "Plank: 3 holds of 20 to 40 seconds", "Bike or incline walk: 15 minutes, easy pace"] },
      { day: "Day 2: Full body", exercises: ["Romanian deadlift: 3 sets of 10", "Lat pulldown: 3 sets of 10 to 12", "Dumbbell shoulder press: 3 sets of 10", "Step-ups: 3 sets of 10 each leg", "Rower: 6 rounds of 30 seconds steady, 60 seconds easy"] },
      { day: "Day 3: Full body", exercises: ["Leg press: 3 sets of 12", "Push-ups, hands raised if needed: 3 sets of 8 to 12", "One-arm dumbbell row: 3 sets of 10 each side", "Farmer's carry: 4 short walks", "Bike or incline walk: 15 minutes, easy pace"] }
    ],
    nutrition: ["Fill half your plate with vegetables and fruit.", "Have a palm-sized portion of protein at each meal.", "Choose water most of the time instead of sugary drinks.", "Aim for small changes you can keep up. Very low calorie diets are hard to sustain.", "Example day: oatmeal with berries and Greek yogurt; chicken and bean salad; an apple with nuts; salmon, potatoes and broccoli."]
  },
  "build-muscle": {
    label: "Build muscle",
    schedule: "4 days a week: upper, lower, rest, upper, lower",
    workouts: [
      { day: "Upper body A", exercises: ["Bench press: 4 sets of 6 to 10", "Barbell or cable row: 4 sets of 8 to 10", "Dumbbell shoulder press: 3 sets of 8 to 12", "Lat pulldown: 3 sets of 8 to 12", "Curls and triceps pushdowns: 3 sets of 10 to 15 each"] },
      { day: "Lower body A", exercises: ["Squat: 4 sets of 6 to 10", "Romanian deadlift: 3 sets of 8 to 10", "Leg press: 3 sets of 10 to 12", "Leg curl: 3 sets of 10 to 15", "Calf raise: 4 sets of 10 to 15"] },
      { day: "Upper body B", exercises: ["Incline dumbbell press: 4 sets of 8 to 12", "Pull-ups or assisted pull-ups: 4 sets of 6 to 10", "Seated cable row: 3 sets of 10 to 12", "Lateral raise: 3 sets of 12 to 15", "Curls and overhead triceps extensions: 3 sets of 10 to 15 each"] },
      { day: "Lower body B", exercises: ["Deadlift: 3 sets of 5 to 6", "Split squat: 3 sets of 8 to 10 each leg", "Leg extension: 3 sets of 12 to 15", "Hip thrust: 3 sets of 8 to 12", "Hanging knee raise: 3 sets of 10"] }
    ],
    nutrition: ["Eat a little more than you do now, spread over 3 meals and 1 or 2 snacks.", "Include protein every time you eat, such as eggs, fish, chicken, tofu, beans or Greek yogurt.", "Have carbs such as rice, oats, potatoes or fruit around your workouts.", "Example day: eggs, toast and fruit; rice bowl with chicken and vegetables; Greek yogurt and granola; pasta with lean beef and salad."]
  },
  "get-stronger": {
    label: "Get stronger",
    schedule: "3 days a week, with a rest day between workouts. Rest 2 to 3 minutes between main lifts.",
    workouts: [
      { day: "Day 1: Squat", exercises: ["Squat: 4 sets of 5", "Bench press: 3 sets of 6 to 8", "Seated cable row: 3 sets of 8", "Plank: 3 holds of 30 to 45 seconds"] },
      { day: "Day 2: Pull/Press", exercises: ["Overhead press: 4 sets of 5", "Romanian deadlift: 3 sets of 8", "Pull-ups or lat pulldown: 3 sets of 6 to 8", "Farmer's carry: 4 short walks"] },
      { day: "Day 3: Deadlift", exercises: ["Deadlift: 3 sets of 5", "Bench press: 4 sets of 5", "Split squat: 3 sets of 8 each leg", "Side plank: 3 holds of 20 seconds each side"] }
    ],
    nutrition: ["Don't train hungry. Eat a meal with carbs and protein 2 to 3 hours before.", "Include protein at each meal to help you recover.", "Drink water through the day, not only at the gym.", "Example day: oatmeal with banana and nut butter; turkey sandwich and fruit; Greek yogurt; stir-fry with beef or tofu and rice."]
  },
  "start-out": {
    label: "Get started and feel better",
    schedule: "2 or 3 days a week, with a rest day between workouts",
    workouts: [
      { day: "Day 1", exercises: ["Bike or treadmill: 5 to 10 minutes", "Sit to stand from a bench: 2 sets of 10", "Chest press machine: 2 sets of 10 to 12", "Seated cable row: 2 sets of 10 to 12", "Plank on knees: 2 holds of 15 to 20 seconds"] },
      { day: "Day 2", exercises: ["Bike or treadmill: 5 to 10 minutes", "Leg press, light: 2 sets of 12", "Lat pulldown: 2 sets of 10 to 12", "Light dumbbell shoulder press: 2 sets of 10", "Farmer's carry: 3 short walks"] }
    ],
    nutrition: ["Start with one change, such as a vegetable at lunch and supper.", "Eat at regular times so you have energy for your workouts.", "Drink water with each meal.", "Example day: whole grain toast, egg and fruit; soup and a sandwich; cheese and an apple; fish or beans with rice and vegetables."]
  },
  "stay-mobile": {
    label: "Stay strong and mobile as I age",
    schedule: "2 or 3 days a week, with a rest day between workouts",
    workouts: [
      { day: "Day 1: Strength", exercises: ["Bike: 5 to 10 minutes, easy pace", "Sit to stand from a bench: 3 sets of 8", "Seated cable row: 2 sets of 10 to 12", "Wall or raised push-ups: 2 sets of 8 to 10", "Heel raises, holding on: 2 sets of 12"] },
      { day: "Day 2: Strength and balance", exercises: ["Bike: 5 to 10 minutes, easy pace", "Low step-ups, holding on: 2 sets of 8 each leg", "Lat pulldown: 2 sets of 10 to 12", "Standing on one leg near a support: 3 holds each side", "Farmer's carry, light: 3 short walks"] }
    ],
    nutrition: ["Include protein at breakfast too, not only at supper. It helps you keep muscle.", "Include foods with calcium, such as milk, yogurt or fortified soy drinks.", "Drink regularly, even if you don't feel thirsty.", "Example day: yogurt, oats and berries; egg or tuna sandwich with salad; milk and a banana; chicken or lentils with potatoes and vegetables."]
  }
};

const PLAN_NOTE = "These are general plans, not made for you personally. Pick weights you can control with good form, stop if something hurts, and check with your doctor first if you have a health condition or injury. Ask your coach for a plan that fits you.";
