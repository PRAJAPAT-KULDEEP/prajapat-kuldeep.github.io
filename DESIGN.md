# Design rules of prajapat-kuldeep.github.io

For anyone who changes how the website looks, a person or an AI assistant. Read this first, then change as little as possible.

## What always holds

1. **Kuldeep's words stay as he wrote them.** A design change never rewrites, shortens, moves or adds to his text, links and headings.
2. **No blue, in any shade.** That includes teal, cyan, navy and blue-violet, also in icons, shadows, links and pictures made for the site. Photos keep their colours.
3. **Light colours first.** Every visitor gets the light version. The dark version appears only after a visitor presses the sun button.
4. **No decoration that looks generated.** No colour gradients behind text, neon glow, glass effects, sparkles or floating shapes. Movement only where it explains physics.
5. **Easy to read.** Text reaches a contrast of at least 5 : 1 with its ground, in both versions.
6. **Nothing invented.** Figures show general formulas or a named model, and the caption says which. No made-up results, numbers or quotes.

## Colours

All colours are in one file, `_sass/_colours.scss`. Change a value there and the pages, the live drawing, both 3D figures and the scroll story follow.

| Name | Light | Dark | Where it goes |
|---|---|---|---|
| Pearl | `#efece8` | `#282523` | Top of the homepage, News, CV and Gallery |
| Sage | `#d2e1c6` | `#303e2b` | Top of the Research and Contact pages, ball round the photo, topics 1, 4, 7, 10 |
| Sage ink | `#24552d` | `#b6d8ab` | Numbers, lines and small words on sage |
| Butter | `#faecae` | `#4a3d1f` | Top of Publications, ring round the photo, methods band, topics 2, 5, 8 |
| Butter ink | `#774c03` | `#e8d38f` | Numbers, lines and small words on butter |
| Rose | `#fad5d9` | `#542d35` | Top of the Vlog and its articles, entanglement band on the homepage, topics 3, 6, 9 |
| Rose ink | `#8d1c43` | `#f8b8c3` | Numbers, lines and small words on rose |
| Wine red | `#911342` | `#faaabb` | Links and thin lines |
| Buttons | `#911342` | `#b02655` | White text on it |
| Page | `#f9f8f6` | `#131210` | Behind everything |
| Paper | `#fefefd` | `#1f1d1b` | Cards, header, figures |
| Text | `#201d1c` | `#efece8` | |
| Soft text | `#565352` | `#bab5af` | Captions, second lines |
| Thin lines | `#dad5cd` | `#3f3b38` | |

- **Wine red is the only strong colour.** It marks what can be pressed and what matters. It never fills a large area.
- **Topics take turns:** sage, butter, rose, then again. Neighbours never share a colour, also when the columns fold on a phone.
- **On a light colour, use its ink**, not grey and not another colour's ink.
- **3D figures:** six steps from few to many electrons, `--heat-1` to `--heat-6`. In the light version dark means many, in the dark version bright means many. So captions say "the stronger its colour", never "brighter" or "darker".
- **The four-colour line** under the header and at the end of a page: `#911342`, `#f58e9f`, `#d4be57`, `#89b45e`.

## Type

| Use | Font | Phone | Large screen |
|---|---|---|---|
| Name on the homepage | KP Serif, weight 300 | 97 px | 171 px |
| Page title on Research | KP Serif 300 | 49 px | 82 px |
| Page title on the other pages | KP Serif 300 | 60 px | 144 px |
| Title of a Vlog article | KP Serif 300 | 43 px | 90 px |
| Section heading | KP Serif 350 | 36 px | 58 px |
| Section heading on the other pages | KP Serif 350 | 28 to 36 px | 32 to 54 px |
| Card heading | KP Serif 400 | 24 to 28 px | 27 to 45 px |
| Big number (01, 02) | KP Serif 300 | 56 px | 63 to 90 px |
| Text | KP Sans 400 | 17 px | 19 px |
| Labels above headings | KP Sans 600 | 15 px | 17 to 18 px |
| Captions | KP Sans 400 | 14 px | 16 px |

- KP Serif is Source Serif 4 and KP Sans is Source Sans 3, cut down to the letters the site needs. KP Math (Source Serif 4 italic) is for symbols in formulas. A letter or symbol that is missing falls back to another font, so check new ones on the page.
- Text runs from the left edge, never justified and never split with hyphens.
- All pages in the menu use these fonts. The tag lists, the search and the error page still have the older ones.

## Shapes and space

