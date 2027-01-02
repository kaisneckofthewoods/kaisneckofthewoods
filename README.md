# Kai's Neck of the Woods

Connected links pages, in the style of Linktree. Plain HTML, CSS and JavaScript, with nothing to install.

- `index.html`: Kai's Neck of the Woods, the main page, with a doorway to each other page
- `eclectic-easel.html`, `mossy-den.html`, `sylvan-studio.html`: the brand pages
- `blog.html`: the blog page, a willow whose glowing orbs are posts. Until it opens to everyone, its content is encrypted in `blog.locked` and needs a password. Both files are built elsewhere, so don't edit them by hand. The main page has no button to it yet: add `"blog": "Blog Tree",` to the `index` page in `config.js` to show one in the top left corner
- `eclectic-easel/blog.html`: the Eclectic Easel blog, a gallery wall where each painting is a post. Locked the same way as the blog, and built elsewhere too. No page links to it yet
- `sylvan-studio/blog.html`: the Sylvan Studio blog, a music staff where each glowing note is a post. Locked the same way, and built elsewhere too. No page links to it yet
- `mossy-den/blog.html`: the Mossy Den blog, a mushroom network where each mushroom is a post. Locked the same way, and built elsewhere too. No page links to it yet
- All four blogs fetch their published posts, encrypted, from `posts.kaisneckofthewoods.com`. Posts are written and published outside this repository
- `edit.html`: a visual editor for all of them, with a live phone and desktop preview
- `music.js`: the background music, one motif per brand over a shared hum, and its Play music button
- `config.js`: names, links, colours and photos for every page

## Change your pages

1. Open `edit.html` in a browser, pick a page and make your changes.
2. Choose **Save pages** and download the new `config.js`.
3. Replace the old `config.js` with it.

Drafts are kept in the browser you edit in until you replace `config.js`.

Each page's `.html` file also holds the title and description that apps show when someone shares its link. Edit those by hand.

## Put it online

Any static host works. With GitHub Pages: open the repository's **Settings > Pages**, choose **Deploy from a branch**, then pick the branch and the `/ (root)` folder.

The editor can be online too: visitors can open it, but it can't change your pages.

Brand icons are from [Simple Icons](https://simpleicons.org) (CC0).

## Portal drawings

The three doorways on the main page are the SVG files in `img/portals`, exported from Affinity. To change one, replace its file with a new export. Keep the 1040 x 1600 canvas and the layer names (`...-World`, `...-Frame`, `...-Spill`, `...-Floating`), because the page uses them to show the spill on hover, move the floating bits and stretch the arch on phones. In the Mossy Den drawing, pale gold shapes (like `#ebd3a0`) at 85% opacity are the mushroom spots, and the page gives them their pulsing glow.

`img/hills.svg` is the drawing behind the main page. It is set as `backdrop` in `config.js` and replaces the scenery at the bottom of the page; take that line out to bring the scenery back. Keep `preserveAspectRatio="none"` in the file, so very wide screens can stretch it.

## Art that updates itself

A helper on the artist's computer (`art-tools/helper`) watches a folder and sends changed SVG exports here.

- The doorways in `art-tools/files.json` go to `art-src`. Then `.github/workflows/art.yml` runs `art-tools/update.py`, which checks each one and writes the site's copy to `img/portals`. `art/status.json` says how each went.
- Art for the pages with a password, in `art-tools/locked.json`, is checked and encrypted on the computer with that password, and lands in `art/` as `.locked` files listed in `art/art.json`. The pages open it with `art/open.js`, and draw their built-in version of anything that isn't there. `art-tools/check.txt` lets the helper tell a mistyped password.

- The layout: `Portals/Main page layout.svg` is an export of the whole main page with its layers named, and `Portals/Main page phone layout.svg` is the same for phones (`layout-phone.css` and `layout-phone-try.css`). `art-tools/layout.py` compares where each piece sits with `art-tools/layout/main.json` and writes the moves and sizes as CSS. A layout that would put a piece off the page or on top of another is left out. Each export goes to `layout-try.css`, which the main page only loads at the address ending in `/?try`. Visitors get `layout.css`: copy `layout-try.css` over it to publish a layout.

To add a kind of art, add it to one of those lists and its starter file's SHA-256 to `art-tools/starters.json`. Never commit an unencrypted drawing for a page that still has a password.
