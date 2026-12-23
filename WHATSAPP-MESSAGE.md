# WhatsApp invitation messages

Copy one of the messages below, paste it into WhatsApp, add the invitation link
on its own line, and **wait 2–5 seconds for the preview card to appear** before
pressing send. WhatsApp should show:

- the preview image with **Fauzan & Afiqah**, the date, location and QR code
  (`assets/share-preview.jpg`)
- the title **Fauzan & Afiqah — Wedding Invitation**
- the link **https://poji-dev.github.io/WeddingInvitation/**

> The preview must be generated first: run `npm run share` after changing
> names, date, venue or hashtag, then commit and push both `assets/share-preview.jpg`
> and `index.html`.

---

## 1. English — formal invitation (recommended)

```text
Assalamualaikum and greetings 🌿

With joyful hearts, we invite you to the wedding of *Fauzan & Afiqah* on *Saturday, 14 August 2027*.

Please open our invitation for the full details, location map (Google Maps / Waze) and RSVP:
https://poji-dev.github.io/WeddingInvitation/

Kindly RSVP by *14 July 2027* so we can reserve your seat.

We hope to celebrate with you! 🤍
```

## 2. Bahasa Melayu — jemputan rasmi

```text
Assalamualaikum & salam sejahtera 🌿

Dengan penuh rasa syukur, kami menjemput tuan/puan ke majlis perkahwinan *Fauzan & Afiqah* pada *Sabtu, 14 Ogos 2027*.

Sila buka jemputan kami untuk butiran penuh, lokasi (Google Maps / Waze) dan RSVP:
https://poji-dev.github.io/WeddingInvitation/

Mohon RSVP sebelum *14 Julai 2027* untuk tempahan tempat duduk.

Terima kasih, dan kami berharap dapat meraikan hari bahagia ini bersama tuan/puan. 🤍
```

## 3. Short / casual (family & close friends)

```text
Hi! 🤍 We're getting married on *Saturday, 14 August 2027* — Fauzan & Afiqah.

Our invitation, map and RSVP form are here:
https://poji-dev.github.io/WeddingInvitation/

Please RSVP by *14 July 2027*. See you there!
```

## 4. Gentle RSVP reminder

```text
Assalamualaikum! Just a gentle reminder to RSVP for our wedding on *14 August 2027* 🤍

Details, map & RSVP:
https://poji-dev.github.io/WeddingInvitation/

Kindly respond by *14 July 2027*. Thank you!
```

---

## Optional venue line

Once the real venue is confirmed, you can add this line after the date
(replace the brackets):

```text
📍 [Venue name]
```

The website shows the venue name and pinned map automatically from `config.js`
(the address is used only for the map pin and is not shown as text), so this
line is optional — the link card and page carry the details.

## Tips so the link looks trustworthy

1. **Send from your own WhatsApp account** (not an unknown number). A message
   from someone the guest recognises is the best anti-scam signal.
2. **Paste the link on its own line** and wait for the preview card to load
   before sending. If you paste and immediately send, WhatsApp may send a plain
   link without the image.
3. **Use the preview image for WhatsApp Status / Instagram Story** too:
   `assets/share-preview.jpg` is 1200 × 630 with the names, date, QR code and
   location on it.
4. **Old generic preview still showing?** WhatsApp caches link previews. Send
   the link once with `?v=2` at the end
   (`https://poji-dev.github.io/WeddingInvitation/?v=2`) to force a fresh fetch;
   the page still works the same. If it still shows the old card, wait a day or
   clear WhatsApp's cache / reinstall is not needed.
5. **Keep it private:** send via individual chats or a WhatsApp Broadcast List
   (not a group) so guests' phone numbers stay private from each other.
6. **Avoid link shorteners** (bit.ly and similar): they hide the real address
   and make guests more suspicious, not less.
7. If someone asks "is this real?", tell them to open the page and check the
   couple's names, date, map and the RSVP form — and that they can reply to
   you directly if anything looks odd.