- Cards and bands have square corners. Buttons have 2 px corners. Only the ball round the photo and the icons are round.
- A card is a flat light colour with a 4 px line of its ink on top. No shadow, no frame, no card inside a card.
- Coloured bands run from edge to edge. The text inside stays in one column, at most 77.5 rem wide, with 1.25 rem at the sides on phones, 2.5 rem on tablets and 3 rem on large screens.
- Between sections: 4 rem on phones, 5 rem on tablets, 6.5 rem on large screens. (1 rem is 16 px on phones and 18 px on tablets and larger screens.)

## News, Publications, CV, Vlog, Contact and Gallery

One line at the top of a page's file gives it this design and the colour of its top: `look: pearl`, `sage`, `butter` or `rose`. All styles are in `_sass/_pages.scss`.

| Page | Layout | How it is built |
|---|---|---|
| Publications, CV | `sheet` | Each `##` heading becomes a section: heading on the left, entries on the right, one below the other on phones. The bold first line of an entry becomes its title. New entries need nothing special |
| Vlog articles | `article` | Set for every post in `_config.yml`. One column of text, at most about 75 letters wide |
| News, Vlog, Contact, Gallery | `splash` | The page's file holds the top (`page-top`) and the cards |

- News (the page behind "Home" in the menu): every entry of `_data/highlights.yml` becomes a coloured band, in turn sage, butter and rose, with its picture beside the text. New entries need nothing special.
- In the CV, the three lists of research interests, current directions and methods stand side by side as cards.
- The Gallery's first photo runs over both columns when a conference has four photos or more. Give every new photo, here and in News, its `width` and `height` in `_data/gallery.yml` or `_data/highlights.yml`, so that the page doesn't jump while photos load.
- Printed, the CV and Publications are plain lists on white paper, without colours or menus.

## Moving parts

| Part | Where | Files |
|---|---|---|
| C₆₀ cage round the photo | Homepage | `assets/js/homepage.js`, `assets/images/home/c60-cage.svg` |
| Live C₆₀ drawing | Research, top | `_includes/research-hero.html`, `_sass/_research-hero.scss`, `assets/js/research-hero.js` |
| Scroll story in four scenes | Research, below the five areas | `_includes/scroll-story.html`, `_sass/_scroll-story.scss`, `assets/js/scroll-story.js` |
| DCS figure | Research, area 01 | `_includes/beta-figure.html`, `assets/css/beta-figure.css`, `assets/js/beta-figure.js` |
| Streaking figure | Research, area 04 | `_includes/streaking-figure.html`, `assets/css/streaking-figure.css`, `assets/js/streaking-figure.js` |

- Every moving part also has a still form: for "reduce motion", without scripts, without 3D graphics and on paper.
- The page keeps its own scrolling. Nothing keeps playing by itself: once an opening movement is over, the page is still until somebody scrolls or touches it.
- The words of the scroll story, the labels and the captions are Claude's and may be changed. The settings of the streaking model stand near the top of `assets/js/streaking-figure.js`. If they change, the caption, the axis numbers, the still drawing and the story's "300 attoseconds" must change with them.
- After a change to the story or the opening drawing, take their still pictures again (`assets/images/research/story-1.webp` to `story-4.webp`, `c60-infographic-720.webp`, `c60-infographic-1254.webp`).

## Which file to change

| To change | Open |
|---|---|
| Kuldeep's words | `_pages/about.md` (homepage), `_pages/research.md`, and so on. Only Kuldeep |
| A colour | `_sass/_colours.scss` |
| The homepage's layout | `_sass/_home.scss` |
| The Research page's layout | `_sass/_research.scss` |
| The layout of News, Publications, CV, Vlog, Contact and Gallery | `_sass/_pages.scss`, `_layouts/sheet.html`, `_layouts/article.html` |
| Tab icon | `images/favicon*` |
| Picture in shared links | `scripts/share-pictures/share.html`, saved as `images/share-home.jpg`, `share-research.jpg`, `share-atomic-cluster.jpg`. A page chooses its own with `social_image:` and `social_image_alt:` |
| What AI tools are told about the website | `llms.txt`. Update it when a paper is published or a page is added |

To take something out again: delete the "home" line in `assets/css/main.scss` for the homepage design, or the `scroll-story.html` line in `_pages/research.md` for the story. For anything else, revert its change on GitHub.

## Check before it goes live

- His words, links and headings are the same as before.
- No blue on any page, light and dark.
- Every text has a contrast of at least 5 : 1, light and dark.
- Phones from 320 px wide: nothing sticks out sideways, and links and buttons are easy to hit (44 px).
- Safari, Chrome and Firefox. Keyboard only. "Reduce motion". Printed.
