# Legal limits on the name, photos and personal data

Research for issue 6, checked on 2026-12-28. This is fact-gathering from primary sources, **not legal advice**. It recommends; the owner decides in issues 13 and 14.

## Answer

1. **Name**: keep "Oscar", "Oscars", "Academy Award(s)" and the statuette out of the app's name, web address and icon. Mention the awards only in descriptive text, with a "not affiliated with the Academy" line.
2. **Privacy**: assume Brazil's privacy law (LGPD) applies. Being an individual with a free app probably does not exempt a site open to the public.
3. **Photos and public Ballots**: allowed as a condition of using the app, if people are told prominently before they join.
4. **Age**: 18+ is the simplest fit. If Brazil's 2026 law on minors online covers the app, always-public photos and Ballots clash with it.
5. **Google sign-in**: works for everyone without a review, but Google's policy requires one for public apps. It needs a home page and privacy page on a domain you own. Allow a week.

## Required before January 21

"Required" means a law, Google or the Academy says so. The Academy's rules are its own position, not legislation.

| What | Source |
| --- | --- |
| No "Oscar" or "Oscars" in the title | [Academy regulations][ampas], item 7 |
| No statuette as logo or decoration | [Academy regulations][ampas], item 5 |
| Privacy page: purposes, duration, who runs the app and how to reach them, sharing, people's rights | [LGPD][lgpd], art. 9 |
| Prominent notice that the photo and Ballot become public, because joining depends on it | [LGPD][lgpd], art. 9 §3 |
| Text in Portuguese on data leaving Brazil: country, purpose, duration, safeguards. It can sit in the privacy page | [ANPD Resolution 19/2024][res19], art. 17 §§2-3 |
| A contact channel for data requests, and a simplified record of what is processed | [ANPD Resolution 2/2022][res2], arts. 9 and 11 |
| Free deletion on request | [LGPD][lgpd], art. 18; [Marco Civil][mci], art. 7 X |
| Public home page describing the app, linking the privacy page, on a verified domain you own | [Google requirements][greq] |
| Google brand verification for a production app | [Google OAuth policies][gpol] |

## Advisable

- Require 18+ at sign-up, and have the Admin refuse anyone who appears younger.
- Never add entry fees, pots or prizes. Betting is among the things [barred to minors][faq].
- Delete Comments with the account instead of anonymising them.
- Use a custom domain, not `web.app`.
- Publish a short terms page too: Google's pages disagree on whether it is [required][gpol] or [optional][gbrand].
- Settle the name first: changing it, the logo or the links [means verifying again][gbrand].

## Evidence

### Name and icon

