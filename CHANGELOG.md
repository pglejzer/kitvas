# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.10.0] - 2026-12-30

### Highlights

- **Ten sketches to pick from:** Ask for a new screen and you get ten different sketches of it, side by side in the studio. You press the one you like and get the finished page.
- **A rework that asks first:** Before kitvas changes your page, it asks what bothers you and how far it may go, from small repairs to a new look.
- **Kits closer to your app:** A learned kit brings your app's dark mode, its menus and its theme, or a website's movement.

### Added

- **Ten sketches to pick from:** Ask for a new screen and you get ten different sketches of it, side by side in the studio, where you used to get two or three. Press "Choose this sketch" on the one you like best and kitvas makes the whole page from it. Forms, sign-in, checkout and settings still go straight to the page.
  - **Made to differ:** Each sketch learns its layout from another page made by people, and uses your words and your design system.
  - **Mix two, or ask again:** You can ask for a mix of two sketches, or for ten new ones when none fits.
  - **Gone after the pick:** The sketches are deleted when your page is ready, unless you choose to keep them. You can bring them back later from Deleted.
  - **A place of their own:** Drafts that wait for your pick are under Sketches in the studio, apart from your finished drafts.
- **Several pages in one draft:** Ask for a shop, a firm's site or an app, and kitvas asks whether you want one page or several clickable pages. You get one link, a menu that opens the pages, and Back in your browser works. What you pick on one page is still there on the next.
- **Your own app in drafts:** More of your app's components show in your drafts, where you used to see an error.
  - **Menus that mark the current page:** They work in apps made with Next.js, React Router (versions 5 to 8), TanStack Router and Gatsby. A draft stands on your app's home address, and a click on a link still opens nothing.
  - **Fonts in Next.js apps:** A component that loads its own font through Next.js shows too, in your kit's font.
- **A new look for a screen:** When you ask for a page, kitvas asks whether to keep the look of your app or try a new one. For a new one, you see your own screen in three or four looks, each learned from pages and apps made by people, and pick by eye.
  - **What stays:** Your words, your logo and your brand's colour. If your app has a dark mode, the new look has one too.
  - **In drafts only:** Your app is not touched, and handing a draft over does not yet carry the new look into your app's theme.
- **The built-in design system, parts for a shop:** Drafts of shops have two new parts.
  - **A product in a row:** Its picture, facts, price and delivery stand in one row, so products are easy to compare one under another.
  - **A scale:** A bar shows which part of a scale a product covers, such as coffee from espresso to French press.
- **The built-in design system, parts for any page:** Menus, photos, prices and lists can do more, and a new window asks about cookies.
  - **Menus:** "Bikes" in a menu can hold the kinds of bikes under it. The menu button can show on a tablet too, and what a screen reader says about it can be in the language of your page.
  - **Photos:** Press a photo to see it large, with the previous and next one a press away. You choose which part stays in view or keep the whole photo, and a product photographed on white can lie on a coloured background without a white box. A picture of a person or a bike with a see-through background can stand right on the page, in light and in dark.
  - **Prices:** A price can be large enough to be the first thing you see. On a phone it gets smaller.
  - **Price lists on a phone:** A table with several prices, such as for one day and for a week, can stack each row into its own block, so you do not scroll it sideways. A screen reader can read each price together with the name it belongs to.
  - **Every screen size:** Headings can have their own size on a wide screen. Tiles can stand up to four in a row on a tablet and three on a phone.
  - **Opinions in a row:** Longer texts, such as what customers say, can stand side by side in wider cards. You can also go through the row with the keyboard.
  - **Icons:** There are new ones for a phone call, a parcel, a bike, a bike helmet, a wrench, a skier, coins, a lifebuoy, Facebook and Instagram. A button with only an icon can take the accent colour, for example to call the shop from a phone's top bar.
  - **Asking about cookies:** A small window asks about cookies, and saying no is as easy as saying yes. A visitor can also choose which kinds to allow. Those choices take the whole screen on a phone, and nothing jumps when a kind is opened. The draft only shows the window, so the real site still has to remember the answer and block the cookies.
- **Back to the top of a page:** In a long page, "Top of the page" beside the zoom takes you back to its start. With several widths open, all of them go.
- **The check looks at more widths:** The check of a draft now opens your page at 600 and 1024 px too, beside 768 px. Claude and the critic look at the pictures from these widths, for example for an empty half of the page. You are also told when a row of links or buttons shows the browser's own scrollbar.

### Changed

- **A rework asks how far it may go:** Before it changes your page, kitvas asks what bothers you about it, offers three ways and says which one it would take. At the end it tells you whether what bothered you is gone.
  - **Refresh:** Your page stays as it is built. Sizes, spacing, contrast and the phone get better.
  - **Rebuild:** Your words, colours and typeface stay, and you pick a new layout from ten sketches. This is the default.
  - **New look:** Only your logo, your brand's colour and your words stay.
  - **Your own colours:** Give kitvas the address of a page, and a refresh or a rebuild keeps that page's colours and typeface. Before, it could come out in the colours of kitvas.
  - **What went missing:** kitvas tells you when a heading or a link of the old page is missing from the new one, or when a button became a plain link. Links inside a phone's menu count too.
  - **What a button opens:** kitvas asks what the buttons of your old page open, such as a drawer or a dialog, so the new page has them too.
  - **Every screen size:** From a page's address, kitvas finds, to the pixel, the widths at which your old page changes its layout. After a refresh or a rebuild, the new page changes at the same ones. Before, a tablet could get a desktop layout that did not fit.
- **Logos with an idea of their own:** For a logo, kitvas now first asks what is true of you and of nobody else in your trade. It never makes such a fact up.
  - **One clear idea each:** Every sketch shows one fact in one way that the whole drawing follows. It can be a word, a letter, a form that shows no thing, or a thing.
  - **Looked at while it is drawn:** Claude draws a logo itself, looks at it and draws it again. A new drawing stays only when it is better than the one before.
  - **What you see in it:** Before you pick, kitvas asks what each sketch looks like to you, so a logo that reads as another trade is found early.
- **Screens built for their job:** A new screen takes its sizes and its order from what people do on it.
  - **Screens people work in:** A dashboard, a list or a form could come out looking like a poster. Now you see the answer you came for first, the most frequent action takes one press, and the text and rows are as large as in a working app.
  - **Pages of a shop:** On a shop's home page, a list of products, a product or a cart, the search, the filters, the price and the cart button stand where buyers look for them. The sizes come from seven large shops kitvas measured. Each product in the draft has its own name, price and day of delivery.
- **The list of kits:** The kit your project uses now stands at the top. The search looks through all your kits, even with a filter on the left switched on.
- **The built-in design system, sliders on a phone:** The handle of a slider is now larger on a phone, so it is easier to grab.
- **The built-in design system, questions and answers:** The question is bold, so it stands out from the answer, and the answer opens and closes smoothly.
- **More choices in one option:** An option you switch in the editor can hold ten choices, up from six, such as ten products to switch between.
- **The critic:** When it judges a finished draft, the critic now also says whether the page looks made by AI and what gives it away.

### Fixed

- **Learned kits:** A kit learned from your app or a website is closer to the original.
  - **Dark mode:** An app with a light and a dark mode now gives a kit with both. Before, it could come out with one, and nobody told you.
  - **Apps built on Mantine and similar libraries:** Their components show in your own theme, where most of them used to show an error. In one app, 239 of 283 components show, up from 7, and most of the rest wait for data from the app's own server.
  - **A website's movement:** Drawers slide in, questions unfold and buttons fade, as on the site. Before, everything jumped from one state to the next.
  - **A website's phone layout:** The kit switches to the phone's layout at the width the site does, no longer at one of its own.
  - **A website's font:** When your project has the font installed as a package, the kit can show it. This works for kits from a Figma file or screenshots too. Before, kitvas gave advice that broke the kit.
  - **A theme you add:** A theme your project adds to a design system now changes all of its components and can bring its own typeface. Before, some kept their old colours, so a page came out in two looks. A dark theme you add to the built-in design system gets dark buttons and fields too, where they used to stay white.
- **Nothing is added without your yes:** When a page needs something your design system does not have, such as a high-contrast theme, kitvas now always asks before it adds it. Before, it could add it by itself when you had asked for no questions. A rule you give with "from now on" is also saved for the project only when you say yes.
- **Asking for a website:** A request such as "design a website for my bakery" now starts kitvas. Before, Claude could make the page without it, and your design system was not used.
- **One panel stays one panel:** Ask for a single panel and you get one, even when it is made of many parts. Before, its parts could end up as separate sections of the page.
- **Many studio tabs at once:** You can open as many studio tabs in one browser as you like. Before, the seventh one kept loading until you closed another.
- **The check of a draft:** Three things it got wrong are repaired.
  - **Wide letter spacing:** The check no longer stops when two texts would run into each other for a reader who sets wider letter spacing. It names both texts and goes on.
  - **What a link opens:** The deep check looks at what a link shows on the same page. With some design systems, such as HeroUI, it used to miss all of it without saying so.
  - **A logo with its name:** A wide logo is measured at its real height. Before, it was squeezed first, so good lines were reported as too thin.
- **New sketches of a logo after a pick:** When the sketch you picked does not hold up, you can ask for three new ones in the same draft. Before, the draft kept showing only the one you had picked.
- **Links in web components:** In the studio, a link to another page could take you out of your draft when your design system is made of web components. Now the draft stays open, as with every other link.
- **Switching an option:** When an option puts other content on the page, such as another product, the page fades to it. Before, its words were stretched and lay on each other for a moment.
- **The built-in design system, dark bars:** On a light page, a list or a side menu opened in a dark bar showed light text on white, so you could not read it. It is readable now.
- **The built-in design system, tables:** On a white page a table's head had a grey band, and rows lit up under the pointer although a press did nothing. Now the head has the same background as the page around it, and only rows you can select or open light up.
- **The built-in design system, lines in dark cards:** In a dark theme, a dividing line inside a card could hardly be seen. It is clearer now.

