# Polish (`pl_PL`)

There is no official Compassion International glossary for Polish. This one was first derived from the MyCompassion portal's strings in the seven languages that already shipped, by carrying the *intention* behind their word choices into Polish. Its core term family is now the one Compassion Polska chose for its own public: the foundation's founder, a native speaker, writes about sponsorship with *wspierać* and calls the sponsor *opiekun*. It is also the worked example of `new-language.md`: its rejected alternatives show the tests a term has to pass, and the change of core term shows that a country's own choice outranks a derived one.

## The core term family: `wspierać dziecko`

Compassion Polska speaks of *supporting a child*: the call to action is **Wspieraj dziecko**, the programme **program wspierania dzieci**, the sponsor **opiekun**. Like the Italian `sostegno`, it names what the sponsor does rather than a title the sponsor holds, and it is the word Polish readers meet in the foundation's own copy.

| EN | PL | note |
|---|---|---|
| sponsorship (the commitment, the programme) | **wspieranie dziecka**, **program wspierania dzieci** | not countable: count the children instead (below) |
| to sponsor a child | **wspierać dziecko** | the call to action is **Wspieraj dziecko** |
| Sponsor a child (button) | **Wspieraj dziecko** | |
| Sponsor me | **Wspieraj mnie** | gender-neutral |
| you are sponsoring | **wspierasz** | gender-neutral, unlike `jesteś opiekunem` |
| become a sponsor | **zacznij wspierać dziecko** | gender-neutral; `Zostań opiekunem` fits warm copy addressed to everyone |
| sponsor (noun) | **opiekun** | where a noun is needed; the verb `wspierasz` avoids the reader's gender |
| sponsored child | **wspierane dziecko** | model names and legal text |
| your sponsored child | **Twoje dziecko** | in warm copy: the context already says which child |
| my sponsorships, number of sponsorships | **wspierane dzieci**, **liczba wspieranych dzieci** | one sponsorship is one child, so count the children |
| ended sponsorships | **dzieci, których już nie wspierasz** | to confirm with Compassion Polska |
| start of the sponsorship | **początek wspierania** | |
| Sponsorship Plus / Sponsorship+ | to confirm with Compassion Polska | |

Keep `opiekun` away from the law: it is also the legal guardian of Polish family law (`opiekun prawny`, Kodeks rodzinny i opiekuńczy). Never write `opiekun prawny`, and never suggest that the sponsor takes care of the child day to day: the local church does.

### Rejected alternatives

| Rejected | Why |
|---|---|
| `patronat` / `objąć dziecko patronatem` / `patron` | The first glossary's choice, by analogy with the godparent words (and used by SOS Wioski Dziecięce, "Patron SOS"). Compassion Polska does not use it: it reads formal and institutional in warm copy, and its founder's words are `wspierać` and `opiekun`. |
| `sponsor` / `sponsoring` / `sponsorowane dziecko` | The loanword `sponsoring` carries a well-known pejorative sense when it is about people. |
| `adopcja na odległość` / `adopcja serca` | The dominant term in the Polish sector, but Compassion refuses adoption wording for this relationship. |
| `podopieczny` | A ward, someone in the sponsor's care: it suggests a care the sponsor does not give. Say `Twoje dziecko` or `wspierane dziecko`. |
| `wsparcie` as a count noun (`wsparcia`, `Twoje wsparcia`) | Unnatural in the plural. Count the children (`wspierane dzieci`) instead. |

## Form of address: informal `Ty`, **capitalised**

Address the reader in the **second person singular** (`możesz`, `Twoje dziecko`), never `Pan/Pani`:

- `Pan/Pani` forces gender agreement on adjectives and participles, and the reader's gender is unknown.
- The present tense of the second person singular is gender-neutral.
- The child-voice timeline, "Sponsor me" and the prayer commitments are meant to read as intimate; a formal register reads wrong there.

Direct-address pronouns are **capitalised**: `Ty, Ciebie, Tobie, Cię, Ci, Twój, Twoja, Twoje, Twoim, Twojego, Twoich`. Verbs stay lowercase, and the reflexive `swój` is never capitalised. This courtesy marker is what makes informal address acceptable to readers who would expect `Pan/Pani`. Evidence:

