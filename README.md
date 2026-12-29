# वंश Vansh

Your parents talk, and the family tree draws itself.

A parent speaks in Hindi, or a mix of Hindi and English. Vansh writes down what they say, finds the people and how they are related, draws them on the tree, and asks the next question aloud. Every person on the tree points back to the recording and the exact words they came from.

Built for the Sarvam Year-End Hackathon, December 2026, in the Call Family More track.

**[Open Vansh](https://vansh-orpin.vercel.app)** · [Start your own family](https://vansh-orpin.vercel.app/start), no sign-up · [Read the printed book](https://vansh-orpin.vercel.app/demo/book) · [Watch the demo](https://vansh-orpin.vercel.app/watch) (two minutes, with sound)

![The front page of Vansh: a small tree of the invented Kesari family, with Vansh asking Mohan his father’s name](docs/front-page.png)

![Kiran is bua to Mohan, nanad to Pushpa, beti to Harinarayan and dada ki behen to Tara](docs/four-names.png)

## What works today

- Talk to the page and watch people appear on the tree
- Relations placed by fixed rules: "mere tau Ramesh" adds Ramesh as the older brother of the speaker's father, with an unnamed father in between until someone names him
- Relation words from anyone's side, on both sides of the family and through marriage, in Hindi, English, Marathi, Gujarati, Punjabi and Bengali. Each language is one table over the same rules (`lib/family/relations/`)
- The home page opens with a short conversation. One tap plays three questions and answers, and each person joins the tree at the moment their name is spoken. The questions, the places and the relation words come from the same rules as in a real family (`lib/intro.ts`, `components/intro.tsx`)
- Further down, one tap plays ten stories, and the whole family appears in the same way (`components/demo-family.tsx`)
- A demo family on the home page, with computer-made voices, that works without a microphone (`lib/demo.ts`, voices made at build time by `scripts/demo-voices.ts`)
- Tap a person to hear the real recording. Each word is marked as it is spoken, and people light up on the tree when they are named. Stories can be read and heard in Hindi or English
- Open to everyone, with no account or passcode. Daily limits for each family, each network and the whole site keep one visitor from using up the Sarvam credits (`lib/limits.ts`)
- While someone talks, the branch being talked about grows above the question: a dotted place for the answer, then the new person joined to people they know. One tap on "correct the name" asks for that name again (`components/branch.tsx`, `lib/family/branch.ts`)
- Questions in a fixed order, the whole tree first and then each person, spoken aloud. One that meets silence is said once more, then left for later. In a loud room the page changes to tap to speak by itself (`lib/family/agenda.ts`, `lib/patience.ts`)
- An answer said in two parts, "my mother's name is ... Sushila", is joined into one recording before it is read. Each answer belongs to the question that had been spoken when it began (`lib/conversation.ts`)
- On a phone the whole family is a list, one generation under another, that never has to be scrolled sideways (`components/register.tsx`)
- Anything unclear is asked back to the speaker and not saved
- A link for each relative that opens like a phone call: answer, hear one question, and talk. No account (`app/call/`)
- Typing instead of talking, for anyone who cannot speak just now: write an answer in Hindi, English or a mix, or pick a relation and give a name. A picked relation goes on the tree by rule, with no model (`lib/family/pick.ts`)
- WhatsApp voice notes and other recordings, added as if they had been said on the page
- Corrections by voice: "Vinod is not my mama, he is my chacha" moves Vinod. A name just added can be taken off with one tap
- A tick on everyone a relative has checked. What the AI heard can be corrected or removed
- The tree is an open ledger: each fold is a generation, and each person is drawn as an object from their own story, chosen by code from the words said about them (`lib/family/emblems.ts`)
- A printed book and a tree poster as PDFs, written from any reader's side. The book follows the family registers (bahis) kept at Haridwar: tall narrow pages tied at the top, blue ink, each line of descent, and a page where the family signs. Each QR code opens one story in the voice that told it, and nothing else of the family (`lib/book/`, `app/listen/`)

## How Sarvam is used

| Step | Model | Code |
|---|---|---|
| Speech to text, helped by family names already on the tree, with word times | Saaras v4 | `lib/sarvam/speech-to-text.ts` |
| Finding people, relations and stories, and writing the next question | Sarvam 105B | `lib/family/understand.ts`, `lib/family/interview.ts` |
| Judging if a new name is someone already on the tree, with a probability | Sarvam Prism | `lib/sarvam/prism.ts`, `lib/family/match.ts` |
| Speaking the question, and reading stories aloud | Bulbul v4 Flash | `lib/sarvam/text-to-speech.ts` |
| Translating stories, with names and kin words kept as the family says them | Sarvam 105B | `lib/sarvam/translate.ts` |

The live site runs that round trip once at each build and shows the result at `/api/health`.

The model never decides where a person goes on the tree. It reports the relation word it heard and quotes the speaker's words. Code then checks the quote against the transcript (`lib/family/changes.ts`) and works out the links (`lib/family/apply.ts`).

## Known limits

- Vansh cannot tell voices apart. The person choosing "Who is talking?" decides whose answer it is.
- A short spoken answer takes about five seconds to reach the tree, most of it writing down the speech.
- It has not been tested enough in noisy rooms. "Tap to speak" is there for those.
- The relation words still need checking by people who grew up with them, above all in Marathi, Gujarati, Punjabi and Bengali. The southern languages need rules of their own and are not included yet.

## Run it

You need Node 22 or newer and a [Sarvam API key](https://dashboard.sarvam.ai).

```sh
npm install
cp .env.example .env.local   # then fill in SARVAM_API_KEY
npm run dev
```

Without a database, families are kept in memory and are lost when the server stops. To keep them, set `DATABASE_URL` to a [Neon](https://neon.com) Postgres database and run `npm run db:migrate`. On Vercel, connect a Neon database and a private Blob store to the project, and set `SARVAM_API_KEY`. The tables are created during the build.

```sh
npm test                # rules, checks, audio cutting and layout
npm run check:sarvam    # one real round trip through each Sarvam model
```

## Privacy

- The home page shows an invented family. No real person is described in this repository.
- A real family opens only with its secret link, or with a link made for one relative. The database stores a hash of each link, not the link.
- To limit how many families one network starts, a keyed hash of the network address is kept for a week. The hash changes every day, and the address itself is not stored.
- Whoever holds the family link can delete the family: the tree, the stories and every recording. A link made for one relative cannot.
- A QR code in a printed book opens one story. Whoever holds the book can hear it.
- When someone taps "Something went wrong?", or a conversation stops by itself, only the timing of its steps is written to the server log. No words, names or links are.
- Recording starts only after the speaker agrees. Recordings stay in private storage and are sent to Sarvam to be transcribed.