## [1.9.0] - 2026-12-28

### Highlights

- **Vue, with no AI:** kitvas now learns Vue 3 design systems and your own Vue components, and no AI reads them. Your drafts run their own code.
- **Fuller learned kits:** With no AI, a learned kit now gets your system's colours and sizes, says how its functions are called and names the fields of the data its components take.
- **Lighter drafts:** Claude has less to read in many design systems, and a page with a large icon package opens faster.

### Added

- **Vue:** kitvas now learns Vue 3 components with no AI, and your drafts run their own code. It needs Vue in the project and a browser on your computer.
  - **Design systems:** It learns the component package your project has installed, so a button or a dialog works as it does in your app. The package's own messages and confirm dialogs work too: a draft can say "Saved" or ask before it deletes.
  - **Your own components:** It learns the components in your project's folder, plain JavaScript too. Your drafts run them with your styles, your app's router, store and translations, and the names your project gives without an import. It works in a Nuxt project too.
- **Learned kits, more complete:** A kit now tells Claude more about your design system, with no AI.
  - **Colours and sizes:** Many design systems keep their theme in their code and ship no file for it. kitvas now finds it there or on the pages it draws, so your kit gets the system's own colours, spacing, corners and shadows.
  - **Sizes of text:** Some design systems name no sizes of text. kitvas now proposes them from the sizes the components use, as it already did for spacing and rounded corners.
  - **Functions:** A kit now says how to call each function of its package, such as the one that shows a message, and what it gives back.
  - **The data a component takes:** A kit now names the fields of that data, for example what a column of a table can hold, so Claude does not have to guess them.
  - **Examples that show something:** An example that drew an empty box is now tried again with the component's texts, items or picture. The kit keeps the shortest one that shows something and that the package's types accept.

### Changed

- **Drafts, less to read:** In many design systems the components share the same options. Claude now reads each shared option once for a section, not again for every component, and no longer reads options that the system calls out of date. With Vuetify that is about half as much to read, so a draft uses less of your plan.
- **Learned kits, shorter names:** A colour or a size of a learned kit no longer says its kind twice in its name. When you learn a kit again, ask Claude to check the drafts that use it: they still hold the old names.
- **Drafts, faster with large icon sets:** A page that uses a large icon package opens faster, because kitvas now loads only the icons the page uses. The first use of a new icon loads the preview once more.

### Fixed

- **Learning a kit that never ended:** When one example of a component ran without end, learning the whole kit stood still for good. Now kitvas gives up on that example after 15 seconds and goes on with the rest.
- **Hand-off:** A draft now goes into your project more cleanly.
  - **Your package's components:** When you hand a draft to another project that uses the same Vue or Angular package, the result now uses that package's own components. Before, kitvas could write such a component again from scratch.
  - **A second time:** When you hand the same draft off again, to another project or some days later, kitvas no longer lists your own changes since the first time as files changed outside the agreed folder.
- **The board:** Parts you take out of the page now come out whole and keep their look.
  - **A part of a list row:** When you dragged a part of a list row out of the page, such as a person's picture, and opened the draft again, the board showed a strip of the row beside it. Now it shows the part alone, and Put back returns it to its place.
  - **A part that would not come out:** In some files the editor refused to take a part out of the page, such as the steps of a form. Now it comes out like any other part. When a part needs its place to work, a copy with what it shows comes out and the part stays on the page. A copy of a list keeps all of its rows.
  - **A part you add to another:** When you wrapped a part on the board, for example in a card, and then put another part next to it, the new one could lose some of its look there. Now it keeps it.
  - **Its size:** A part you dragged out of the page could come out narrower than it was, with its text broken into more lines. It now keeps the width it had.
- **The editor, pictures of components:** In the Insert pane, dialogs, drawers and open lists of some kits had no picture, and with Mantine no component had one. Now they do.
- **Your work in a draft is safer:** kitvas no longer writes over what it cannot read or what another window is writing.
  - **Two at once:** When Claude and the studio started a new version of a draft at the same moment, both could write into one version, and the draft's file could break. Now one of them starts it and the other tells you so.
  - **A file that does not read:** Your notes, locks, accepted findings, links and flows are small files. When one held a git conflict or came from a newer kitvas, your next change deleted the rest of it. Now kitvas leaves the file alone and tells you which one to repair.
- **After an update:** On Windows, an update with a studio open could leave kitvas without its packages, and every command failed. Two sessions opened right after an update could do the same on any system. Now each version keeps its own packages.
- **One studio for a project:** Two studios could start for one project at the same moment, and stopping the studio ended only one. Now the second one sees the first and ends itself.
- **Drafts with many pictures:** The preview looked through the whole draft for every file it sent, so a page with hundreds of pictures loaded slowly. Now it looks at that file only.
- **Drafts from other people:** A draft you got from somebody could take a picture from elsewhere on your computer into its styles, and sharing it would send the picture along. Now a draft's styles take only the pictures your own project names.
- **Components you make:** kitvas told Claude only a part of the options of some components you crafted. Now it names them all.
- **The editor, booking forms:** On a page with a form that has a field named `children`, a part you dragged could stay in the air or land in the wrong place. Now it lands where you drop it.
- **The editor, undo:** When you undo a step that made an element, that element now leaves your selection.
- **Checks, fewer false alarms:** The checks no longer report these, which were never mistakes.
  - **A picture that is there:** When a page stopped loading a picture by itself, a check could say that the picture could not be loaded. Now only a missing picture is reported.
  - **A label on its field:** A label that lay on the field's border or inside the field was said to stand beside it.
  - **A list that just opened:** On a busy computer an open list could be called covered while it was still coming in.
  - **Sizes off the scale:** When a kit named only one or two sizes, every other size in your draft was reported. The check now needs a real scale first, and it no longer takes the heights of buttons and fields for spacing.
  - **Fonts of another system:** On Windows a font such as Helvetica Neue, which only a Mac has, was said to be not available.
  - **Words for a screen reader:** A label could be called cut off when the part that did not fit was meant only for a screen reader.
  - **A button that is switched off:** Some buttons switch off after a press, such as "Next" on the last page of a list. Such a button could be called dead.
  - **Its icon:** The icon in a switched-off button was said to be too pale, though a switched-off button is meant to be.
  - **A row of choices:** In a switch with a few choices, the mark of the chosen one could be said to touch the edge of its background. That is how such a switch looks.
- **Checks, pages that move on:** A page that reloads or goes elsewhere by itself, such as a splash screen, stopped the check, or one of its widths was left out without a word. Now it is checked at every width, and the report names a width it could not measure.
- **Angular kits:** Kits made from an Angular package now look and work more like the package. We compared three whole packages with their originals, at rest, under the pointer and after a click: all 181 components of Angular Material, all 301 of PrimeNG and 330 of the 332 of NG-ZORRO match.
  - **What opens:** A menu, a dialog, a side panel or a tip is now compared with the package's own once it is open, not only as the button that opens it. Its animation, its place and the way it closes follow the package.
  - **Pressing and clicking:** A switch, a tab, a step or a list item did not change when you pressed it in a draft. Now it does. kitvas also clicks each component of the package and its copy and compares what they show, so days of a calendar and other parts that are no buttons count too.
  - **Forms:** A field of a kit takes and gives the value of a form, and its clear button empties it.
  - **Tables, lists and date pickers:** Components that show data as it comes in stopped with an error in the kit. Now they draw, and you can sort a column, drag an item, choose rows and type tags in a draft.
  - **The package's look:** The kit now takes the sheet that the package names for itself, so its components have their look. Styles written as text, and names of SVG attributes such as `viewBox`, reach the page as the package wrote them.
  - **More parts compared with the original:** Parts that a package offers only under a private name, and date parts that need the package's own date adapter, are now drawn by the package too, so the kit can be held against them.
  - **One component no longer stops the rest:** A component that failed while it left the page ended the run of the whole package, and nothing was compared with the original. Now the others go on.
  - **Pictures and tips:** A picture that does not load shows the package's spare one, and a tip leaves together with its button.
- **Learned kits, what was missing or wrong:** A learned kit is now closer to your design system.
  - **The font of the page:** When a component package sets the font of the whole page itself, the kit now keeps it. Before, the system font could stand in its place.
  - **Icons and fonts:** When a component package leaves its icon font or its text font to your project, the kit now takes them from the packages your project has installed. Before, the icons were missing and the text had another font.
  - **A font you have not installed:** A kit no longer fails its check when its design system names a font your project does not have. kitvas tells you which font to install.
  - **Every choice of a setting:** Some components have a setting that decides how the rest works, such as an accordion that keeps one part open or several. A kit could name only one of the choices, so Claude did not use the other. Now it names them all.
  - **Buttons:** A component that draws a button now takes a click in every learned kit. In some kits the click was missing from what the component offers, and the check marked it as a mistake.
  - **A spacing below zero:** The check of a kit read a negative spacing as zero and said that the kit is wrong. It now reads it as it is.

## [1.8.0] - 2026-12-24

### Added

- **Share a draft with a link:** Press Share in a draft and send somebody a link to it. They open it in a browser, on a computer or a phone, with nothing to install and no account.
  - **You say who gets in:** First you read what will happen and tick that you know what you show and to whom. Every person then gets a link of their own, for at most ten people. A link opens at once, or asks for a code that you tell them another way.
  - **They watch it change:** A change made by you or by Claude shows on their screen as it is made. They see the version, the width and the state that you are looking at. On a phone the draft fits the phone's own screen, and one press shows it at your width. A guest can press Follow, and their page then scrolls with yours.
  - **Everybody's pointer:** Each pointer carries a name, and you see what each person selected. Press "Show" to go to where somebody is.
  - **Comments on the page:** Right-click anything on the page to write a comment about it; on a phone, press and hold it. Each comment stands there as a number in its author's colour, and the pointer over it opens what was written, to reply or give a thumbs up. One click hides the numbers on your own screen. Everyone edits and deletes their own, and you can also delete any comment or mark it as done. The comments stay on your computer, and Claude does not read them.
  - **Your draft stays yours:** Guests cannot change it, open your other drafts or reach Claude. You can remove one person or stop the whole sharing at once, and it also ends when the studio stops. The draft then leaves their screens.
  - **One free program:** Sharing needs `cloudflared`, and the window shows you the one command that installs it. Your draft travels from your computer through Cloudflare, with no kitvas server in between. On Linux and macOS sharing is experimental.