The [Academy's regulations][ampas] say:

- Its marks need a licence unless the regulations allow the use. Permitted uses carry ® and credit the Academy (item 3).
- "OSCAR" and "OSCARS" may not be in the title of an outside online or digital publication, or of a **commercial** web site (item 7). "ACADEMY AWARD(S)" in such titles needs written consent (item 8).
- The statuette may not be a logo or decorative motif in an outside digital publication (item 5).
- Editorial text may name the awards without the ® notice (items 3 and 20).

The rules do not mention domains, apps, fan use or ballots. Domain panels have still sided with the Academy, [transferring `oscars100th.com`][wipo09] and [cancelling `oscartv.com`][wipo03]. Both owners had commercial aims, so a free fan app is a different case.

Google adds its own limit: app names must not be [confusable with other organizations' brands][gbrandhelp].

Brazil's [trademark law][lpi] (art. 132 IV) protects non-commercial mentions of a mark in publications. That supports descriptive text, not a name. The Academy's brand site lists [permissions@oscars.org][brand] for questions.

### LGPD

**Does it apply?** It covers individuals too (art. 3), except for *exclusively* private, non-economic ends ([art. 4 I][lgpd]). The regulator, ANPD, says the law applies when an individual's purpose is [not exclusively private][acad] (p. 33, about research). We found no ANPD statement on free public apps.

**Small operators.** Individuals can count as [small operators][res2] (art. 2 I), which need no data protection officer (art. 11). High-risk processing, such as large-scale use of minors' data, loses that relief (arts. 3-4).

**Legal basis.** Consent must be free, informed and specific (arts. 5 XII and 8). Because the photo is mandatory, "providing the service the person asked for" (art. 7 V) looks sturdier than consent. This is our reading.

**Photos.** Unless they authorised it, people can stop uses of their image that harm their honour or serve commercial ends ([Civil Code][cc], art. 20).

**Data abroad.** Firebase Authentication [runs only in the US][fbpriv]. Transfers need a legal mechanism (art. 33). Google's [cloud data terms][cdpa] include Brazil's standard clauses, and [cover Authentication and Firestore][fbterms].

**Breaches.** A breach that may cause relevant risk or harm must be reported to ANPD and the people affected (art. 48) within [three working days][incident]. [Resolution 2/2022][res2] (art. 14) doubles this for small operators.

### Children and teenagers

**LGPD.** Under-12s need a parent's specific consent, and games may not demand more data than strictly necessary ([art. 14 §§1 and 4][lgpd]). For teenagers, their best interest must prevail ([ANPD statement 1/2023][enun]).

**ECA Digital** ([Law 15.211/2025][eca]) has been in force since 2026-03-17. ANPD gave providers [until 2027-03-17 to adapt][ageNews] on age checks, three days after the Ceremony. The other duties already apply.

- It covers services aimed at minors or *likely to be accessed* by them. That takes three things together: appeal, easy access and significant risk (art. 1).
- [ANPD's guide][forn] presumes social networks and electronic games are covered, unless shown otherwise (p. 31). Being free does not exempt a service (pp. 13-14), though size and non-profit nature can soften the duties (p. 9).
- If covered, privacy must default to the most protective setting (art. 7). In social networks, accounts of [under-16s][ageGuide] must be linked to a guardian's (art. 24; guide p. 19).
- Providers must offer a way to report violations and remove content that violates minors' rights once notified (arts. 28-29).
- With no revenue, fines run from R$10 to R$1,000 per registered user (art. 35).

**Why 18+.** At 16 or 17, the art. 7 default would still conflict with the settled photo and Ballot rules. An 18+ rule lowers the risk but does not by itself take the app out of the law (guide, pp. 32-33). Low-risk services [need no age check][ageGuide] (p. 43).

### GDPR

It reaches an app outside the EU that [offers services to people in the EU][gdpr], even free, or monitors their behaviour there (art. 3(2)). Being reachable from Europe is not enough without signs of targeting (recital 23), so an app with no European promotion probably falls outside. If it applied, an EU representative could be needed (art. 27).

### Google sign-in

- **Scopes**: with only name, email and profile, there is [no warning screen, test-user list or 100-user cap][gaud].
- **Who must verify**: apps in production. Google exempts those used by [fewer than 100 people the owner knows personally][gpol].
- **Without verification**: people see [only the app's domain][gbrandhelp], not its name or logo.
- **Timing**: usually [minutes, or 2-3 business days][gbrand] if reviewed by hand. A pass must be published within 7 days.
- **Domain**: proven in Search Console. A developer reported [`web.app` failing][forum] even so, with no answer from Google.

### Account deletion

Data must be erased when its use ends, except for legal duties, research, permitted transfers, or anonymised data only the app uses ([LGPD][lgpd], art. 16). The duty to keep access logs for six months covers only [companies operating for profit][mci] (art. 15).

| Data | Suggested handling |
| --- | --- |
| Google ID, email, display name, photo and copies | Erase |
| Ballots, share links, Group memberships | Erase |
| Push identifiers | Erase; Firebase [keeps them until told to delete][fbpriv] |
| Comments | Erase; the text itself can identify someone |
| Leaderboard place | Remove the row and re-rank; keep only totals |
| Groups they created | The law does not say. Hand over or delete, and remove the creator's name |

Tell people that Google can take [up to 180 days][fbpriv] to clear sign-in data, and that images already shared cannot be recalled.

## Unclear

- **Academy rules**: whether a free app is a "publication" (item 7) or "editorial" (item 20). Whether "Oscar" is registered in Brazil was not checked.
- **ECA Digital**: whether a prediction game is an "electronic game" (the law does not define it), or public Comments create "significant risk". [The guide][forn] does not treat a forum that is incidental to a service as a social network (p. 17), but its example is a closed school platform.
- **Transfer clauses** for Hosting, Realtime Database and Cloud Messaging: their [separate terms][fbdpa] do not name Brazil.
- **Firebase's terms** ask users to confirm a [trade, business or professional purpose][fbterms]. The effect on a hobby app is unclear.
- **Liability for Comments**: the Supreme Court revised its ruling in June 2026. We could not open its site; search excerpts suggest a notice can be enough, with court orders still the rule for offences against honour. **Unverified.** Acting quickly on reports is the safe course.
- **Deletion deadline**: we found no fixed number of days.
- **Not researched**: US children's privacy law, and rights to nominee photos and posters (issue 4).

## How this was read

The ANPD guides, the GDPR and Google's sign-in pages were read directly. The Academy's page, Brazilian laws and resolutions, domain decisions and Firebase terms were read through a tool that summarises, so recheck exact wording before relying on it.

[ampas]: https://www.oscars.org/legal/regulations
[brand]: https://brand.oscars.org/oscars
[wipo09]: https://www.wipo.int/amc/en/domains/decisions/html/2009/d2009-1523.html
[wipo03]: https://www.wipo.int/amc/en/domains/decisions/html/2003/d2003-0706.html
[lpi]: https://www.planalto.gov.br/ccivil_03/leis/l9279.htm
[lgpd]: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm
[mci]: https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm
[cc]: https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm
[eca]: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15211.htm
[res2]: https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022
[res19]: https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024
[acad]: http://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/web-guia-anpd-tratamento-de-dados-para-fins-academicos.pdf/@@display-file/file
[incident]: https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis/comunicacao-de-incidentes-de-seguranca
[enun]: https://bibliotecadigital.mj.gov.br/bitstream/1/10215/2/Enunciado_ANPD_2023_1.html
[forn]: https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-fornecedores-de-produtos-ou-servicos-de-tecnologia-da-informacao.pdf
[ageGuide]: https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-mecanismos-de-afericao-de-idade.pdf
[ageNews]: https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-publica-guia-sobre-mecanismos-de-afericao-de-idade-e-estende-prazo-para-plataformas-se-adaptarem-a-implantacao-dessas-solucoes
[faq]: https://www.gov.br/anpd/pt-br/assuntos/eca-digital/perguntas_respostas_eca_digital_30072026.pdf
[gdpr]: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32016R0679
[greq]: https://support.google.com/cloud/answer/13464321?hl=en
[gpol]: https://developers.google.com/identity/protocols/oauth2/policies
[gbrand]: https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification
[gbrandhelp]: https://support.google.com/cloud/answer/15549049?hl=en
[gaud]: https://support.google.com/cloud/answer/15549945?hl=en
[forum]: https://discuss.google.dev/t/oauth-branding-verification-fails-despite-verified-firebase-hosting-domain-ownership/418634
[fbpriv]: https://firebase.google.com/support/privacy
[fbterms]: https://firebase.google.com/terms
[fbdpa]: https://firebase.google.com/terms/data-processing-terms
[cdpa]: https://cloud.google.com/terms/data-processing-addendum
