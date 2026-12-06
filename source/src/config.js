// Where Daily Vibe's shared leaderboard lives.
// `key` is Supabase's publishable key. It is meant to be public: the database only lets it read names and scores
// and call the one function that submits a score. See supabase.sql in the repository for the rules.
window.DAILY_VIBE = {
  site: 'https://vaibhavshrishail-bit.github.io/Daily-Vibe/',
  url: 'https://iavbjnezgraueofkfbjf.supabase.co',
  key: 'sb_publishable_ZonSM9NCktVv_UbIPboReQ_uuPXQzuS',
  sw: true, // keep a copy on the device, so the game opens at once and plays without a connection
};