### Fixed

- **Projects you download, safer drafts:** When a project you got from somebody else already had kitvas drafts in it, such a draft could copy a file from your computer into its page, or go online while kitvas checked it. Neither works any more. If a folder in the draft leads somewhere else on your computer, kitvas tells you and leaves that place alone.
- **The studio, only one at a time:** When the studio was busy for a moment, kitvas could take it for closed and open a second one beside it. It now finds the one that runs.
- **The studio, nothing you write is lost:** In Preview the page could load again after a change while you had a window open or a note half written. It now waits until you are done.
- **The studio on Windows:** When many files changed at once, for example when Claude made a new version, the open page could stay on the old one. It now shows the new one.
- **Checks, Show on canvas:** In a narrow window the panel stayed open and covered the part of the page it should show. Now it closes.
- **Checks, text out of sight:** A check could say that two texts lay over each other after a press, when one of them was only scrolled away, folded in a closed section or behind a panel that covers the page. It no longer does.
- **Checks, a faint logo:** A pale logo with a dark mark or dot in it passed the contrast check. The check now reports it.
- **Angular kits, groups:** A radio button, a toggle or a tab now knows the group it stands in. A group in a draft shows its selection as the original does.
- **Kits, the list of missing components:** A component added when a design system was read again could stay on the list of missing ones. It now leaves the list.

## [1.7.0] - 2026-12-23

### Highlights

- **React components with no agent:** kitvas now writes the components of a React design system by itself, and tries each one in a browser. An agent is needed only for the colours, sizes, themes and icons.
- **Sketches before the whole page:** For a new screen you first see two or three quick directions in your own design system. The page is made only after you pick one.
- **Say it on the page:** Select something in the editor and write what to change. Claude changes it while you watch, and you keep it, undo it or say what to fix. A bigger change can be shared out among several agents at once.

### Added

- **Editor, talk to Claude:** Select an element or a section and write what you want: another colour, an icon, a picture behind it, other words. The part Claude works on is marked on the page, the editor holds still until it is done or you stop it, and the change shows as soon as it is made.
  - **Keep, undo or go on:** One press keeps the change or takes it back, and your next message can correct it. Ask for three looks and pick the one you like. Clear the chat when you want to start fresh.
  - **Nothing to start:** Claude Code only has to be open, in any folder. The work runs beside your main chat, within your Claude plan, and you need no API key.
  - **The model is yours to pick:** Choose from Haiku to Fable, and how hard it thinks. It starts at Sonnet with medium effort.
  - **Other AI tools:** Codex, Cursor and Gemini can answer the editor too, once you start them for it. This is experimental.
  - **Several agents at once:** Turn on the switch and one message can change the whole page, with several agents each taking a part and a lead checking the result. You keep, undo or stop it all together. It uses more of your Claude plan, and it needs Claude Code.
  - **See how they work:** While Claude works, and after, open the view under your message to see who does what, what changed, how long it took and each agent's share of the tokens. It works for one agent too, and it stays while the studio runs.
- **Flows, an address for every screen:** Menus, breadcrumbs and rows of a list now open the right screen when you click through a flow, because each screen has its own address, such as "/orders". A new Screens list in the editor shows every address and the links that lead nowhere yet. When you hand the screens off, your project gets the same addresses.
- **Compose, quick sketches:** Compose shows the directions in the studio, with your words and your design system's components, and you switch between them. Pick one, a mix or none. Forms, sign-in, checkout and settings go straight to the page, and so does a request that says not to ask.
- **Compose, pages you like:** Show compose a page you like, as a link or a picture. It learns how that page is built, and never takes its words or pictures.
- **Themes your design system lacks:** You see each old colour beside its new one, and what is hard to read in the new theme. The design system itself stays as it was. When you hand a page off, your project is told which colours change.
- **Kits, missing steps:** When a design system has too few spacings, corner sizes or shadows, kitvas proposes the missing ones, measured from its own components. They are added only with your yes.
- **Kits, React with no agent:** Learning a React design system used to take an agent for every component. Now kitvas writes them itself and spends no tokens on it.
  - **Examples that work:** In the 18 design systems measured, 4,105 of 4,110 components come with an example you can see.
  - **Your own components:** A folder of your own components works too, and they look as they do in your app.
  - **What it cannot read:** kitvas names it, and an agent fills it in only when you ask.
  - **Only some components:** You can have chosen components written again, and the rest stays as it was.
- **The built-in design system, charts and more:** It now has a line chart, a bar chart, a bar that splits a total into parts, a timeline and a message of a conversation. It also has a grid of the free places of a day, to pick an hour from, and a picture box that stands in for a picture not yet made. They read well in light and dark, and a screen reader hears every value. A chart can also show a dashed line for a level to compare with. On a phone, the menu opens as a panel from the side.
- **The built-in design system, 27 more parts:** It now has 108 parts, so more kinds of screens can be made with no parts of your own.
  - **Shops:** A card for one product, with room for a button, and a row of many that you scroll sideways, with the arrows beside its title. A filled tile shows one offer with its discount in large figures, or with a cut-out picture that runs past its edge. Labels such as a sale or an app-only price each have a strong colour, so you tell them apart at a glance. What you save shows in red, free delivery in green, the stars of a rating are gold, and a price always stays on one line.
  - **A festive theme:** Red, fir green and gold for the holidays, light and dark. A page can offer it beside its usual colours.
  - **Forms:** Drop a file, type a code from a text message, add tags, pick a time, a colour or a star rating, or choose between large cards. A password can be shown, with its rules ticked off as you type.
  - **Work screens:** Move cards between columns of a board, open a tree of folders, drag the line between two panes, right-click for a menu, or search every command from the keyboard.
  - **Numbers and stories:** A ring chart, a map of busy days, a progress ring, a figure that counts up, a before and after picture and a quote.
  - **Guidance:** A tour that lights up one thing at a time, a card that opens under the pointer, and a question before something is deleted.
- **The built-in design system, bolder pages:** Pages can now have a large headline, one large chart in four colours, large figures, and thin lines in place of boxes. A light page can hold one dark part.
  - **A wide screen:** Pages now use the most common desktop screen, 1920 px wide, where they had empty sides before. A dashboard or a list takes the whole width of the window, and a page that is read keeps a narrower column.
  - **A picture at 1920 px:** Every check of a screen now also takes a picture at 1920 px, so empty sides and long lines are seen before you open the page.
- **Compose and rework, light and dark:** When your design system has a light and a dark theme, every new page comes in both, and nobody has to ask for it. The first screen of a page now has one thing that clearly leads, and thin lines are used before boxes.
- **Kits, a design system in another folder:** You can learn a design system from a repository beside your working folder, so one folder can hold them all. kitvas writes nothing into that repository.
- **Rework, cards and panels you keep:** kitvas shows you the cards, panels and rows that repeat on the original page. The ones you keep are built the same way on later pages.
- **Craft, a logo's name in a typeface:** The name in a logo can now be set in a typeface you choose, where every letter used to be drawn from nothing. The letters become shapes, so the logo looks the same where the font is not installed. kitvas tells you the font's licence, and warns you when it cannot tell whether the font may be used in a logo.
- **Checks, a highlight that sticks out:** The check now sees when the highlight of a row under the pointer sticks out past the lines around it.
- **Rework, the original's pictures:** Rework asks whether to use the pictures of the original page. With your yes they stand where a grey box stood before.

### Changed

- **The studio, Drafts and Kits pages:** Your drafts and design systems are now easy to find, however many you have.
  - **Filters on the left:** Search and narrow the list beside the cards. The big dark welcome block shows only before your first draft.
  - **Drafts by day:** Today's work comes first, then yesterday's and older. A card marks only what is wrong.
  - **Kits you can recognise:** A design system shows pictures of the pages made with it, and its own page opens straight on what it holds.
  - **Faster:** With 126 drafts the page took over 3 seconds to open, and now takes under one.
- **The studio, the page of a draft:** Trying a page's choices and reusing what you already made take less hunting.
  - **Options in one menu:** A theme, a number of columns and the like are picked in one menu on the canvas, where a row of buttons used to sit. Its button shows a dot when you are not looking at the default.
  - **A wide screen:** You can look at the page at 1920 px, beside the phone, tablet and desktop widths. Pages side by side stay at those three.
  - **Drafts at a glance:** The Drafts panel lists your drafts by the day they changed, each with a small picture of its page.
  - **Sections you can see:** Insert shows the sections of your other drafts as pictures, grouped by draft, so you no longer choose one by its name. A section gets its picture when its draft is checked.
- **Compose, less of the same page:** Before the layout, compose settles what leads the page and what a person will remember of it. A large figure or cards of different sizes stay when they carry that idea, where a rule used to remove them. Compose then looks at the finished page, and builds again what misses the idea.
- **Critic, what is remembered:** The critic says first what it remembers of the page, also when that is nothing. When you showed pages you like, it says how close yours comes to them.
- **Rework, closer to the original:** The agents that write the new page now see the original, where they used to get only its text. What people remember of it, such as its art, gets a place on the new page. A dark page starts dark when your design system has a dark theme.
- **Rework, a verdict on the look:** The critic now compares every rework with the original, on six points, and says better, same or worse for each. What came out worse is fixed in one more round, and you see what is left.
- **Rework, the score:** Only what is broken counts as a problem of the original, such as cut text or low contrast. An emptier page no longer scores better.
- **The built-in design system, a lighter page:** Light pages now have a nearly white ground, and panels have a thin line, where the page used to be grey. Fields, menus, labels and avatars are white with a thin line where they were grey, and grey shows only under the pointer. The dark themes stay as they were. A page you already have changes the next time it is built. A dialog and a side panel also close with a short motion now, and their close button is bigger on a phone.
- **Small details:** No word stands alone on the last line of a heading, and a field for an email address or a code has no spelling check.

