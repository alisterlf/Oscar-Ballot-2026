# Awards Ballot

A game where people pick who they think will win each Oscar, and who they are cheering for, then compare results with everyone else and with their own groups.

## Language

**Edition**:
One year of the Oscars, with its own categories, nominees, results and ballots. Named by the year of its **Ceremony**, so the 2027 Edition is the 99th Academy Awards.
_Avoid_: Season, year

**Ceremony**:
The awards show that belongs to an **Edition**. Its scheduled start time sets the **Lock**.
_Avoid_: Event, show

**Lock**:
The moment five minutes before the **Ceremony** is scheduled to start, after which nobody can change their **Ballot** for that **Edition**.
_Avoid_: Deadline, cutoff

**Finished Edition**:
An **Edition** whose **Winners** the **Admin** has checked and closed, so its **Leaderboards** are final unless the Admin reopens it to correct a Winner.
_Avoid_: Closed, archived, past Edition

**Category**:
One award given in an **Edition**, such as Best Picture.
_Avoid_: Award, prize

**Nominee**:
One entry competing in one **Category**. The same person can be two Nominees in one Category, for two different films.
_Avoid_: Candidate, contender, film

**Withdrawn Nominee** (pt-BR: _Indicado retirado_):
A **Nominee** the Academy has taken out of its **Category** after announcing it. People can still see it, but nobody can pick it.
_Avoid_: Disqualified, removed, cancelled Nominee

**Credit** (pt-BR: _Crédito_):
A person the Academy names for a **Nominee**, with their role, such as director or songwriter, once we can confirm it. One Nominee can have several Credits.
_Avoid_: Crew, detail, Nominee

**Film**:
A movie with at least one **Nominee** in an **Edition**. One Film can have Nominees in several **Categories**.
_Avoid_: Movie, title

**Text Poster** (pt-BR: _Cartaz de texto_):
A **Film**'s title or a person's name in large letters, shown where there is no image.
_Avoid_: Placeholder, title card, fallback

**Watched** (pt-BR: _Visto_):
A mark a person puts on a **Film** they have seen. Only they can see it, and the **Lock** does not affect it.
_Avoid_: Seen, viewed

**Winner**:
A **Nominee** that received the award in its **Category**. A tie gives a Category more than one Winner.
_Avoid_: Result

**Ballot** (pt-BR: _Cartela_):
All of one person's **Predictions** and **Favorites** for one **Edition**. A person has one Ballot per Edition, and it counts in every **Group** they belong to.
_Avoid_: Card, list, guesses

**Prediction** (pt-BR: _Palpite_):
The **Nominee** a person thinks will win a **Category**. Correct Predictions are what score points.
_Avoid_: Guess, vote, bet

**Favorite** (pt-BR: _Torcida_):
The **Nominee** a person is cheering for in a **Category**, whether or not they think it will win.
_Avoid_: Vote, wish, cheer

**Totals** (pt-BR: _Totais_):
How many **Approved Users** picked each **Nominee**, as **Prediction** and as **Favorite**, in one **Edition**. They have no names, and are counted once, when the **Lock** passes.
_Avoid_: Crowd favorites, votes, poll

**Ballot Link**:
A web address an **Approved User** creates so that other Approved Users can see their **Ballot** for one **Edition**, even before the **Lock**. It follows later changes until they turn it off.
_Avoid_: Shared link, public link, invite link

**Pending User**:
Someone who has signed in but whom the **Admin** has not approved yet. They can fill in a **Ballot**, but only the Admin sees that they exist, and they see nothing from other people.
_Avoid_: Guest, unverified user

**Approved User**:
Someone the **Admin** has let in, who appears on the **Leaderboards** and can join **Groups** and write **Comments**.
_Avoid_: Member, active user

**Blocked User**:
Someone the **Admin** has turned down or shut out. They keep a **Ballot** that only they and the Admin see, and see nothing from other people.
_Avoid_: Banned, rejected, suspended user

**Admin**:
The person who approves and blocks users, enters **Winners** and moderates **Comments**.
_Avoid_: Owner, moderator

**Scorekeeper** (pt-BR: _Ajudante_):
An **Approved User** the **Admin** has picked to help enter and correct **Winners**.
_Avoid_: Second Admin, helper

**Group**:
A set of up to 200 **Approved Users** who compare **Ballots** on their own **Leaderboard**. People join through an **Invite**, and the Group carries over from one **Edition** to the next.
_Avoid_: League, pool, team

**Invite** (pt-BR: _Convite_):
The web address that leads into one **Group**. A Group has one at a time, and only its **Group Owner** sees it and can replace it. For a **Pending User** it waits for the approval.
_Avoid_: Invitation, Group link, code

**Group Owner** (pt-BR: _Quem cuida do grupo_):
Whoever has been in a **Group** the longest, starting with its creator. They run the Group and control its **Invite**, and when they leave, it passes to whoever is next.
_Avoid_: Group creator, Group Admin

**Leaderboard**:
**Approved Users** ranked by correct **Predictions** in an **Edition**, either globally or within one **Group**. On equal points, the person with more **Favorites** that won where their Prediction missed ranks higher.
_Avoid_: Ranking, standings

**Results Card** (pt-BR: _Cartão de resultados_):
A summary of how one person's **Ballot** did in a **Finished Edition**, made to be shared.
_Avoid_: Scorecard, final Ballot

**Comment**:
A public remark an **Approved User** leaves on a **Nominee**.
_Avoid_: Message, chat, reply
