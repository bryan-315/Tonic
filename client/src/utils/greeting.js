// The greeting at the top of the home page. Tested in greeting.test.js.
//
//   5am  to 11am  -> "Good morning"
//   5pm  to 10pm  -> "Good evening"
//   any other time -> "Hello"
//
// It reads the phone's own clock, so it's the user's local time.
// `now` can be passed in (the tests do), otherwise it's the current time.

const MORNING_START = 5;   // 5am
const MORNING_END = 11;    // 11am (not included: 11:00 is already "Hello")
const EVENING_START = 17;  // 5pm (hours are counted 0 to 23)
const EVENING_END = 22;    // 10pm (not included)

export const greetingFor = (now = new Date()) => {
    const hour = now.getHours(); // 0 to 23; 10:59 gives 10, so 10:59 is still morning

    if (hour >= MORNING_START && hour < MORNING_END) return 'Good morning';
    if (hour >= EVENING_START && hour < EVENING_END) return 'Good evening';
    return 'Hello';
};