### Fixed

- **Rework, the original read right:** Links in a scrolling header, and parts shown only on a phone or only on a laptop, are no longer reported missing. A logo drawn in the page is recognised, and the picture of a tall page holds all of it.
- **Checks:** A framed picture, a button or a field is no longer taken for a card inside a card. A grey box with only a small icon is now reported as a placeholder. A panel is no longer said to touch the edge of a band when the page has no band.
- **Checks that could not run:** A draft no longer says "All good" when some of its checks were skipped, for example because no browser was found. It says "Partly checked".
- **Counts of findings:** The Checks tab now says how many of all findings you see at this width and state, for example "163 of 166". The number matches the one on the draft's card.
- **Kits, fewer false errors:** A closed dialog, a folded accordion, a value the component does allow or a colour written another way no longer counts as an error.
- **Kits, what is left to learn:** The list no longer counts icons your kit already has, or parts you never use on their own.
- **Kits, from a folder:** Learning no longer fails when a component uses another package, such as one that shows messages.
- **Kits, large ones:** The check of a large kit is no longer stopped after a minute with an unclear error.
- **Editor, a value you pick:** The page keeps showing it while the change is saved. It used to fall back to the old look for about two seconds.
- **Install:** Installing kitvas no longer warns that some of its packages were not installed.

## [1.6.0] - 2026-12-18

### Added

- **Compose:** You can now ask for a page that stuns: one that shows your subject at work, drawn and moving, and tells its story as you scroll. kitvas counts the real numbers in what you give it, looks up pages that move well and brings you three ideas. It builds one scene with you until it is right, then the rest of the page. People who turn motion off get every scene finished and still.
- **Checks:** kitvas now plays each scene of such a page on a phone and on a wide screen, and keeps pictures of it. It tells you when a scene stands still, draws too slowly or keeps moving for someone who turned motion off.
- **Kits:** The built-in kitvas UI kit can now draw a week of meetings and tasks on an hour grid, and a month calendar to pick a day from. It also has a video call icon. A calendar item can open its details, and the item under way is marked. Headings take a weight, a menu marks the page you are on, and a colour swatch comes in a small size, a time grid can have taller hours, an icon button can open another page, and a top bar can show its row of links with the page you are on marked.
- **Other tools:** kitvas can now be installed, as an experiment, in Codex CLI, Cursor, Gemini CLI and OpenCode, and Claude Code can run it on a local model. A guide says how to install each and what to expect, and an issue form takes reports.

### Changed

- **Node:** kitvas now needs Node 24.24.0 or later in the 24 line, or 26.15.1 or later. Node 26.15.1 fixes a critical memory corruption in `JSON.parse`, and kitvas reads JSON from other people's projects.

### Fixed

- **Checks:** A section that stays pinned over the whole window while you scroll is no longer called a bar that takes up too much of the screen.

## [1.5.0] - 2026-12-17

### Added

- **Kits:** The built-in kitvas UI kit can now make shop and catalog pages. A whole card can open as a link, a price shows with its period, such as 10 USD a month, and a list can mark its items with checks. A search field or a row of choices can show its label on screen. The kit now has 69 components, 22 more than in 1.4.0.
- **Kits:** The built-in kitvas UI kit can now make landing pages that move. Text and blocks rise in as you scroll, a gallery plays its pictures by itself, and a row of names slides past with a button to pause it. New parts also give you question rows that open, command blocks with a copy button, pill buttons, links whose arrow slides on hover, headings up to 128 px and a dark band that stays dark in the light theme. Nothing moves for people who turn motion off.
- **Kits, the frame of an application:** The built-in kitvas UI kit can now make a whole application. A page frame holds a top bar and side navigation, and turns the navigation into a menu on a narrow screen. A phone also gets a bar of links at its foot. Panels slide in from any side, steps show where a person is in a process, and messages stack in one corner and leave by themselves.
- **Kits, data:** Tables in the kitvas UI kit can now have rows you tick, a column of actions, columns that leave on a small screen and a message when there is nothing to show. New parts show a figure with its trend, how full something is, a list of facts and the shape of what is still loading.
- **Kits, fields:** The kitvas UI kit now has a field that filters a list while you type, a pair of dates, a range with two handles and groups of fields with one name. Controls can grow to 44 px on a phone, so a finger hits them.
- **Kits, menus:** A menu or a panel of the kitvas UI kit now opens above its button when there is no room below, and a table no longer cuts it.
- **Kits, icons:** The kitvas UI kit has eleven new icons, such as wifi, pool, kitchen, car and a warning sign: 123 in all.
- **Compose:** When kitvas reviews a page it made, it now also looks for catalog cards crowded with text, items not out yet shown before the ones you can get, cards in one row built differently, and a message after a click that covers other text.
- **Craft:** A logo or an icon now starts as a dozen or half a dozen rough black shapes. kitvas looks at them together, also at the size of a browser tab, keeps the three strongest and tells you which, so you can name another.
- **Craft:** For a logo, kitvas asks whether it should follow your design system or have a look of its own. At the end it asks whether to add it to a kit, and to which one.
- **Craft:** Exporting an icon or a logo also gives you SVG files with fixed colours, ready for a website, a browser tab or a document. A logo comes in colour and in one colour.

### Changed

- **Compose:** A draft may now use a violet accent or one soft gradient when the design calls for it, such as a brand's colour or a head band. Gradient text, glows and the stock purple-to-blue look stay out.
- **Compose:** Before it builds a section, kitvas settles what a person sees first and second, the columns on a phone and on a wide screen, and which one or two things are large. Pages may use the moving parts of your kit when the design asks for them.
- **Checks:** Checks are about twice as fast, and several times faster for a draft with many options. kitvas looks at several views at once, shoots the icons and logos of a view together, and the answer stays the same.
- **Kits:** Checking a learned kit is two to six times faster, depending on the kit, and building from a package with many parts is faster too. The answers stay the same.
- **Craft:** The page with the three sketches shows each logo large as well as small, with clear space around it in every kit.

### Fixed

- **Compose:** What the layout says about a section below its purpose line now reaches the agent that builds it. Before, those lines were dropped without a word, and the agent had to guess the composition.
- **Compose:** A page made in Fluent UI, or in another design system that leaves the page's own margin to your app, no longer has a thin white frame around it.
- **Compose:** What the layout's shared part says about a kit control, such as a page container, now reaches every section, so each one builds the page frame the same way. Makers may also name a kit control directly, with no extra wrapper around it.
- **Checks:** A loading skeleton is no longer reported as a placeholder picture. A picture that fills its whole box is no longer judged against the page behind it. A chart with a clear line over a pale area is no longer called hard to see, and neither is a text that only a screen reader gets.
- **Checks:** A button that scrolls the page to a section is no longer called dead when the button before it scrolled to the same place. A breadcrumb's current item counts as marking the current page, and a page whose navigation marks it is no longer flagged.
- **Checks:** Real properties of a package kit that its catalog leaves out are no longer flagged. A date field that shows a month by its name (`d mmm yyyy`) is no longer said to refuse its own format.
- **Checks:** On a page that changes with its width, kitvas now judges every icon and logo, where it used to miss some. A picture of a long page no longer catches a sidebar halfway through sliding in.
- **Speed:** In a project without git, kitvas could sit for about an hour after making a page, a kit or a component, while it looked for files left in the wrong place. That look now takes under a second.
- **Kits:** A kit compiled from a component package now lists every package its code needs, such as the one that Angular Material components lean on. Before, `kit check` named only the main package, and a draft could fail to build later on a package it never mentioned. Now `kit check` tells you which package your project lacks before you start a draft.
- **Board:** A long element, such as a section with a big list, now comes onto the board whole, and undo gives it back. An icon held in a name the part cannot use comes as the icon you saw, not as an empty spot. A table row or a shape of a drawing that you copy out draws as it did on the page.
- **Studio:** When you compare two versions, Overlay and Swipe now put the card in the middle of the canvas at every width and zoom. In 1.4.0 it stayed to the side when both cards fit on screen, leaving half the canvas empty. Side by side and Esc still bring back the view you had.

## [1.4.0] - 2026-12-11

### Added

