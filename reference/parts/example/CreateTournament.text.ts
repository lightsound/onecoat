const ja = {
  title: "新しい大会", create: "大会を作る", creating: "作っています", offline: "送れませんでした。もう一度押してください。",
  label: { name: "大会の名前", game: "ゲーム", date: "開催日", time: "開始時刻", seats: "定員", email: "連絡先のメール（任意）", note: "参加者への案内（任意）" },
  gamePlaceholder: "選んでください", game: { sf6: "Street Fighter 6", tekken8: "鉄拳8", other: "そのほか" },
  noteCount: (n: number, limit: number) => `${n} / ${limit}`,
  problem: {
    nameEmpty: "大会の名前を入れてください。", nameLong: "40文字までにしてください。", nameTaken: "同じ名前の大会があります。",
    gameEmpty: "ゲームを選んでください。", dateEmpty: "開催日を入れてください。", dateEarly: "明日から後の日にしてください。",
    timeEmpty: "開始時刻を入れてください。", seatsWrong: "2から128までの数を入れてください。",
    emailWrong: "メールの形になっていません。", noteLong: "200文字までにしてください。",
  },
};
const en: typeof ja = {
  title: "New tournament", create: "Create tournament", creating: "Creating", offline: "Not sent. Try again.",
  label: { name: "Tournament name", game: "Game", date: "Date", time: "Start time", seats: "Player limit", email: "Contact email (optional)", note: "Notes for players (optional)" },
  gamePlaceholder: "Select one", game: { sf6: "Street Fighter 6", tekken8: "Tekken 8", other: "Other" },
  noteCount: (n, limit) => `${n} / ${limit}`,
  problem: {
    nameEmpty: "Enter a tournament name.", nameLong: "Use 40 characters or fewer.", nameTaken: "That name is already taken.",
    gameEmpty: "Choose a game.", dateEmpty: "Enter a date.", dateEarly: "Choose a date after today.",
    timeEmpty: "Enter a start time.", seatsWrong: "Enter a number from 2 to 128.",
    emailWrong: "Enter a valid email address.", noteLong: "Use 200 characters or fewer.",
  },
};
export const text = { ja, en };
export type Problem = keyof typeof ja.problem;
