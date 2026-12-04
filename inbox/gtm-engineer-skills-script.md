source: document
origin: https://github.com/codeapplied/navigator/issues/1129#issuecomment-7412963361 (a script the job seeker pasted, speaker unconfirmed: fill-in blanks like "[My Name]"; not the job seeker's voice)

Since April, companies have posted more than 2,300 go-to-market engineer jobs, and in the US, the typical one that lists a salary pays around $160,000. In a survey of 228 go-to-market engineers, the typical person had been in the role for just 1 year. So, most people in the job are fairly new to it, which is good news if you're only starting now.

This is a crash course on the eight skills a good go-to-market engineer needs, and which industries are hiring the most. I'll also cover what to bring when you go for a role, and the order I'd learn everything in if I was starting out. Every number in this video has its source linked below, along with a free one-page learning path.

I'm [My Name], the co-founder of [My Company], a go-to-market agency that builds outbound go-to-market systems inside B2B sales teams. I share what we build on LinkedIn, where about 16,000 people follow along, and here on YouTube. We've booked over 2,000 meetings from over 30 B2B companies. That includes over 100 meetings and $650,000 in contract value from two enterprise deals at [Client Company A]. So, I know what the job involves from the work we do every day.

Clay came up with the term go-to-market engineer in 2023, and they make data and automation software for go-to-market teams. They say a go-to-market engineer builds automated revenue systems using AI, data enrichment, and workflow automation. Data enrichment just means filling in the details on each company and contact, like job titles and email addresses. They also said the role sits at the intersection of commercial thinking and technical building.

In practice, go-to-market engineers own the CRM, which is where the sales teams keep its contacts and deals. They also own the data and the tools connected to it. They build that with automation, AI, and where it's needed, code, and they work with sales, marketing, and revenue operations. They're measured on the pipeline they create and the revenue that it brings in. And about three-quarters of the companies hiring for the role don't have a go-to-market engineer yet. So, whoever gets hired is usually building those systems from scratch.

Now, you might be thinking this is just revenue operations, or RevOps, with a new title. RevOps is a team that looks after a company's sales systems and data. One analysis of about a thousand postings found that nine of the ten most common responsibilities were the same in both. The main difference was that go-to-market engineer postings led on building and automating workflows and RevOps postings led on owning the CRM. Postings jumped last year by 205% in the same analysis, though it counts RevOps roles as well. This year it's leveled off at around six to seven hundred new go-to-market engineer roles a quarter, and that's still a lot for such a new title.

Okay, so let's look at which industries are hiring. In 1 GTM's job data for the last 30 days, about a third of the roles were at software companies. Another 15% were at tech and internet companies. After that come the agencies and service firms that are around 19% across IT services, marketing services, and business consulting. Then financial services and security are about 3% each. About half of these roles are at companies with 50 people or fewer. Nobody I could find publishes growth by industry, so this is a snapshot of who's hiring right now. So software is where I'd aim first since the software and tech together are close to half of those roles.

Okay, here are the eight skills and I put the ones I care about most first. Each one has a number from the posting or the survey where there is one and a way to practice it this week.

1. Using AI Agents
The first one is using AI agents like Claude Code and Grokbot. You describe a job in plain English and they go and do it, including writing and running the code. Underneath those sits a large language model or an LLM like Claude. You can give it a prompt, which is just your instruction, or you can call it from a script through its API, which is how one program talks to another. That means that you can research companies, write first lines, and sort replies into categories across thousands of rows in one go.

About 63% of people in the survey use Claude Code. More than half of the job postings name LLMs or agents. Now, about a third of the postings do name Python, so some companies will ask for it, but I don't know any coding myself. I don't think you need to. The skill is spotting which jobs are worth automating and describing them clearly. The habit that goes with it is asking whether something can be automated by the third or fourth time you do it by hand.

Let me show you what I mean because with Claude Code, you can have several jobs running at once. In the first window, I'm asking it to clean up a CSV of 200 leads and remove the duplicates. In the second, I'm asking for a webhook. That's a small piece of code that gets pinged when something happens in another tool. This one posts new replies into Slack. And in the third, I'm asking for a script that checks whether each company's website is still live. While those run, I'll review whichever one finishes first, so I'm never sitting there waiting.

The webhook's done, and a test message has landed in Slack. The website check has given me a table with the dead sites flagged. But the CSV one is wrong. It's treated everyone with a Gmail address as the same company and thrown a load of them away. That's why I check five rows by hand before I trust any output, like I would with any new junior reps' first emails. So, I tell it to ignore the free email domains and run it again, and now the count looks right. To practice, take something you've done in a spreadsheet three times and ask Claude Code or Grokbot to automate it. Then check a few rows of what it gives you by hand, the way I just did with the CSV.

2. GitHub and Railway
Second is getting comfortable with GitHub and Railway. GitHub is where code lives. It's folders called repositories. It keeps every version of your script, and you can share them with your team. If a change breaks something, you can go back to the version before. Railway hosts and runs your apps and scripts on a server, so they keep running without your laptop being open.

An example is a script that pulls in new leads every morning. Most sales tools only do what they were built to do. So, when you need something they don't do, like pulling replies out of your inbox and into Slack, you write a small script. You keep it in GitHub, and you run it on Railway. And Claude Code can set up both of them if you ask it to. Try taking the Slack script from the demo, saving it as a GitHub repo, and deploying it on Railway.

3. Clay
Third is Clay, which I mentioned at the start. It pulls data from lots of different providers into one table, so you can find companies and contacts and enrich them with things like email addresses and the software each company uses. Then you check they fit by who you sell to and build outbound lists. It's named in about 56% of the postings, and 84% of the people in the survey use it.