- **Critic:** After the first version of a page, kitvas asks whether a fresh pair of eyes should look at it. The critic sees only the finished page and your brief, and lists up to ten notes, for example on readability, on whether the page does what you asked, or on whether it looks generic. If the page has several directions or themes, it can judge each of them. You pick which notes to fix, and you can tell kitvas to always ask or never ask again.
- **Flows:** Screens can now click through. In the editor you pick an element, such as a button, and say which screen it leads to; the Play from here button in the draft's bar then plays from the screen you see, one screen at a time, with Back and Restart. Compose builds a flow when your description names several screens in order, and the critic can judge the flow as a whole. Flows show as cards on the start page, `kitvas flow` and `kitvas link` make and check them from the command line, and Undo and Redo cover a link.
- **Compose and rework:** When you ask for several directions of one page, kitvas asks whether you want separate drafts or one draft that switches between them. With one draft, you flip between the directions in the Options bar beside Theme.
- **Kits:** The built-in kitvas UI kit can now make bold landing pages and hero sections: bigger and heavier headings, rounder corners, more space between sections and a 56 px control height. A page can also use its two shadows.
- **Studio:** When you compare two versions, a Marks button next to Side by side, Overlay and Swipe shows or hides the outlines of what changed. Turn them off to see the pictures clean, then on again to see where the changes are.
- **Hand-off:** A new project can now go into a fresh clone of a repository made with a README, a licence or a .gitignore. Those files are kept: your own README and licence win over the ones the generator makes, and your .gitignore lines are added to the one it makes.
- **Studio:** The editor has a Drafts pane, the first one in the left panel. It lists your drafts, newest change first, each with its title and version, and marks the one you have open. Search by name, click a row, and that draft opens, so you no longer go back to the start page to switch. Each side panel also opens on the pane you used last.
- **Documentation:** The docs now describe every option. New pages cover Skills, The studio (the start page, the draft page, Compare with its three views, the player and flows, and what each screen width offers), Properties, Versions and history, Claude in the studio, and Files. Commands, Checks, Kits, the editor, the board and Troubleshooting are written again with every flag, rule, message and limit.
- **Check rules:** A new finding, `ui/frame-on-edge`, notes a framed box that starts or ends right on the line where the background behind it changes, such as a picture that begins exactly where a bright hero band ends. The fix is a clear overlap or a clear gap.
- **Check rules:** A new finding, `a11y/graphic-contrast`, notes a logo, icon or other graphic that does not stand out from what is behind it, such as a white logo on a light bar. kitvas reads the pixels the graphic covers, so it also judges a logo drawn as an image or a background, not only an inline icon. It replaces `a11y/icon-contrast`.

### Changed

- **Checks:** A draft with options is now also checked with two options off their defaults together, such as each direction in the light theme. Before, each value was drawn only with the others at their defaults, so a logo lost in one direction's light theme was never seen. This adds a few visits for each pair of options.
- **Studio:** Fit now fills the width of the canvas with your page, up to 100%, and shows the top of it. Before, a tall page was shrunk to fit its whole height and opened at about half size. Now you scroll down a tall page, and Fit still follows when you open or close a panel.

### Fixed

- **Studio:** After you pressed the browser's Back to a draft, a kit or a played flow, clicking and selecting did nothing until you reloaded the page. They now work at once. Overlay and Swipe show the card in the middle of the canvas, and Side by side gives you the earlier view back. Play plays the version the draft page shows, not only the latest, and Close returns to it.
- **Rework:** A link or text you keep in a closed menu on a phone, such as the header links behind a Menu button, is no longer reported as missing.
- **Hand-off:** Handing a screen to code in a new project no longer says the folder is not empty when it holds only the `.git` folder of a fresh clone of an empty repository. It now goes ahead.
- **Hand-off:** Comparing the result with the draft waits until your page has loaded its code and data, and lets it open its live connection to your dev server, so a page that draws late is no longer shot half-loaded. A long page is shot whole, like the draft, so two pages that look the same now score the same, also on a phone.
- **Hand-off:** A helper can now name files its result made unneeded, such as a part it replaced, and the skill deletes them on your yes. Before, they stayed in your project for you to find.
- **Checks:** The screenshots of a check now show pictures that load only when you scroll to them, so they no longer appear as empty frames. A very long page, such as a landing page on a phone, is shot whole instead of repeating its top at the bottom. Small text on a tall page now stays readable for the critic.

## [1.3.1] - 2026-12-09

### Added

- **Board:** Dragging a part of a list row onto the board, such as a sender's avatar, now works when the part shows the row's data. You get a copy with the values of the row you grabbed, and every row stays as it was. Put back sets the copy over the original in the row's template: what you left alone reads each row's data again, and what you changed shows in every row.
- **Editor:** A part of a list row can be changed in one row only, also when the row is a component drawn by a list in another file. Choose This item in Properties, then hide it there (Display none) or change its look. The other rows stay as they are.
- **Editor:** In Properties, a choice from a list of values, such as an avatar's colour or shape, now shows on the element before you pick it. Move over a value, or step through the list with the arrow keys, and the element takes it at once; leave the list or press Escape and it goes back. Nothing is written until you choose.

- **Kits:** A written kit's original can name the classes its framework adds while focus is inside, so the focus looks of the copy and the original are compared.

### Changed

- **Kits:** The rules for writing a kit now let a component import the kit components its source builds on, share a family's state through a shared parent, and give one example for each look the source draws.
- **Board:** A thing on the board is now only its element, as a layer in a design tool: no white page background, no shadow and no rounded frame around it. A round avatar shows as a circle on the board and while you drag it. An element with no background of its own, such as a tab, stands on the colour it had in its page, so its text stays readable on the dark canvas.
- **Studio:** The link that opens the studio no longer stops working after a minute. It still works once, until you open it or the studio stops, so a link you click later in the chat still opens.

### Fixed

- **Board:** Every element now carries out to the board: a part of a table, a shape of a drawing, an element shown only under a condition, an element passed into another, and the element a section returns. A part that takes its look from what holds it, such as a tab in a small tab list, comes out looking as it did in the page.
- **Board:** A copy of an element that holds a list, such as a section with its rows, now shows every row on the board, not the first row repeated.
- **Checks:** A prop a component passes on to its root element, such as `onClick` or `tabIndex`, is no longer reported as a prop the component does not have.
- **Lessons:** A kit compile no longer fills the log of fixes, so lessons can be found again.
- **Editor:** In a narrow window, where Properties opens over the canvas, choosing a value from a list there no longer closes the panel. You can change one value after another without opening it again.
- **Editor:** The style rows of an element whose class is a constant built from a list of classes, such as `['row', open && 'row--open'].filter(Boolean).join(' ')`, were all locked. A change now goes to the class every row has.
- **Board:** Carrying an element that spreads props (`{...props}`) missed that it reads them. It now brings them along, or writes the props they gave in the page, instead of making a thing that cannot be drawn. Put back gives the spread back as it was written.
- **Board:** Anything in a row that a helper function draws, such as a folder row with its icon, its count and its label, now carries out to the board. The copy keeps the icons and badges as code with what they need, and Put back gives the page back as it was.
- **Board:** A selected element that cannot move inside its page, such as a row's label, now goes out to the board when you drag it past the page. A drag inside the page still moves the row it is in, so reordering rows is unchanged.
- **Board:** The props of an element on the board, such as an avatar's colour, were locked whenever the page they were taken from was shown at tablet width or wider. They can now be changed in the panel, for every width.
- **Board:** A part of a list row dragged onto the board just after the page opened, or just after an edit, came out 320 px wide, with the page's background beside it. It now takes its own width, measured in the card it came from.
- **Board:** An element just dragged onto the board could say "This cannot be drawn. Its file has an error." for a few seconds while a heavy kit's page was still loading. The board now waits until the page has loaded, and until the build that holds the element is there.
- **Kits:** `kit verify` failed a prop that only one variant of a component has, such as the modal type of a drawer that only the overlay drawer takes. That one failure kept every draft on the kit from building. The prop is now checked against the variant that has it.
- **Studio:** When the studio refuses to build a draft, the page used to keep showing the old version and say nothing. The version control in the editor bar now shows a small warning mark: "Older build shown." and why, such as a kit whose last check failed. The message names the fix: run `kit verify` again once the kit is repaired.
- **Checks:** A `role` on any element, such as `role="status"`, is no longer reported as a prop a component does not have. It is treated like `aria-` and `data-` attributes.
- **Checks:** When a reference run runs out of time, an example it did not reach at phone width no longer keeps results from desktop width.
- **Checks:** A kit's own hover and focus colours counted as the draft's to fix whenever the draft gave a class to a layout, card or form around the control. They are now one review that names the kit component, unless the draft styles that control itself.
- **Checks:** A frame that clips something other than text, such as a chat's message list that scrolls inside it or a badge's counter, was reported as cutting text off. Only text that runs past the edge, where nothing scrolls to it, is reported now.
- **Kits:** Merging a fix round no longer leaves behind the "not drawn yet" notes of a component the round has just written whole.
- **Kits:** A new kit that has no components yet can now be checked, so a wrong colour or file name in its base shows up before the groups build on it. The tailors of a compiled kit also write their progress after each component, not once at the end.
- **Skills:** After the fix rounds a skill is allowed, it now tells you what is left and asks whether to run one more, instead of stopping.
- **Skills:** A big section of a page can be written by several makers at once, and a kit's own uppercase labels, such as badges, stay as the kit draws them.
- **Skills:** The rules for a copied kit now ask for an example of every tag a component can be, and let a popup open over the page the way the original does.

## [1.3.0] - 2026-12-07

### Added

