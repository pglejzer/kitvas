# Screens of a shop

For every page of a shop, also one of kind `landing`. Read after `app-screens.md` by whoever plans, writes or judges it; where the two differ, this file holds.

A person comes to a shop to find a thing, compare it and trust the price. Shops are built alike because people know where to look. Keep the places and give the shop its own face in its goods, its words and its kit.

Numbers: seven general shops measured at 1280 px, 24 pages, and four of them at 390 px, 15 pages (kitvas, 2026-12-29). "Of six" or "of four" says how many had that part. A line marked "Advice" is not measured.

## Read the file of your part

Whoever plans or judges a page reads this file, the file of the page, `bar.md` and `card.md`. A maker reads this file and the ones of its section. All are in `shops/` beside this file.

| Part                                                                   | File         |
| ---------------------------------------------------------------------- | ------------ |
| The bar, the category menu, the search, the footer                     | `bar.md`     |
| A product on a card or in a row: picture, price, badges, delivery      | `card.md`    |
| The home page                                                          | `home.md`    |
| A list of products: filters, order, rows or tiles, results of a search | `list.md`    |
| One product: pictures, the buy panel, facts, reviews                   | `product.md` |
| The cart, what happens after adding, the steps to pay                  | `cart.md`    |

## Before the layout

- R-SHOP-1: Name the goods and how people choose them. It decides the build:

| People choose by | Goods                              | List                                     | Card                       | Product page                            |
| ---------------- | ---------------------------------- | ---------------------------------------- | -------------------------- | --------------------------------------- |
| Facts            | electronics, tools, parts          | one product in a row, 3 to 5 facts       | price and rating lead      | three columns, facts beside the picture |
| Eye              | clothes, gifts, furniture, toys    | tiles, 3 or 4 in a row                   | picture leads              | large pictures, two columns             |
| Habit            | food, cosmetics, supplies for pets | tiles, 4 or 5 in a row, a button on each | price for a unit, a button | short panel, the size as a choice       |
| Title and maker  | books, music, games                | tiles with whole covers                  | title and author           | cover at the left, an open column       |

- R-SHOP-2: Name the size of the shop. The measured ones have thousands of products. Advice: a shop with fewer than eight categories puts them in the bar, needs no category column, no filter column under about 30 products, and one group of products on the home page instead of six.
- R-SHOP-3: Name what this shop promises that another does not (a day of delivery, a place to pick up, a long return, who makes the goods). It stands beside the price and the button, not in a slogan.

## Surfaces and lines

- R-SHOP-4: Two grounds are used. White panels on a light neutral (`#eceff1` to `#f7f7f7`, five of seven), with 8 to 16 px between panels, for pages with many kinds of content. Plain white with 1 px lines (two of seven) for calmer ones. Never both on a page.
- R-SHOP-5: Small radii: 3 or 4 px in three shops, 7 or 8 in four; pills only for the search, a filter tag or a promotion. Shadows lie on what floats (the menu, a panel that sticks); panels have none.
- R-SHOP-6: One filled colour belongs to the cart button and the steps after it, on every row of a list too. Nothing else on the page takes that fill. In the measured shops it is yellow, orange, red or teal. This replaces R-APP-9: a list of thirty products holds thirty such buttons.
- R-SHOP-7: Colours with a meaning: red or the brand's colour for a lowered price, green for delivery and a good price, yellow for the stars. Links have their own colour or an underline. A promotion takes one more colour at most.

## Type

- R-SHOP-8: One family, a second one only for headings (one of seven). Running text is 14 to 16 px, 12 or 13 for a delivery line, a count or a note, never less.
- R-SHOP-9: The price is the largest text of its block: 16 to 36 px on a card, 24 to 56 in a row of a list, 25 to 56 in the buy panel, 20 to 30 for the total of a cart. Heads of sections are 18 to 32 px, the page's title 18 to 30.

## Data and states

- R-SHOP-10: Every product is its own: a name as a shop writes it (what, maker, model, size), a price with pennies, a rating with its count, a day of delivery. In a group of five or more, one is lowered, one has few pieces left or is sold out, one has no reviews yet. Prices, sums, counts and dates agree across the page.
- R-SHOP-11: A lowered price shows the old one struck through and, for a shop in the European Union, the lowest price of the last 30 days before it was lowered. Goods sold by weight or volume show the price for a unit (12 px, muted).
- R-SHOP-12: Pictures: one product per picture, whole, on one plain ground for all, in one shape. No picture: the product's kind drawn in the kit's icon on that ground, never an empty grey box.
- R-SHOP-13: Choose the states the page needs: loading (boxes of the real size in the places of picture, name and price), nothing found, sold out, a quantity over the stock, a code that does not work, an empty cart. Each says what happened and what to press next.

## The phone

- R-SHOP-14: The search is always one press away: a field of its own row (40 to 48 px high) under the logo and the icons, or in the bar itself. The icons are 32 to 48 px with the cart's count on its icon.
- R-SHOP-15: What a person decides with stays at the bottom of the window: the price and the cart button on a product (three of four), the total and the next step in a cart (two of three), 64 to 150 px high. Nothing else floats there.
- R-SHOP-16: A group of cards scrolls sideways: two cards of 145 to 178 px and a part of the third. The page itself never scrolls sideways. Panels lose their side margins and are split by 8 to 16 px of the ground.

## What the measured shops do badly

Do not take these over:

- the same row of cards up to 13 times on one home page, and up to nine rows of other goods on a product page;
- text of 9 and 10 px on labels and phones;
- a buy panel cut off at 1280 px;
- three floating things at once (chat, app, gift) over prices and pictures;
- advertising between the facts and the description;
- a second button as loud as the cart button;
- a description of about 5,000 px that stands open, a product page of 18,300 px;
- ten and more groups of filters, all open.