A good example is finding somebody's work email address. Clay can try one data provider first. If that one has nothing, it moves on to the next till it gets an address that's been verified. That's called a waterfall. Each provider covers different people, so checking several finds more addresses than any of them would alone. We still use Clay for our own work and for clients, and we still like it a lot. A good exercise is to take 20 companies you'd like to sell to and build one table that says why you'd call each one today. Clay has a fantastic course called Clay University, which is where I would start.

4. Signals
Fourth is signals. A signal is something that happens at a company which gives you a reason to contact them now. It might be a company hiring for the person you'd sell to, or a new funding round. It might be a new head of sales, or somebody looking at your pricing page. The skill is knowing which signals actually lead to a meeting, and you can find that out from your own deals.

Take the deals that you've already won and look at what was true about each company before the first meeting. See which of your signals show up most often. After that, I would pick three signals, run each one on a small list for 2 weeks, and count which gets the most replies.

Now, that's the first four. If you're a founder or a sales leader and you'd rather have somebody build that than learn it, that's what we do at [My Company]. [Client Company B], a UK background screening company, had no outbound systems at all when they came to us. The system we built booked 17 enterprise meetings and $312,000 in new deals. We put a forward-deployed go-to-market engineer inside your team to build it out with you using your CRM and your tools. You own it at the end. There's a free 30-minute call link below, and skill five is next.

5. CRM Data
Number five is CRM data. That means knowing how a sales team's records are laid out in Salesforce or HubSpot, and how to put information into them properly. Salesforce turns up in the most postings—97 of the 162 October roles that listed tools, with HubSpot in 57. What matters is the structure, which is the companies, people, and deals, and a field on every record that says where it came from. Without it, you can't say which campaign made the money, and that's the first thing that any sales leader is going to ask. HubSpot and Attio [or Ahrefs] both have free plans if you're learning, and the ideas carry straight over to Salesforce. So, to practice, port your Clay table into one of them and build out a deal pipeline with a source field on every record.

6. The Sequencer
Number six is the sequencer, which is the tool that sends your emails in the right order from the right inboxes. We use Instantly for that. A sequencer is just a set of steps with waits in between, like email one, wait 3 days, then a short follow-up. The part that catches people out is deliverability, which decides whether your email lands in an inbox or in spam. It comes down to sending from a domain that's separate from your main company one. You also warm the inboxes up, which means building its sending reputation gradually before you use it fully. Then you watch the bounce rate every week, which is your share of the emails that never arrive. To practice, buy a spare domain and maybe set up two inboxes, warm them up for a couple of weeks, and then send to a small list of people that you'd be happy to hear back from.

7. Knowing How Selling Works
The seventh is knowing how selling actually works, which mostly comes from having done some of it yourself. It helps a lot to have been an SDR, which is a sales development rep who books the first meetings. A role that carried a quota helps, too. You sat there with a list of cold leads and a target to hit, so you know what makes a lead worth calling. One write-up of a survey found that former SDRs were the biggest single group of go-to-market engineers at around 28%.

A big part of it is offer and copy sense. That means knowing who you're writing to, what you're offering them, and how to say it. One way to check is whether the offer gives them a reason to reply right now. Take [Client Company C], who helped martial arts gym owners grow. They had strong expertise, but no reliable way of finding clients. We started by rebuilding that offer, and then mapped the market and launched cold outbound. Over 8 months, their monthly revenue went from $21,000 to $82,000, with over 100 meetings booked. We also fed the messages that worked into their paid ads.

A lot of rebuilding an offer is writing down in one sentence who it's for and what they get. Then you check whether anybody outside your industry could repeat it back. You can practice by taking a company you know and writing its offer in one sentence. Then write the first email from it and read it out loud to someone who doesn't work in your field. If you haven't carried a quota, spend a day sitting with a rep or listening to their recorded calls. You'll hear the objections reps get and which opening lines get a reply.

8. Big Picture vs. Small Tasks
And the last one is keeping the big picture and the small tasks in your head at the same time. That's being able to plan a whole system in one page, then spend the afternoon fixing one field that isn't syncing between two tools. About 73% of people in the survey said they could point to a measurable revenue impact from their work. Pick any workflow you've built and write down the number it's meant to move and whose week it makes easier.

So that's the eight. Next is what to bring with you when you go for a role. Now, to be honest about experience, over half these postings ask for two to five years. Only about one in nine ask for less than two, which is awkward for a job that's been around for about three years. Over half the people in the survey, though, said that they got the role by teaching themselves the tools. About half said they learned from YouTube.

So if you're going for the role, I'd say come with things you already built. That could be Clay tables with a line on what each one is for, or a recorded walkthrough of something you built. It could be a GitHub repo of your scripts, or a write-up of a problem you solved and what changed afterwards. All of these matter because they let somebody else see how you work before they even speak to you. When I'm hiring, a repo and a few Clay tables tell me more than a CV with a long list of tools.

So here's the order I'd go in, and I'd use Claude Code or Grokbot for help with every step from day one:

Weeks 1–2: Clay and a free CRM with one table of 20 companies imported into it.

Weeks 3–4: Add a signal and a sequencer on a small list.

Month 2: Put a small automation on Railway with the code saved as a GitHub repo.

Month 3: Write the whole thing up on a page with real numbers, even if they only come from a small test list.

So all that comes together in one project—a small version of the system I described at the start. It's a list of companies, a reason to contact each one, an email written for each, and a record of what happens. It runs on its own with the code saved in GitHub. If you build that for one company you know well, you've got a project to show when somebody asks what you built.

And if you'd like us to build this system inside of your team