- **Compiled kits (Angular):** `kitvas kit new <id> --from code:npm:<package>` turns an installed Angular package into a React kit without an agent: a copy of each component, its styles, and an original to compare it with. `kitvas kit compile` writes the kit again and keeps what agents filled. A package in a technology kitvas cannot compile yet is refused with a message, and nothing is written. The learn report says "N of M finished with no agent", and each component is counted once (ADRs 0112, 0115, 0118).
- **Originals from the running package:** With the checks' browser installed, a whole compile starts the package offline and keeps what it draws for each example. That covers what appears only on use, such as an opened menu, picker, snack bar or dialog, and parts that stand only inside a parent. A container whose code keeps the parts it is given, such as a tab group or a stepper, is compiled and compared with three of them inside. `kitvas kit verify` compares each copy with it at a new level, `package` (ADRs 0119, 0120, 0122).
- **Originals from the running package, more of them:** A component the package hides at rest, such as a closed side panel, is now compared instead of skipped. A part that only makes sense inside another, such as the actions of a date picker, is compared there and looks as it does in the package.
- **Originals from the running package, states:** A whole compile also tries each example the way a person does: pointer over, pressed, focused with a key. It keeps what the package shows in each state, such as a press ripple (ADR 0129).
- **Copies that run the package's own code:** A compiled copy carries its component's class code, so it works out what the component computes from the props a draft gives it, not only what was measured. Parts find the parent they stand in, a container finds the parts it is given, and what the code writes on its element shows on the copy. A table draws its rows of cells from its row, column and cell definitions (ADRs 0124, 0125, 0128).
- **Copies that behave like the package:** More of the package's own code now runs in a copy. A tab group shows its tab's content and lays out as the package does, and parts that depend on one another find each other.
- **Copies that behave like the package, press and focus:** The package's press ripples and keyboard-focus looks now appear in the copies too.
- **Copies that behave like the package, settings and values:** A copy now sees the reduced-motion setting, as the package does. A handler that sets a value on its component, such as picking a date, reaches the component, so what the component does on that change happens in the copy too.
- **Kit base without an agent:** `kitvas kit new --from code:npm:<package>` reads the package's theme sheet and writes the kit's tokens and page sheet itself. On Angular Material, 165 properties gave 134 tokens. The theme's fonts load from a font package the project already has installed, in each weight the theme uses, for the copies and the package's own render alike. A package with no theme sheet gets no tokens, and the command says so (ADR 0126).
- **Kits from code:** A kit learned from a folder of code gets its page sheet too. An app's root that is also a frame no longer doubles the frame's width.
- **Kit components and style editing:** `kitvas kit verify` measures whether each component takes a class, and adds `className` to a project kit's `kit.json` when it does. The editor then unlocks the style rows of that component, for a kit from any source. A component that overwrites the class it is given is reported (ADR 0127).
- **Copies rebuilt from what was measured:** When the package draws something the same way in every example and the copy lacks it, the copy takes it, marked as measured. That can be classes, `role`, `tabindex` and `aria-*` attributes, values, a prop's default (one for each element tag when the package picks it by tag), what an opened component draws, or the one item of a list the package marks, such as an active option. What the package's code changes once a component is open is taken too: an element it moves stands where it moved it, and a mark it puts inside a part shows in that part only within its parent (ADRs 0119 to 0121, 0123).
- **Agents only for what is left:** `kitvas kit brief` hands an agent only what the compiler could not read and the package did not draw. A brief holds at most six components, with the measured values as data. A component counts as passing only when its copy was compared with the package, and a file that does not parse whole is still used for the parts that do (ADR 0116).
- **Kit verify:** `--only <Name>[,<Name>…]` checks only the named components, in minutes where a big kit takes half an hour. A fix round of `/kitvas:learn` verifies this way, and its briefs hold that run's findings (ADR 0117).
- **Kit verify:** Checks up to 8 pages at once and gives the same answer as before.
- **Kit verify, states:** It checks a copy's hover, press and focus against what the package itself shows in that state, including where focus lands (ADR 0129). It no longer asks for a part the package only draws inside another.
- **Kit verify, states as the page stands:** Each state is tried with nothing focused to begin with, an opened part is tried where a person would see it, and a press let go off the page closes nothing. A list scrolled under the pointer stays scrolled when its state is compared (ADR 0129).
- **Kit verify, no agent:** All 103 measured components of Angular Material match the package with no agent, and so does the whole kit of 181, including the parts that appear only inside other components, such as a table's column, a tree's node and a calendar's body.
- **Compiled kits (Angular), versions:** The compiler gives the same result on Angular 22 and 21, the two versions Angular supports. The whole kit matches on both, 181 components on 22 and 180 on 21. On 20 and 19, which Angular no longer supports, the package's own render starts too, and 79 and 72 of the 103 match.
- **Compiled kits (Angular), PrimeNG:** PrimeNG compiles with no agent too. Its running package draws every one of its 445 examples as an original to compare the copies with, and all 302 of its components match it. Its theme, which the package writes only once it runs, reaches the kit's look (ADR 0137).
- **Compiled kits (Angular), more kinds of package:** The package's run now also draws dialogs a service opens, parts that need the framework's router or forms, parts a module declares, a component with no selector, and the parts of a tree table, so their copies are compared too. The compiler reads packages written with tabs and inputs that need a value to start, and it skips a template mark the package never asks for.
- **Kit verify:** Checks each theme's token file in its own theme, so it finds a token that is wrong only in dark.
- **Kit verify and check:** Both report a font the machine lacks and the kit does not load (`fontMissing` in verify, `ui/font-missing` in check).
- **Kits:** A design system whose dark scheme is a provider prop (Ant Design's `ConfigProvider` with `darkAlgorithm`) gets its real dark theme in drafts (ADR 0106).
- **Kits:** A kit can name the package its icons come from (shadcn/ui's `lucide-react`), and drafts import icons from it. Until now such a kit had no icons of its own.
- **Kits:** A kit holds what its design system offers besides components: helpers a draft imports from `@kit` (a function, a hook, a date library), shared style props, list props, shadow and easing tokens, and up to six breakpoints (ADR 0111).
- **Kits:** A colour token may be written in `oklch` or `hsl`.
- **Kits:** A `code` kit's original can set a DOM property that has no attribute (an indeterminate checkbox) with `data-kv-prop-<name>`, so it shows the state its copy shows.
- **Drafts:** A page may show its own prototypes in an `<iframe>`. A frame of any other site stays blank (ADR 0113).
- **Fixes log:** `kitvas check` and `kitvas kit verify` log the problems each round fixed in `.kitvas/fixes.jsonl`, on your computer only. In the repo, `npm run lessons` finds the fixes that repeat, and a guard holds the agents' rules to a budget (ADR 0110).
- **Check rules:** New findings: `ui/section-edges` (a section that starts off the left edge the others share, measured from the filled panel it sits on), `ui/broken-word` (a line break that cuts a word in two), `ui/squeezed-column` (a table column far wider than its text beside one that wraps every few words), `ui/sticky-gap` (text showing through a gap under a sticky bar), `ux/same-name` (many buttons of one list that share one name, such as sixty "Options") and `ux/form-refused` (a form the browser would refuse to send, with the field and what it asks for).
- **Check:** When a control leaves the page and ends the pass early, the check says so, with the control and how many were never used (`ux/press-stopped`). Until now such a check looked clean.
- **Check:** With `--deep`, the check also opens the links a page handles itself, such as the articles of a docs page, up to 12, and checks each view they show. A note says how many were left out.
- **kitvas UI kit:** A link that looks like a button, menu items that are links, a callout that does not interrupt a screen reader, and a Dialog size for wide content.

### Changed

- **Studio:** The start page shows every draft in one grid, newest first, with a menu that narrows it to one kit. Each card shows a picture the check takes instead of a live page, so the page stays fast with many drafts. A draft checked before this version shows "No picture yet" until its next check (ADR 0107).
- **Agents:** An agent reads only the rules its run needs. Each agent's and skill's rules come as a core plus parts read only when they apply, so an agent learning part of a package reads half as much as before.
- **Themes:** A theme's attributes go on both `<html>` and `<body>`, so a system whose dark selector sits on the root draws its dark theme (ADR 0114).
- **Themes:** The `theme` option of a version may hold every theme of the kit, not only six.
- **kitvas UI kit:** Running text is at most 448 px wide (about 66 characters) instead of 640 px. Its Dialog stays at 640 px.
- **Kit compile:** A whole compile removes what the package no longer gives and lists the removed files beside the changed ones; a hand-written entry and a values file with an agent's work stay. A kit file the contract refuses is found before anything is written, and a name the kit lacks in `--names` or `--only` stops the run with that name.
- **Kit brief:** A brief no longer asks an agent to fill a values file with nothing left to fill, or to work on a component whose only note is advice for a person.
- **Editor:** A section made of several part files can be edited: an element in a part file gets its style rows and props, and a prop locked at this width or by an option says so in the panel.
- **kitvas UI kit:** Its Grid collapses at 768 and 1024 px.
- **Choosing a kit:** `kitvas init` no longer writes the built-in kit as the project's choice. With more than one kit and none chosen, compose, craft and rework ask which to use, also when you said not to ask about the content, and offer to keep the answer (ADR 0144).
- **Running kitvas by hand:** The command is `node <plugin folder>/scripts/kitvas.ts <command>`, and the plugin has no `bin/` folder, so it can also be published on claude.ai (ADR 0143).
- **Learning from a package:** `/kitvas:learn` learns a named React package as before and sends any other package to the compiler, which refuses what it cannot compile and stops there.
- **Craft:** When the project uses a design system kitvas has not learned, craft only offers to learn it first, and starts no draft until you answer. It no longer counts the built-in kit as one of the project's own.
- **Kit questions:** `/kitvas:kit` also answers which kit the project uses and what one component offers.

### Fixed

- **Check:** The check presses Escape to close a dialog, menu or listbox that a control opened before it uses the next control, as a person would. Until now the page behind stayed blocked, and the next control was reported as doing nothing.
- **Check:** That Escape also closes a panel marked as a dialog or an alert dialog that is not a native `<dialog>`, so a menu opened after it is no longer reported as covered (`ui/covered-popup`).
- **Check:** The check presses controls as a mouse does, pointer down, then up, and waits for a smooth scroll to end. Menu, select and popover triggers of shadcn/ui and Radix open on pointer down, and were reported as doing nothing.
- **Check rules:** `ux/broken-anchor` follows an in-page link before it reports one. A link whose target the page draws only once the address changes is no longer reported as broken.
- **Check rules:** `ui/edge-gap` reads only text a person sees.
- **Check rules:** `a11y/text-spacing` no longer reports text moved out of view inside a scroll box, such as an older chat message.
- **Check rules:** `a11y/focus-visible` sees a focus look shown only after a key press (MUI's ripple).
- **Check rules:** `a11y/focus-contrast` measures a ring drawn inside a button against the button's light rim instead of its fill (Primer).
- **Check rules:** `a11y/control-contrast` sees a field's edge drawn by its wrapper (Material's notched outline).
- **Check rules:** `ux/visible-label` accepts a search field with a name and a placeholder, and no longer fires on a table's row checkboxes, a date range's second input or a select's hidden field. A label hidden inside a kit's own component is one review that names the kit, not a fix.
- **Check rules:** `ux/protected` finds a name with an invisible character in it, such as the word joiner beside a link's icon. It also finds text past the 80th character of an element, such as a terminal's second line, counts a `<summary>` as an action, and no longer takes a sentence for a one-word link such as the logo.
- **Check rules:** `ux/error-recovery` and `ux/empty-next-step` see a button inside a form in the page's main part. Until now they reported no way to go on while Save and Cancel were there.
- **Check rules:** `ui/page-overflow` names the element that pushes the page sideways, with its file and line, instead of `<html>`. `ui/line-length` keeps its count on a kit component's paragraph. `a11y/contrast-unsure` names a symbol it cannot measure, such as an arrow, where it used to blame an image or a gradient, and `a11y/text-spacing` names an element you can find.
- **Check rules:** An open tree item's folder no longer counts as its text (`a11y/label-content-name-mismatch`), and on a kit's own part it is a review that names the kit. `a11y/focus-contrast` no longer flags a ring the browser reads as clear, and `a11y/aria-hidden-focus` no longer asks you to fix the focus guards a kit adds.
- **Check rules:** No more `ux/keeps-input` for every unchecked option of a radio group in an error state, `a11y/autocomplete` on a radio option labelled "Phone", or `a11y/contrast-on-image` on a badge with its own background. `ui/narrow-column` counts the small chips on a line, `ui/type-weights` no longer says "only one weight" on a text-heavy page, and `ui/nested-frame` leaves out a small monogram tile.
- **Check rules:** `ds/unknown-prop` no longer reports props a kit's own callback hands on through a spread, and a native attribute the kit's types accept, such as `maxLength`, is a review. `ds/foreign-import` ignores an `import` inside a string, and `ds/unknown-token` skips a name an SCSS interpolation completes. The `ds` rules also hold the parts only a control shows, such as a drawer or a popover, to the kit.
- **Kit verify:** A font stack in single quotes (Ant Design's 'Segoe UI') matches the kit's token.
- **Kit verify:** A translucent colour reads back exactly, and React warnings show their arguments. Verify names a kit whose page keeps the browser's margin or serif font, so its drafts no longer get a white strip and serif text.
- **Kit verify:** Verify gives up on an example after 60 s, so one that never finishes no longer holds up the whole run.
- **Kit verify:** `types` judges a prop's value by the prop's own type, so enum and union values pass.
- **Kit verify:** A `code` kit's copy and its original are compared on equal terms: neither page smooths text below a pixel, the advice that a copy's script sets a state comes only when the package showed none, and a part fixed to the window is compared in the page.
- **Kits:** A token mapped onto a design system variable keeps its own value where that variable is not declared. Until now every `--kit-*` token of an Ant Design kit was empty in drafts.
- **Kits:** A `code` kit's `source.styles` may name an installed package's style file (`node_modules/<package>/<file>.css`), so an original loads the same fonts and icons as its copy.
- **Kits:** A design system with accessor exports (Ant Design's `ConfigProvider.SizeContext`) no longer gets a deprecation warning as its console error.
- **Kits:** The kit catalog draws every theme of a kit, not only the first. A component that draws only a part fixed to the window, such as Ant Design's `Modal` and `Tour`, gets a picture in the Insert pane.
- **Tailwind 4:** Every class of a kit's components makes CSS, including classes with parentheses, brackets or quotes (`gap-(--card-spacing)`, `[&>svg]:size-4`). In shadcn/ui a third of the classes were lost, so cards had no padding and switches were flat.
- **Tailwind 4:** A font or an image a sheet imports (shadcn/ui's Geist) is inlined, so the font shows and no missing file is reported.
- **Build:** A file with a JSX element on line 1000, 2000 and so on keeps its element ids. A long kit catalog lost them all, and verify flagged every component.
- **Build:** A `key` written after a spread builds. Until now the build stopped with `Could not resolve "kitvas-jsx"`.
- **Build:** A zero dimension token keeps its unit (`0px`), so a `calc()` that uses it works.
- **Build:** A change to a kit's theme file shows after a rebuild, with no file removed by hand. A build in a folder reached through a link keeps its element ids.
- **Check and editor:** The checks accept an open prop's value and a kit's style props. The editor offers an open prop's values with Custom… and keeps such a value when a component is replaced. An example inserted from the Insert pane brings the imports of its helpers and icons.
- **Studio:** The bar and the Checks panel say when findings sit only in another state, and name it, such as "No results at 390 px: 1 to fix". Until now they showed 0 there, while the start page's card counted 1.
- **Studio:** Two builds of one draft at once, a check's and the live editor's, no longer leave its images broken. Each build brings the images back in line, even when nothing else changed.
- **Editor:** When Claude is still writing the version, a refused edit says so over the canvas, with Edit anyway beside it. Until now the button sat in the bar's cut-off line, out of reach. Make default says the same instead of a general failure.
- **Board:** Dragging onto the board an element that repeats in every row of a list, where the row is a component of another file, takes a copy and leaves every row as it was. Until now it took the element out of every row. An element that reads its row's data is refused with a note, since it cannot draw on its own.
- **Learner:** The learner reaches context7 whether it is installed as a server or as the Claude Code plugin. With only the plugin, it used to learn from the package's files without saying so.
- **Learner:** A kit learned from a utility-class system such as Tailwind keeps its padding and margin.
- **kitvas UI kit:** The `line` colour shows on `canvas` in the light theme, and an external link's icon no longer wraps onto a line of its own.
- **Compiled kits (Angular):** A package whose module imports an optional package the project did not install no longer stops the whole run; only the component that needs it has no original.
- **Hand-off to code:** For a new project, the command that creates it always comes from the stack's documentation, never from memory, even when you said yes and asked for no questions. A missing program, such as a language, is named with how to install it. kitvas installs none itself.
- **Doctor:** The answer names each check that is not ok, with what to do about it, and no longer calls an ok check a warning.

## [1.2.0] - 2026-11-29

### Added

- **Drafts:** `kitvas draft new <slug> --kit <id>` makes one draft in a kit other than the project's.
- **Board:** The editor's stage is a board around the page. Drop a component from the palette beside the page to try it, then move it, edit it, copy it (Ctrl+D) or remove it (Delete). Things on the board never reach the checks, the hand-off or the Figma export (ADR 0098).
- **Board:** Drag an empty spot to move around, and drag with Shift to select with a rectangle. Things snap to each other and to the page, with guides in the kit's spacing tokens. The board also has align, distribute and Tidy up, gap handles, arrow nudges, saved views, a minimap, and cards that scroll together (ADR 0099).
- **Board:** Drag any element off a card to make it a thing, with its imports, values and props. Drag it back or press Put back, and every file is as it was; Alt takes a copy instead. Claude's variants of an element arrive as things beside it.
- **Board:** A thing added, moved or removed in another tab, by Claude or by hand, shows on every open page at once.
- **Hand-off:** `/kitvas:handoff code` can start a new project in any stack you name. Claude looks up the stack's generator in its docs and runs it after your yes (ADR 0097).
- **Phone width:** Below 768 px the draft page is for viewing and comments, with a top bar, a bottom bar and panels as sheets. Editing starts at 768 px (ADR 0105).
- **Repo:** `npm run sweep:layout` opens every studio page at 390, 768 and 1280 px with each menu and panel in turn, and fails on overlapping controls or sideways scroll.

### Changed

- **Editor:** An edit shows sooner. A draft builds into a vendor part and its own part, so an edit rebuilds about 74 KB instead of the whole bundle (ADR 0102). A style change swaps only the sheet, and a code change keeps the component's state through React Fast Refresh (ADR 0103).
- **Hand-off:** When the project has no component of its own for one the draft uses, `/kitvas:handoff code` hands on the kit's own code, styles and tokens. The fitter then writes the component as the kit draws it instead of guessing from its name.
- **Drafts:** Running text is at least 14 px on a phone in every kit. The maker's rule and `ui/text-size` name the kit's step that gives it.
- **Editor:** The Insert pane's tabs have icons and stay on one line. In a narrow pane a closed tab shows only its icon.
- **Editor:** A style row that a prop controls (a `Text`'s colour from its `tone`) is off, with a note that names the prop and offers to edit it (ADR 0055).

### Fixed

- **Editor:** An element dragged onto a list item from outside the list no longer shows up in every item.
- **Check:** The check measures the page after its entrance animations end. Fading text was reported as low contrast, and the shots came out faded.
- **Check rules:** `ux/current-page` no longer fires on a landing page, and `ux/dead-control` counts a scroll to a section as what a button did.
- **Studio:** A frame's edge no longer flashes white while a window or a panel is resized.
- **Editor:** The editor no longer opens a version a skill is still writing. Until `kitvas studio <slug>` hands the draft over, an edit asks first.
- **Editor:** The editor takes a section's root to be what its component returns, so JSX kept above the `return` no longer passes for the section (ADR 0104).
- **Editor:** With one copy of a list row selected, Alt measures from that copy instead of from the first row.
- **Editor:** A gap handle no longer shows where a drag would write something other than the handle says.
- **Editor:** Two tabs on one draft no longer take each other's edits for their own, and a selection survives the other tab's change.
- **Editor:** A build that finished during an edit that wrote nothing shows at once instead of after 3 s.
- **Editor:** A row with hundreds of copies no longer slows the outlines. A redraw takes about 5 ms instead of up to 176 ms.
- **Editor:** Below 1100 px the side panels open in the right place, and the bar and the Claude tab no longer overlap at 768 and 1280 px.

## [1.1.0] - 2026-11-28

### Added

- **Env:** A project's public env variables (`NEXT_PUBLIC_`, `VITE_`, `REACT_APP_`, `GATSBY_`, `EXPO_PUBLIC_`, `PUBLIC_`) from its `.env` files reach every bundle, as its own bundler puts them. kitvas reads no other name (ADR 0095).
- **Tailwind 3:** A kit is learned, built and checked with the project's own Tailwind 3, like a Tailwind 4 one (ADR 0094).
- **Kits from any code:** `kitvas kit new <id> --from code:<folder>` and `/kitvas:learn` rewrite a folder of components in any technology as React, with the project's own names and values. `kitvas kit detect` finds such folders: templates, partials, Angular components.
- **Kits from any code:** Each component keeps its own markup as the project draws it. The new verify step `original` draws that markup with the project's styles and compares it with the copy, in numbers and by picture, in hover, focus and pressed looks too.
- **Kits from any code:** Kit verify labels each component by how it was checked: against the app, against the code, or only read, with the reason.
- **Kits from any code:** The app's page frame (container, columns, gaps) becomes `layout` components and `space` tokens that makers lay sections out with.
- **Kits from any code:** `kit detect` and `kit show` name the components whose project files changed, and `kit verify --current <Name>` records one that needed no change. `kit images` adds pictures, and `kit scan` takes a `code` kit.
- **Kit verify:** Holds every `var(--kit-…)` in a written kit's components to the kit's tokens without a browser, and names a misspelt token.
- **Kits:** `resolve` in kit.json holds the import roots, aliases and type files a project's build sets up outside its `tsconfig.json` (ADR 0092).
- **Studio:** `kitvas studio --kit <id>` opens a kit's page, and `/kitvas:learn` ends there.

### Fixed

- **Editor:** A change made while the previous build was running is built too. Before, it could never show.
- **Kits:** A kit learned from a Next app no longer shows serif text, because the learner gives the `next/font` variables their family names. It also leaves out a prop a component only hands on.
- **Kit verify:** Holds a length the browser works out, such as `calc(var(--radius) - 2px)`, to its token in px.
- **Kit verify:** Reports a component's tag drawn as a block where the app leaves it in line, and an example placed on the wrong page.
- **Written kits:** Each component passes kitvas's element id to its root, so the editor can pick it and the checks name it.
- **Written kits:** A draft stands on the source's own page rules and no longer gets the browser's margin and font.
- **Kits from any code:** A component's own tag (`<app-follow-button>`) stays in line unless the app's styles say otherwise.
- **Kits from any code:** A page's rule goes into a copy only when every page that uses the component has it.
- **Check:** Hard-to-read hover or focus text inside an untouched kit component goes to review instead of to the fixes (ADR 0096).
- **Check rules:** `ux/broken-anchor` no longer flags hash-router links (`#/settings`).
- **Check and kit verify:** Both report a React console error with a format string as its message alone.
- **Figma hand-off:** Measures a text that is one inline element (a link alone in its block) in its own font and colour.
- **Figma hand-off and kit verify:** A no-break space keeps its width.
- **Learn:** The report never says a component renders or looks right when no browser drew it.
- **Projects:** Scripts, Sass and types follow one reading of the project's `tsconfig.json` or `jsconfig.json`: `paths`, `baseUrl`, what it extends and references, and its type files. A project that finds its files its own way now builds and verifies (ADR 0092).

## [1.0.0] - 2026-11-27

### Added

- **Drafts:** Versioned drafts in `.kitvas/drafts/`, a `layout.md` checked against the kit, and `kitvas draft new | list | show | version`, `kitvas layout`, `kitvas context` and `kitvas map`.
- **Drafts:** `kitvas build` turns a draft into a page with the kit's styles and a stable id on every element.
- **Drafts:** `kitvas draft delete | restore | purge`, with a trash in `.kitvas/trash/` (ADR 0064).
- **Check:** `kitvas check` puts a draft's build, type, kit and browser problems in one list, each with its place, element id and hint. axe runs at 390 and 1280 px in every state, with a screenshot of each, and `kitvas browser install` sets up the browser.
- **Check:** Every control is hovered and focused at 390 and 1280 px and must keep 4.5:1 contrast (`a11y/state-contrast`). Each button, toggle, select and search field is used once, and one that changes nothing is reported (`ux/dead-control`) (ADR 0085).
- **Check:** Every check visits 768 px, and `--deep` adds 1024 to 2560 px, with rules for wrapping buttons, narrow text, and stretched images and fields (ADRs 0073, 0074).
- **Check:** Guidelines with ids and sources, and `kitvas guidelines` for the checklist a skill answers from the screenshots (ADRs 0043, 0044, 0047).
- **Shared values:** A control in one section can change another, through `src/json/shared.json`. The values survive a rebuild, and a hand-off keeps them as the page's state (ADRs 0086, 0088).
- **Options:** One version can hold choices (two or three columns, another kind of card) in `src/json/options.json`. The build, the check, the editor and the hand-off know them (ADR 0082).
- **Themes:** A kit lists its themes, and a version offers them as the option `theme`. A project may add tokens and theme values, marked "Added by this project", and the skills ask before adding any (ADR 0083).
- **Kits:** The kit contract (`kit.json`), DTCG 2025.10 tokens as `--kit-*` custom properties, and `kitvas kit list | show | check | component | css`.
- **Kits:** The built-in kitvas UI kit: 47 components, 112 icons, eight themes and the Figtree typeface, with the `/kitvas:kit` skill (ADR 0087).
- **Kits:** Project kits from an npm package or a folder: `kitvas kit new`, `kit verify` (schema, imports, types, render, tokens) and `kit use`. A prototype uses the project's own packages and React (ADRs 0030 to 0032).
- **Kits:** Component styles (CSS, CSS Modules, Sass), and Tailwind 4 kits built with the project's own Tailwind, with the `ds/tailwind-*` rules (ADRs 0033, 0034).
- **Kits:** Written kits from a Figma file, a website or screenshots, by the `tailor` agent, with `kit scan`, `kit crop` and a `look` step that scores each example against its reference. Figma is read only through the person's own MCP (ADRs 0035 to 0038).
- **Learn:** `/kitvas:learn` and the `learner` agent write a kit from a package or a folder. For a whole package several learners work at once and `kit merge` joins their parts, and `kitvas kit exports` lists what the kit still lacks (ADR 0081).
- **Compose:** `/kitvas:compose` with the `maker` and `patcher` agents builds a draft section by section and fixes it until its checks pass. It offers a component the package has and the kit lacks.
- **Rework and craft:** `/kitvas:rework` makes a better version of an existing page or screenshot. `/kitvas:craft` sketches a missing component, icon or logo and adds the chosen one to the project's kit (ADRs 0045, 0046).
- **Scout:** The `kitvas:scout` agent looks facts up on the web for compose and craft (ADR 0062).
- **Hand-off:** `/kitvas:handoff figma` sends a draft to the person's own Figma file as editable layers, with the kit's tokens as variables (ADR 0078). `/kitvas:handoff code` puts it into their project in its own technology and checks it there (ADR 0079).
- **Studio:** `kitvas studio` runs the project's studio on 127.0.0.1, with `status` and `stop`. It opens from a one-time link, keeps the address `http://kitvas.localhost:<port>/` for 30 days, and stops when nobody uses it (ADRs 0040, 0042).
- **Studio:** A gallery of drafts with live pictures, grouped by kit, with a search and a "Needs attention" filter. A draft view has width, state and version switches, marks the findings on the prototype, and shows two versions side by side.
- **Studio:** A kit page with its tokens, components, examples drawn in sandboxed frames, icons and problems, a search, and where the kit comes from (ADR 0029).
- **Studio:** The studio's own look in light and dark, with Cards and Flush layouts and accents, a start page with the moving logo, Claude's status in every bar, and Guide, Shortcuts and Doctor pages (ADRs 0057, 0068, 0084).
- **Editor:** The editor writes a change made on the canvas into the draft's own TSX and SCSS: styles, and moving, inserting, deleting and wrapping elements. Element ids survive edits, the undo history survives a reload, and checks run live (ADRs 0048 to 0055, 0058 to 0061, 0065 to 0067, 0069, 0070, 0072).
- **Editor:** Panes for Layers, versions with their check result, Properties with kit values, Changes, Claude and Checks, and an Insert pane with a picture of each component and icon (ADR 0075).
- **Editor:** "Custom…" in Properties: a colour picker with an eyedropper, and number fields with units, each naming the nearest kit token.
- **Editor:** Checks show as cards with the fix, Ask Claude, Show on canvas, and Dismiss with a reason. The selected element's findings sit in one line above Properties, with "Use <token>" for a colour written by hand.
- **Editor with Claude:** `/kitvas:edit` answers requests, variants, notes, locks, suggestions and the reasons of each section. The canvas has tools for it: lenses, an ask bar with `/` and Ctrl+K, a variant pill and an action bar (ADRs 0056, 0077).
- **Notes:** `kitvas inbox` brings notes left in the studio to Claude.
- **Project:** `kitvas status`, `kitvas init`, and the decisions file `.kitvas/decisions.md`, which every skill reads and keeps, with `kitvas decisions` (ADR 0076).
- **Project:** `kitvas doctor` reports the setup with nothing private, also as a studio page (ADR 0063).
- **Install:** The plugin installs from its marketplace (`claude plugin marketplace add pglejzer/kitvas`), and its dependencies install into its data folder from a session hook or the CLI (ADRs 0011, 0071).
- **Security:** The studio checks Host, Origin, Fetch Metadata and its token, and runs prototypes on a second, sandboxed origin. No GET changes state, and a refused request is logged without queries or secrets (ADR 0028).
- **Jobs:** Builds and checks run as jobs with limits, and can be cancelled. They share one browser and report through a live event stream. Stopping a job ends its processes on Windows, Linux and macOS.
- **Repo:** A quality gate (lint, types, tests with coverage, audit, guards), an end-to-end test, and skill evals in `evals/`.
- **Licence:** kitvas is under PolyForm Shield 1.0.0 and the kitvas UI kit under MIT, as `LICENSING.md` explains, with `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md`.
