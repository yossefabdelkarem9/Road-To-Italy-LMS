export {}
/** الـ worker بيستنى الموقع يقوم، يعني القاعدة جهزت */
const until = Date.now() + 60_000
while (!(await fetch(`${process.env.APP_URL}/healthz`).then((r) => r.ok, () => false))) {
  if (Date.now() > until) throw new Error('web server did not start')
  await new Promise((r) => setTimeout(r, 300))
}
