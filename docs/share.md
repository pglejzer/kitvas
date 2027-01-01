# Share a draft

Show one draft to other people, in one of two ways.

| Way | Who can comment | What they need | When it works |
| --- | --- | --- | --- |
| Live, through Cloudflare | Up to 10 guests with your link | A browser, no account | While your studio runs |
| [A page on claude.ai](#a-page-on-claudeai) | People you invite by email | A Claude account | Also with your computer off |

## Live, through Cloudflare

Guests open the draft in their browser while you work on it, see every change as you make it, point, select and comment. They need no account and install nothing.

Sharing live is tried on Windows. On Linux and macOS it is **experimental**.

### Before you start

kitvas uses `cloudflared`, Cloudflare's free program for the tunnel. Install it once, no account needed. The Share panel shows the command for your system, with the others under "Your system".

Windows:

```bash
winget install --id Cloudflare.cloudflared -e
```

macOS:

```bash
brew install cloudflared
```

Debian and Ubuntu:

```bash
sudo mkdir -p --mode=0755 /usr/share/keyrings
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' | sudo tee /etc/apt/sources.list.d/cloudflared.list
sudo apt-get update && sudo apt-get install -y cloudflared
```

On another system, use [Cloudflare's downloads page](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/). Then press **Check again**.

Keep `cloudflared` at 2026.10.2 or newer: older versions trust [certificates that were compromised](https://blog.cloudflare.com/emudhra-certificate-compromise/) in October 2026.

### Start sharing

1. Open the draft in the studio, press **Share** in its bar and keep **Live, through Cloudflare**, which is chosen at first.
2. Read the notice. Check the page for customer data, prices and unreleased work.
3. Tick "I understand that I am sharing this draft on the internet." and press **Start sharing**. Opening the tunnel takes about 10 seconds.

The button says **Starting** until Cloudflare has turned the new address on. That takes seconds on a good day. Since mid December 2026 it can take several minutes at busy hours, which [Cloudflare knows and is working on](https://github.com/cloudflare/cloudflared/issues/1835). Go on working: kitvas tells you when guests can join.

One draft is shared at a time. Only your click starts a sharing: no command does.

### Give each person a link

Type a name for the person under "Guest's name, letters only" and press **Add guest**. Under "Your name for guests" you set what they call you. Pick how to hand the link over:

| Way | What you do | When |
| --- | --- | --- |
| Magic link | **Copy magic link** and send it. It works once, and whoever opens it first is in. | You send it straight to the person. |
| Link and code | **Copy link**, and tell the code another way, such as by phone. | The message may be seen or passed on: the link alone opens nothing. |

### What guests see and do

A guest opens the link, types their name (the one you gave is filled in) and, without a magic link, the code, then presses **Join**. A name has letters of any alphabet, at most 20, and no one else there may have it. They can change it later under **People**, and you always see whose link it is: "Here now, as Kasia".

- You lead what is shown: the version, state, options and width. On a phone the draft takes the phone's own width. A guest zooms, pans and scrolls on their own. **Follow**, beside your name under **People**, scrolls their page with yours, also on a phone. It ends when they scroll by themselves or press it again. If you compare versions or open another draft, guests keep what you showed last.
- They see your changes and Claude's as they happen, and pointers and selections with names, also when your widths differ: a pointer then stands on the same element.
- "Show where Anna is" moves your view to them. **Leave** takes a guest out, and **Come back** brings them in again.
- On a phone they see the draft as it is on their phone, and **Host's view** shows the width you have on screen. They point with a tap and comment.

They cannot edit the draft, open your other drafts, reach Claude or follow a link to another screen ("This screen is not shared.").

### Comments

While you share, you and your guests write comments on the page itself. Right-click an element and pick **Add comment**. On a phone, a long press opens the list to write about that element. One element takes as many comments as people write.

- **Numbers.** Every open comment stands on the page as a number in its author's colour, at the top right corner of its element. 1 is the oldest. In a list of cards or rows, the number stands at the one card or row it is about. More than four on one element show as three numbers and a count of the rest, such as "+2".
- **Read and reply.** Put the pointer over a number to open a small window with who wrote, when, the words, the replies, thumbs up and a field for one more. Press the number to keep the window open. Esc closes it, and so does a press elsewhere, unless it holds words you have not sent.
- **Edit and delete.** Right-click an element with your own comments for **Edit comment 3** or **Delete comment 3**, where 3 is the comment's number. Everyone edits and deletes their own. You can also delete anybody's and mark a comment as done; you cannot change somebody else's words. A done comment leaves the page and stays in the list with its number.
- **Hide the numbers.** The eye at the top of the list hides them and shows them again, only on the screen of the person who presses it, until they close the tab. **Add comment** shows them again too.
- **The list.** Yours is the **Comments** pane on the left. Guests have a column on the right, or a sheet on a phone. The newest comment comes first, with the field at the top. The field writes about the element you selected; the cross beside the element's name makes it about the whole draft. Each comment names its element, and a press on that name takes you to it. On a phone, a tap on a number opens the list at that comment.
- **After the sharing.** The numbers stay. You can still answer, edit, delete and mark as done, but a new comment waits for the next sharing.
- **Limits.** A comment or a reply has at most 500 characters, and a draft holds at most 500 of both.
- **Where they are kept.** They stay on your computer, in kitvas's data folder and not in your project, so Claude does not read them. Guests also see the ones that were there before the sharing. Deleting the draft for good deletes them.

### End it

- **One person.** **End access** beside their name works at once.
- **Everyone.** **Stop sharing**, or `kitvas share stop` in the terminal.
- **By itself.** It ends when you stop the studio, when the draft is deleted, when `cloudflared` stops, and 10 minutes after your last studio page closed. While you share, the studio does not stop for being idle.

When it ends, the draft leaves the guests' screens and one sentence stays.

The next sharing has a new address, so old links are dead. `kitvas share` says whether a draft is shared and who is in (see [commands](commands.md#share)).

### When something does not work

| You see | Why and what to do |
| --- | --- |
| "Link closed after 5 wrong codes" | The link is dead. Press **New link** beside the name. |
| A spent link opens nothing | A link works once, and afterwards only in the browser it was opened in. A chat app's own browser is another browser. |
| The person moved to another browser or device | Press **New link** beside their name and send it. |
| "Connecting again" | Wait. The connection comes back by itself. |
| "No connection. The sharing may be over." | Check with the person who shared it. The draft is hidden until the connection is back. |
| "The tunnel did not open." | The message says why. When `cloudflared` ended by itself, try again in a few minutes. When it did not reach Cloudflare, check your internet connection: a company network may block tunnels. |
| **Starting** stays | Wait: starting again gets a new address, and its wait begins again. When your network blocks `trycloudflare.com`, kitvas cannot see whether the address works, so after a few minutes it lets you add guests anyway, and the first link may need some minutes more. |

### What to be careful about

- Cloudflare carries the traffic and could read it.
- The draft's own code runs in your guests' browsers. kitvas closes the network to it, but no page policy covers WebRTC, so that code could send out what the page shows, your guests' names and where they point. Share only a draft whose code you trust.
- Anyone at a guest's open browser is that guest, until you end their access.
- What a guest has seen or saved cannot be taken back. Share nothing you may not show.
- Do not let Claude drive the studio's page while you share.

What you share, with whom and why is your decision. kitvas takes no responsibility for it. How the sharing is protected is in [security](security.md).

## A page on claude.ai

The other way puts the latest version of a draft on claude.ai as a private page. People comment when it suits them, and Claude turns the comments you pick into a new version at the same address.

You need Claude Code signed in with `/login` on a Pro, Max, Ultra, Team or Enterprise plan. With an API key, Bedrock, Google Cloud or Foundry it is off ([Claude Code's page](https://code.claude.com/docs/en/artifacts)).

1. In Claude Code, type `/kitvas:handoff claude <slug>`. In the studio, **Share** and then **A page on claude.ai** shows the steps and the command to copy. The studio itself puts nothing on claude.ai.
2. Claude says what goes up and who can open the page now. It waits for your yes, unless your project's decisions say to send without asking. When others can open the page, it always asks. claude.ai keeps the page, so check it for customer data, prices and unreleased work.
3. You get the link. The page is private.

**Invite people.** On the page, open **Share**, add their email (at most 50 people) and give the role Commenter. To comment, each person needs a Claude account and the role Commenter or Editor. While the page is also open to "Anyone with the link", invited people cannot comment, and a visitor with only the link sees no comments ([sharing on claude.ai](https://support.claude.com/en/articles/9547008-share-artifacts)).

**Apply the comments.** Say "apply the comments" to Claude. It lists the open comments with numbers, you pick, and it makes a new version and puts it on the same page. Your own comment that you send to Claude on the page reaches an open session by itself. Other people's comments wait until you ask.

**What the page does not show.** It opens in the draft's default state with the default options, and has no switch for states, options or versions. A comment names its element, but not which inner page or state was open.

claude.ai reviews every file. One file it cannot review, such as an AVIF or HEIC picture, closes that version to everybody outside your organization. Claude names such files before it sends.
