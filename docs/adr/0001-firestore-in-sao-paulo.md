# Firestore in São Paulo

The app stores everything in Cloud Firestore, Standard edition, in São Paulo (`southamerica-east1`). Its access rules can enforce the **Lock**, approval and private **Ballots** in the database itself, it is close to our users, and it fits a US$10 budget. A database can never be moved to another region, so changing this means creating a new one and copying the data.

## Considered Options

- **Firestore in Iowa**: a third cheaper, but only cents at our size, and further from users in Brazil.
- **Realtime Database**: not offered in São Paulo, and it can sort or filter a query, but not both.
- **Firebase SQL Connect (Postgres)**: a good fit for the data, but its smallest São Paulo server costs more than the whole budget every month.

## Consequences

- Firestore charges for every document read, so screens must read one small prepared **Leaderboard**, never every score. At 3,000 people, reading every score would cost about US$111 on Oscar night instead of about US$3.
- Firestore spending cannot be capped, so billing is cut automatically before US$10. That stops the app and can delete data, which is why a copy is kept outside the project.
