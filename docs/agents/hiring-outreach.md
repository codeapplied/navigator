# Hiring outreach

After an Application goes out, write to the people at the company who hire for it: the hiring manager, the person the role reports to, and the recruiters. Taught by the job seeker on the Mercedes-Benz India run (Application 115, 2026-12-23); each rule below is their word from that run. This is a different job from `yaarjoy-navi-outreach`, which asks a GTM practitioner for a career call: there the text names no school and asks for no job; here it is a candidate writing to a company.

Every text still goes through `/yaarjoy-navi-write` (kind `outreach_message`, logged on the Job's Application) and `.claude/rules/mail.md` (preview, code, the job seeker's go on the exact text).

## Steps

1. **Read the post whole.** A LinkedIn post may carry its details in an attached document: open it full screen and read every page. Note who posted it: the company's own page, an employee, or a reposter (a jobs-channel owner is not the company). Done when you can name the role, the call to action, any address or phone, and the poster.
2. **Apply first**, by the post's own call to action. Outreach follows the application, never replaces it.
3. **Find the people**, in Pune or wherever the role sits, by LinkedIn people search on the company plus the unit's name, plus "talent acquisition" or "HR": the unit's head (likely hiring manager), the person a hire would report to, and one or two recruiters. A sister company with a similar name (a group's R&D or finance arm) hires separately: leave it out. Done when each person has a name, a title from their own profile, a location and a connection degree.
   - **Intro paths** (job seeker, 2026-12-23: "All iit madras connections, treat them as I know going forward"): read the mutual connections with each person. Mutual connections from IIT Madras count as people the job seeker knows: offer them as intro paths, strongest first, and ask one at a time so the target isn't sent several forwards.
   - **Follow the company** on LinkedIn once its page is read (the job seeker, 2026-12-23, SigNoz run).
4. **Connect on LinkedIn before any mail.** A Pending request is enough: mail the person the same day, without waiting for the accept, since an accept can take days (the job seeker, 2026-12-23: "After sending linkedin connect request it will take time. So whenever this situation turns up, mail them"). A plain request with no note when notes are used up. Already connected: a LinkedIn message first, then the mail. Already pending: leave it, never withdraw. Done when each person shows Pending, or a message is sent.
5. **Find each address.** No address found: LinkedIn only, or ask a colleague of theirs, already in touch, for it (the job seeker, 2026-12-23: "if no email found, stick to linkedin only or ask other collegues for their email id"). Only an address the company or the person published, or one an email tool marks **verified** (job seeker: "Verified is OK"). Grade whose it is: a rare full name is High; a common name, or a surname that only a data-broker site supplies, is Low. Done when every person has an address and a grade, or is marked "no address".
6. **Write each mail** by the rules below, show it with its preview code, send on the go, log it, and note the send on the Application row.
7. **Follow up** after 3 working days with no reply, on each channel, as a reply in the same thread (rule 8).

## Rules for the text

- **The reader's part is proven or left open.** Write that a person handles the posting only when the posting itself names them. Unsure: ask to be pointed to whoever handles it, "or, if it is with you, I would be glad to speak with you directly".
- **Match the ask to the person.** A recruiter or HR partner gets the pointer ask. A hiring-side leader gets a candidate mail: the proofs that match their unit's work first, then a short call about the role, with the pointer as the fallback.
- **Greet by first name only**, as their profile shows it, with no title such as Ms. or Mr. A first contact opens "Dear Nandita,". Anyone you already talk to, on any channel, gets their name and a comma, and the text carries on in the same paragraph ("Ben, picking up our LinkedIn chat here..."): no "Dear", no "I hope you are well", a short sign-off.
- **Link the person's name to their LinkedIn and link the job post**, in the HTML part (`--html-file`), so the job seeker can open both from the sent mail.
- **A Low-graded address carries a wrong-person line**: name the role you are writing to ("as the General Manager for the Digital Customer Unit, as your LinkedIn profile shows") and give a clean exit ("If this has reached a different Deepak, please accept my apologies and disregard it"). Use only the name the profile shows, never a surname a broker supplied.
- **After a form, add only what the form did not ask.** The form's questions show what the company screens for, and the reader already has those answers. Match the posting's other asks to proof the form never covered, and leave every form answer out of the mail (Understory, Application 116).
- **One conversation across LinkedIn and mail.** Every person with an address gets both a LinkedIn touch and a mail, even when a conversation is already running on one of them; a person marked "no address" gets LinkedIn only. Before each draft, read the whole history on every source, never one platform alone: the LinkedIn chat, Gmail to and from them (`navi-mail gmail list 10 "to:<address>"`, then `from:`), the Outlook job alias (`navi-mail outlook list 20`, then look for the person's name or address: it shows only mail received at the alias, with no search and no sent mail, so "nothing found" is not "no history"; heed its "searched only the newest" note), and the Application's notes and its logged Sent Documents. The draft continues where that conversation stands, even in a first mail: no fresh introduction, no repeated ask, nothing they said left unanswered (Stedi, Application 117: Ben had agreed to a call by LinkedIn two weeks earlier).
  - Continue, never copy: the mail carries what LinkedIn cannot (the Resume, the linked post, one proof line).
  - The later text names the earlier channel once ("I also sent you a note on LinkedIn this morning"); the first-sent text names the mail only as coming. A plain connection request with no note names nothing.
  - A reply is answered on the channel it came in on; the mail on the other channel still goes, carrying what that channel cannot (the Resume, the linked post).
  - LinkedIn and mail may go out the same day; a follow-up on the same channel waits at least 3 working days (step 7).
- **Humble and kind.** A favour is asked, with an easy no, worded fresh each time.
- **Signed "Navaneeth"** (the job seeker, 2026-12-24: "All my signature should go as navaneeth"): every message and mail ends on "Navaneeth"; the contact line (phone, email, LinkedIn) may follow it in a first mail. The full legal name appears only where a form or the From line needs it.
- **Written fresh for each person** (the job seeker, 2026-12-24: "Make sure not repeat the same words and sentence formation from earlier on case to case bases. Make it interesting for people to read and reply back... Be conversational"): read the last few messages sent before drafting, and carry over no stock line from them. Write the way one person talks to another, and end on one easy question that invites a story back.
- **Attach the Resume** to every mail, and mention the application already sent. Send from Gmail: only its `send` takes `--attach` (one file, up to 5 MB) and `--html-file`; Outlook refuses both.

## Tools

Keys sit in `/home/joy/.config/email-finders/` (one `.env` file each, mode 600, outside every repo); read them into a variable, never print them.

| Tool | Use | Limit found |
|---|---|---|
| Hunter | Domain pattern (`domain-search`), finder by name (`email-finder`), mailbox check (`email-verifier`) | Proves a mailbox exists, not whose it is |
| Apollo | LinkedIn-to-email match | Free plan refuses the API's `people/match`; the app on the job seeker's phone still does it |
| Surfe | LinkedIn-to-email match (`/v2/people/enrich`, Bearer key) | Key not yet working (2026-12-23) |

LinkedIn bans scraping extensions on a logged-in account: use the tools by API or their own sites, never as an extension on the job seeker's LinkedIn.

Phone numbers are skipped: no tool is used to find one, and no outreach goes by phone (the job seeker, 2026-12-23: "skip phone").
