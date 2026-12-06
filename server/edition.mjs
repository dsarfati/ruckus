const pacific = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', hourCycle: 'h23'
});
const dayMs = 86_400_000;

function wallTime(instant) {
  const { year, month, day, hour } = Object.fromEntries(pacific.formatToParts(instant).map(part => [part.type, part.value]));
  return { date: `${year}-${month}-${day}`, hour: Number(hour) };
}

function reset(dateMs) {
  // Los Angeles 02:00 is either 09:00 or 10:00 UTC. On spring-forward day
  // 10:00 UTC is 03:00 Pacific, the first valid hour after the skipped 02:00.
  const atNine = dateMs + 9 * 3_600_000;
  return wallTime(atNine).hour === 2 ? atNine : atNine + 3_600_000;
}

const rotation = ['red-room', 'blue-room', 'green-room'];
export function dailyEdition(now) {
  let day = Date.parse(wallTime(now).date + 'T00:00:00Z');
  if (now < reset(day)) day -= dayMs;
  const date = new Date(day).toISOString().slice(0, 10);
  return { id: date, gameId: rotation[(day / dayMs) % rotation.length],
    releaseVersion: '1.0.0', opensAt: reset(day), closesAt: reset(day + dayMs) };
}