- Odoo's own Polish uses 141 capitalised `Twój` forms against 19 lowercase, and no `Pan/Pani` in its portal, website or signup modules.
- Polish NGO donor copy (SOS, Caritas, Salezjanie, Maitri, UNICEF, Szlachetna Paczka) capitalises almost unanimously.
- The Microsoft Polish style guide prescribes it; the Rada Języka Polskiego calls it *"nie tylko poprawne, ale wręcz wskazane"*.

Backend strings (field labels, model names) stay impersonal noun phrases, with no second person. Wherever a text does address the reader, help text included, the capitals apply.

## Money: three distinct words

| EN | PL |
|---|---|
| gift (a present sent to a child) | **prezent** |
| donation (money to a fund) | **darowizna** |
| contribution (the monthly payment) | **wpłata** |
| Open contributions (unpaid instalments) | **Do zapłaty** |
| Monthly contribution | **Wpłata miesięczna** |
| Monthly / One-time gifts (money) | **Darowizny miesięczne / jednorazowe** |
| Giving / donation limits | **Limity darowizn** |
| fund | **fundusz** |
| amount | **kwota** |

"Gift of compassion" is **`dar nadziei`**, following the German, French and Italian rename to *Gifts of Hope*.

## Other settled vocabulary

| EN | PL |
|---|---|
| letter / letters | list / listy |
| correspondence | korespondencja |
| template | szablon |
| draft | wersja robocza |
| inbox | skrzynka |
| pray for | modlić się za |
| child protection charter | karta ochrony dziecka |
| church partner / frontline church partner | kościół partnerski / lokalny kościół partnerski |
| community | społeczność |
| project (the child's Compassion centre) | projekt |
| testimony (a faith testimony) | świadectwo |
| impact statement | opis wpływu |
| salutation (the Mr/Mrs field) | zwrot grzecznościowy |
| poverty / extreme poverty | ubóstwo / skrajne ubóstwo |
| released from poverty | uwolnione od ubóstwa |
| hope / encouragement | nadzieja / otucha |
| payment method / payment mode | metoda płatności / tryb płatności |
| dashboard / my hub | panel / moja strona |
| contact details ("Coordinates" in the portal) | Dane kontaktowe |

## Traps

- Timeline labels speak from the child's side, so avoid any verb whose form depends on the child's gender. A noun phrase, or a verb agreeing with a noun, works for every child: `Otrzymany prezent`, `Dotarł Twój list` (agrees with `list`), `Nowy list do Ciebie`, `Początek wspierania`.
- A string ending in a preposition is followed by a name the code inserts uninflected, and Polish declines names, foreign ones included: `list do Maria` is wrong, `list do Marii` is right. Rephrase so the name stands in the nominative, after a colon or as a label's value: `Adresat: Maria`.
- The sponsorship-search filters (`I'd like to sponsor a`, `Between the ages of`, `Who lives in`) are three **separate** headings, not one sentence. Translate them as standalone labels, so the gender buttons (`Chłopiec` / `Dziewczynka`) stay nominative.
- **"Either"** is the boy-or-girl filter option: `Obojętnie`.
- **"From" / "To"** on the letter card are sender and recipient, followed by a name.
- **"Statement"** on an impact line is the bullet's text: `Treść`, not `Oświadczenie`.
- `obciążyć` takes the accusative: `obciążyć kartę`, never `obciążyć na czymś`.
- `dewocjonalia` are rosaries and holy medals, not devotionals. `Bóg zapłać` means *thank you*, not *God bless*; that is `Niech Bóg Ci błogosławi`.
- Polish has **three** plural forms where English has two. Ages use the abbreviation **`l.`**, correct after every numeral (`3 l.`, `62 l.`), because `lat` is wrong after 2 to 4. Where a count cannot agree, restructure: `Wspierane dzieci:` + N.

## Writing conventions

- Sentence case for headings, menus and buttons, never English Title Case.
- Buttons are imperative: `Zapisz`, `Wyślij`, `Anuluj`.
- Polish quotation marks: `„ ”`.
- `&` joining two nouns becomes **`i`**.
- `2FA` stays as the acronym.
- Example name: `Jan Kowalski`, in place of `John Doe`.
