# Quick maths: live game backend

One public HTTPS function, `quickMath` (asia-south1, project `ams-main-856a1`),
for the 60 questions in 60 seconds hall game. Firestore is written only through
the Admin SDK. `firebase.json` has no `firestore` key on purpose: deploying this
codebase never touches the project's Firestore rules (they deny all client access).

## Deploy (Node 22, Firebase CLI)

```sh
npm --prefix functions ci
firebase functions:secrets:set QUICKMATH_ADMIN_KEY   # long random value, given only to the host
echo 'QUICKMATH_EXTRA_ORIGINS=' > functions/.env      # comma separated extra https origins, e.g. a preview URL
firebase deploy --only functions:quickmath
```

`functions/.env` is ignored by Git and must exist, or a non-interactive deploy
stops and asks for the parameter. Always allowed: `https://amshq.in`,
`https://www.amshq.in` (plus localhost ports in the emulator).

## Running a round

1. `newRound` (fresh 60 questions, closed), then `open`.
2. Players start; each device and each name gets one go per round.
3. `close` stops new starts. Players already playing can still submit for
   60 s plus 20 s grace; later submissions are stored with score 0, `late: true`.

## Tests

```sh
npm --prefix functions test           # unit tests with an in-memory Firestore
npm --prefix functions run test:emulator   # real HTTP + Firestore emulator (Java 21)
```

If the emulator fails with `ENOSPC ... file watchers`, prefix it with `CHOKIDAR_USEPOLLING=1`.

## Knockout tournament (optional)

While a tournament is active (`quickmath_meta/tournament`, `active: true`), free play
is paused: starts need a registration and eligibility. Host flow, all admin POSTs:
`newTournament` (players `join` from their phones, `removePlayer` in the lobby),
`startRound` (warm-up, sets the seeds), `go` (given automatically once every due player is ready; the host can send it early), `finishRound`, then `startRound` /
`finishRound` for each knockout round until the Final names the champion.
`finishRound` refuses with `still_playing` while someone started under 85 s ago;
send `force: true` to override. `endTournament` returns to free play.
Pure rules live in `functions/tournament.js`.
